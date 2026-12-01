import { getConfigMap } from '../_shared/refCache.ts';
import { getServiceSupabaseClient } from '../_shared/supabaseAdmin.ts';
import { createSubmitFeedbackHandler } from './handler.ts';

Deno.serve((req: Request) => {
  const supabase = getServiceSupabaseClient();

  const handler = createSubmitFeedbackHandler({
    getPepper: () => Deno.env.get('INSTALLATION_HASH_PEPPER'),
    getDailyLimit: async () => {
      const map = await getConfigMap(supabase);
      return map.get('feedback_daily_limit') ?? 30;
    },
    ingestFeedback: async (params) => {
      const { data, error } = await supabase.rpc('ingest_feedback', params);
      return { data: data as { ok?: boolean; code?: string } | null, error };
    },
  });

  return handler(req);
});
