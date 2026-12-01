import { hmacSha256Hex } from '../_shared/crypto.ts';
import { buildCorsHeaders, jsonResponse, readBoundedJsonBody } from '../_shared/http.ts';
import { getServiceSupabaseClient } from '../_shared/supabaseAdmin.ts';
import { parseFeedbackPayload } from '../_shared/validation.ts';

interface FeedbackDeps {
  getPepper: () => string | undefined;
  getDailyLimit: () => Promise<number>;
  ingestFeedback: (params: Record<string, unknown>) => Promise<{
    data: { ok?: boolean; code?: string } | null;
    error: unknown;
  }>;
}

export function createSubmitFeedbackHandler(deps: FeedbackDeps) {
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
      console.error(JSON.stringify({ fn: 'submit-feedback', err: 'missing_pepper' }));
      return jsonResponse({ ok: false, code: 'server_error' }, 500, origin);
    }

    const bodyResult = await readBoundedJsonBody(req);
    if (!bodyResult.ok) {
      return jsonResponse({ ok: false, code: 'invalid_payload' }, 400, origin);
    }

    const parsed = parseFeedbackPayload(bodyResult.data);
    if (!parsed) {
      return jsonResponse({ ok: false, code: 'invalid_payload' }, 400, origin);
    }

    try {
      const [installationHash, dailyLimit] = await Promise.all([
        hmacSha256Hex(pepper, parsed.installation_id),
        deps.getDailyLimit(),
      ]);

      const { data, error } = await deps.ingestFeedback({
        p_client_uuid: parsed.client_uuid,
        p_estimate_id: parsed.estimate_id,
        p_session_id: parsed.session_id,
        p_installation_hash: installationHash,
        p_response: parsed.response,
        p_reason: parsed.reason,
        p_daily_limit: dailyLimit,
      });

      if (error) {
        console.error(JSON.stringify({ fn: 'submit-feedback', err: 'db_ingest_failed' }));
        return jsonResponse({ ok: false, code: 'server_error' }, 500, origin);
      }

      if (data && data.ok === false && data.code === 'unknown_estimate') {
        return jsonResponse({ ok: false, code: 'invalid_payload' }, 400, origin);
      }

      return jsonResponse({ ok: true }, 200, origin);
    } catch {
      console.error(JSON.stringify({ fn: 'submit-feedback', err: 'unexpected_error' }));
      return jsonResponse({ ok: false, code: 'server_error' }, 500, origin);
    }
  };
}

function makeProdHandler() {
  return createSubmitFeedbackHandler({
    getPepper: () => Deno.env.get('INSTALLATION_HASH_PEPPER'),
    getDailyLimit: async () => {
      const supabase = getServiceSupabaseClient();
      const { data } = await supabase
        .from('estimation_config')
        .select('value')
        .eq('key', 'feedback_daily_limit')
        .maybeSingle();
      const num = data ? Number(data.value) : NaN;
      return Number.isFinite(num) ? num : 30;
    },
    ingestFeedback: async (params) => {
      const supabase = getServiceSupabaseClient();
      const { data, error } = await supabase.rpc('ingest_feedback', params);
      return { data: data as { ok?: boolean; code?: string } | null, error };
    },
  });
}

if (import.meta.main) {
  const handler = makeProdHandler();
  Deno.serve(handler);
}
