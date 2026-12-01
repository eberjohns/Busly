import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
  status?: number;
}

export function logDbError(
  fn: string,
  stage: string,
  err: unknown,
  httpStatus?: number,
): void {
  const e = (typeof err === 'object' && err !== null ? err : {}) as PostgrestLikeError;
  const status = httpStatus ?? e.status;
  console.error(
    JSON.stringify({
      fn,
      stage,
      code: e.code ?? null,
      message: e.message ?? (err instanceof Error ? err.message : 'unknown_error'),
      details: e.details ?? null,
      hint: e.hint ?? null,
      ...(status !== undefined ? { status } : {}),
    }),
  );
}

export function getServiceSupabaseClient(fn: string): SupabaseClient | null {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('BUSLY_SERVICE_KEY') ??
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!url) {
    console.error(JSON.stringify({ fn, stage: 'env', missing: 'SUPABASE_URL' }));
    return null;
  }
  if (!serviceKey) {
    console.error(
      JSON.stringify({
        fn,
        stage: 'env',
        missing: 'BUSLY_SERVICE_KEY | SUPABASE_SERVICE_ROLE_KEY',
      }),
    );
    return null;
  }

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
