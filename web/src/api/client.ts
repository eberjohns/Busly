import { MockApi } from './mockApi';
import { SupabaseApi } from './supabaseApi';
import type { ApiClient } from './types';

function createApiClient(): ApiClient {
  const useMock =
    import.meta.env.VITE_USE_MOCK_API === 'true' ||
    (import.meta.env.DEV && import.meta.env.VITE_USE_MOCK_API !== 'false');

  if (useMock) {
    return new MockApi();
  }

  const baseUrl = import.meta.env.VITE_SUPABASE_URL ?? '';
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';
  const collectOnly = import.meta.env.VITE_COLLECT_ONLY !== 'false';

  return new SupabaseApi({ baseUrl, anonKey, collectOnly });
}

export const apiClient: ApiClient = createApiClient();
