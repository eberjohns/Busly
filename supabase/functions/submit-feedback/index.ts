import type { SupabaseClient } from '@supabase/supabase-js';
import { getConfigMap } from '../_shared/refCache.ts';
import { getServiceSupabaseClient, logDbError } from '../_shared/supabaseAdmin.ts';
import { createSubmitFeedbackHandler } from './handler.ts';

const FN = 'submit-feedback';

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

  const handler = createSubmitFeedbackHandler({
    hasClient: () => getClient() !== null,
    getPepper: () => Deno.env.get('INSTALLATION_HASH_PEPPER'),
    getDailyLimit: async () => {
      const client = getClient();
      if (!client) throw new Error('missing_client');
      const map = await getConfigMap(client, FN);
      return map.get('feedback_daily_limit') ?? 30;
    },
    ingestFeedback: async (params) => {
      const client = getClient();
      if (!client) throw new Error('missing_client');
      const { data, error, status } = await client.rpc('ingest_feedback', params);
      if (error) {
        logDbError(FN, 'rpc_ingest_feedback', error, status);
      }
      return { data: data as { ok?: boolean; code?: string } | null, error };
    },
  });

  return handler(req);
});
