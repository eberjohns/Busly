import type { SupabaseClient } from '@supabase/supabase-js';
import {
  getActiveStopsMap,
  getConfigMap,
  getDestinationsMap,
} from '../_shared/refCache.ts';
import { getServiceSupabaseClient, logDbError } from '../_shared/supabaseAdmin.ts';
import { normaliseBusName } from '../_shared/validation.ts';
import { createSubmitObservationHandler } from './handler.ts';

const FN = 'submit-observation';

Deno.serve((req: Request) => {
  let supabase: SupabaseClient | null = null;
  let checked = false;
  const getClient = (): SupabaseClient | null => {
    if (!checked) {
      checked = true;
      supabase = getServiceSupabaseClient(FN);
    }
    return supabase;
  };

  const handler = createSubmitObservationHandler({
    hasClient: () => getClient() !== null,
    getPepper: () => Deno.env.get('INSTALLATION_HASH_PEPPER'),
    getPilotCodeSecret: () => Deno.env.get('PILOT_CODE'),
    lookupDestination: async (slug) => {
      const client = getClient();
      if (!client) throw new Error('missing_client');
      const map = await getDestinationsMap(client, FN);
      return map.get(slug) ?? null;
    },
    lookupStop: async (slug) => {
      const client = getClient();
      if (!client) throw new Error('missing_client');
      const map = await getActiveStopsMap(client, FN);
      return map.get(slug) ?? null;
    },
    lookupBusByNormalizedName: async (norm) => {
      const client = getClient();
      if (!client) throw new Error('missing_client');

      const { data: aliasRow, error: aErr, status: aStatus } = await client
        .from('bus_aliases')
        .select('bus_id')
        .eq('alias_normalized', norm)
        .maybeSingle();
      if (aErr) {
        logDbError(FN, 'lookup_bus', aErr, aStatus);
        throw new Error('lookup_bus_failed');
      }
      if (aliasRow?.bus_id) return String(aliasRow.bus_id);

      const { data: buses, error: bErr, status: bStatus } = await client
        .from('buses')
        .select('id, canonical_name')
        .eq('active', true);
      if (bErr) {
        logDbError(FN, 'lookup_bus', bErr, bStatus);
        throw new Error('lookup_bus_failed');
      }
      const match = (buses ?? []).find(
        (b) => normaliseBusName(String(b.canonical_name)) === norm,
      );
      return match ? String(match.id) : null;
    },
    getConfig: async () => {
      const client = getClient();
      if (!client) throw new Error('missing_client');
      const map = await getConfigMap(client, FN);
      return {
        dailyLimit: map.get('daily_limit') ?? 8,
        pilotDailyLimit: map.get('pilot_daily_limit') ?? 60,
        futureToleranceMin: map.get('future_tolerance_min') ?? 5,
        maxReportAgeHours: map.get('max_report_age_hours') ?? 12,
      };
    },
    ingestObservation: async (params) => {
      const client = getClient();
      if (!client) throw new Error('missing_client');
      const { error, status } = await client.rpc('ingest_observation', params);
      if (error) {
        logDbError(FN, 'rpc_ingest_observation', error, status);
      }
      return { error };
    },
  });

  return handler(req);
});
