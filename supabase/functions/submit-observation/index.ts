import { constantTimeEqual, hmacSha256Hex } from '../_shared/crypto.ts';
import { buildCorsHeaders, jsonResponse, readBoundedJsonBody } from '../_shared/http.ts';
import { getServiceSupabaseClient } from '../_shared/supabaseAdmin.ts';
import {
  evaluateTimestamp,
  normaliseBusName,
  parseObservationPayload,
  sanitiseBusName,
} from '../_shared/validation.ts';

const VALIDATION_VERSION = 'v1';

interface ObservationDeps {
  getPepper: () => string | undefined;
  getPilotCodeSecret: () => string | undefined;
  nowMs?: () => number;
  lookupDestination: (slug: string) => Promise<number | null>;
  lookupStop: (slug: string) => Promise<number | null>;
  lookupBusByNormalizedName: (norm: string) => Promise<string | null>;
  getConfig: () => Promise<{
    dailyLimit: number;
    futureToleranceMin: number;
    maxReportAgeHours: number;
  }>;
  ingestObservation: (params: Record<string, unknown>) => Promise<{ error: unknown }>;
}

export function createSubmitObservationHandler(deps: ObservationDeps) {
  return async (req: Request): Promise<Response> => {
    const origin = req.headers.get('origin');

    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: buildCorsHeaders(origin) });
    }
    if (req.method !== 'POST') {
      return jsonResponse({ ok: false, code: 'invalid_payload' }, 400, origin);
    }

    const pepper = deps.getPepper();
    if (!pepper) {
      console.error(JSON.stringify({ fn: 'submit-observation', err: 'missing_pepper' }));
      return jsonResponse({ ok: false, code: 'server_error' }, 500, origin);
    }

    const bodyResult = await readBoundedJsonBody(req);
    if (!bodyResult.ok) {
      return jsonResponse({ ok: false, code: 'invalid_payload' }, 400, origin);
    }

    const parsed = parseObservationPayload(bodyResult.data);
    if (!parsed) {
      return jsonResponse({ ok: false, code: 'invalid_payload' }, 400, origin);
    }

    try {
      const destinationId = await deps.lookupDestination(parsed.destination);
      if (destinationId === null) {
        return jsonResponse({ ok: false, code: 'invalid_payload' }, 400, origin);
      }

      const [stopId, cfg, installationHash] = await Promise.all([
        parsed.stop_slug ? deps.lookupStop(parsed.stop_slug) : Promise.resolve(null),
        deps.getConfig(),
        hmacSha256Hex(pepper, parsed.installation_id),
      ]);

      const nowMs = (deps.nowMs ?? Date.now)();
      const tsCheck = evaluateTimestamp(
        parsed.observed_at,
        nowMs,
        cfg.futureToleranceMin,
        cfg.maxReportAgeHours,
      );

      let eligible = true;
      let exclusionReason: string | null = null;

      if (!tsCheck.ok) {
        eligible = false;
        exclusionReason = tsCheck.reason;
      } else if (stopId === null) {
        eligible = false;
        exclusionReason = 'unknown_stop';
      }

      const cleanBusName = sanitiseBusName(parsed.bus_name_raw);
      const busId = cleanBusName
        ? await deps.lookupBusByNormalizedName(normaliseBusName(cleanBusName))
        : null;

      const pilotSecret = deps.getPilotCodeSecret();
      const source = pilotSecret && parsed.pilot_code &&
          constantTimeEqual(parsed.pilot_code, pilotSecret)
        ? 'pilot'
        : 'public';

      const { error } = await deps.ingestObservation({
        p_client_uuid: parsed.client_uuid,
        p_kind: parsed.kind,
        p_source: source,
        p_installation_hash: installationHash,
        p_from_estimate_id: parsed.from_estimate_id,
        p_bus_id: busId,
        p_submitted_bus_name: cleanBusName,
        p_destination_id: destinationId,
        p_stop_id: stopId,
        p_lat: parsed.lat,
        p_lng: parsed.lng,
        p_accuracy_m: parsed.accuracy_m,
        p_observed_at_device: parsed.observed_at,
        p_already_on_bus: parsed.already_on_bus,
        p_eligible: eligible,
        p_exclusion_reason: exclusionReason,
        p_validation_version: VALIDATION_VERSION,
        p_daily_limit: cfg.dailyLimit,
      });

      if (error) {
        console.error(
          JSON.stringify({ fn: 'submit-observation', err: 'db_ingest_failed' }),
        );
        return jsonResponse({ ok: false, code: 'server_error' }, 500, origin);
      }

      return jsonResponse({ ok: true }, 200, origin);
    } catch {
      console.error(
        JSON.stringify({ fn: 'submit-observation', err: 'unexpected_error' }),
      );
      return jsonResponse({ ok: false, code: 'server_error' }, 500, origin);
    }
  };
}

function makeProdHandler() {
  return createSubmitObservationHandler({
    getPepper: () => Deno.env.get('INSTALLATION_HASH_PEPPER'),
    getPilotCodeSecret: () => Deno.env.get('PILOT_CODE'),
    lookupDestination: async (slug) => {
      const supabase = getServiceSupabaseClient();
      const { data } = await supabase
        .from('destinations')
        .select('id')
        .eq('slug', slug)
        .maybeSingle();
      return data ? Number(data.id) : null;
    },
    lookupStop: async (slug) => {
      const supabase = getServiceSupabaseClient();
      const { data } = await supabase
        .from('stops')
        .select('id')
        .eq('slug', slug)
        .eq('active', true)
        .maybeSingle();
      return data ? Number(data.id) : null;
    },
    lookupBusByNormalizedName: async (norm) => {
      const supabase = getServiceSupabaseClient();
      const { data: aliasRow } = await supabase
        .from('bus_aliases')
        .select('bus_id')
        .eq('alias_normalized', norm)
        .maybeSingle();
      if (aliasRow?.bus_id) return String(aliasRow.bus_id);

      const { data: buses } = await supabase
        .from('buses')
        .select('id, canonical_name')
        .eq('active', true);
      const match = (buses ?? []).find(
        (b) => normaliseBusName(String(b.canonical_name)) === norm,
      );
      return match ? String(match.id) : null;
    },
    getConfig: async () => {
      const supabase = getServiceSupabaseClient();
      const { data } = await supabase
        .from('estimation_config')
        .select('key, value')
        .in('key', ['daily_limit', 'future_tolerance_min', 'max_report_age_hours']);
      const map = new Map<string, number>();
      for (const row of data ?? []) {
        const num = Number(row.value);
        if (Number.isFinite(num)) map.set(String(row.key), num);
      }
      return {
        dailyLimit: map.get('daily_limit') ?? 8,
        futureToleranceMin: map.get('future_tolerance_min') ?? 5,
        maxReportAgeHours: map.get('max_report_age_hours') ?? 12,
      };
    },
    ingestObservation: async (params) => {
      const supabase = getServiceSupabaseClient();
      const { error } = await supabase.rpc('ingest_observation', params);
      return { error };
    },
  });
}

if (import.meta.main) {
  const handler = makeProdHandler();
  Deno.serve(handler);
}
