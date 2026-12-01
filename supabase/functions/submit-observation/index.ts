import {
  getActiveStopsMap,
  getConfigMap,
  getDestinationsMap,
} from '../_shared/refCache.ts';
import { getServiceSupabaseClient } from '../_shared/supabaseAdmin.ts';
import { normaliseBusName } from '../_shared/validation.ts';
import { createSubmitObservationHandler } from './handler.ts';

Deno.serve((req: Request) => {
  const supabase = getServiceSupabaseClient();

  const handler = createSubmitObservationHandler({
    getPepper: () => Deno.env.get('INSTALLATION_HASH_PEPPER'),
    getPilotCodeSecret: () => Deno.env.get('PILOT_CODE'),
    lookupDestination: async (slug) => {
      const map = await getDestinationsMap(supabase);
      return map.get(slug) ?? null;
    },
    lookupStop: async (slug) => {
      const map = await getActiveStopsMap(supabase);
      return map.get(slug) ?? null;
    },
    lookupBusByNormalizedName: async (norm) => {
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
      const map = await getConfigMap(supabase);
      return {
        dailyLimit: map.get('daily_limit') ?? 8,
        futureToleranceMin: map.get('future_tolerance_min') ?? 5,
        maxReportAgeHours: map.get('max_report_age_hours') ?? 12,
      };
    },
    ingestObservation: async (params) => {
      const { error } = await supabase.rpc('ingest_observation', params);
      return { error };
    },
  });

  return handler(req);
});
