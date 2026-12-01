import { buildCorsHeaders, jsonResponse } from '../_shared/http.ts';

export interface CatalogueDeps {
  hasClient?: () => boolean;
  fetchCatalogue: () => Promise<{
    destinations: Array<{ slug: string; name: string }>;
    stops: Array<{ slug: string; name: string }>;
    buses: Array<{ name: string; aliases: string[] }>;
  }>;
}

export function createGetCatalogueHandler(deps: CatalogueDeps) {
  return async (req: Request): Promise<Response> => {
    const origin = req.headers.get('origin');

    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: buildCorsHeaders(origin) });
    }
    if (req.method !== 'GET') {
      return jsonResponse({ ok: false, code: 'invalid_payload' }, 400, origin);
    }
    if (deps.hasClient && !deps.hasClient()) {
      return jsonResponse({ ok: false, code: 'server_error' }, 500, origin);
    }

    try {
      const catalogue = await deps.fetchCatalogue();
      return jsonResponse(catalogue, 200, origin, {
        'Cache-Control': 'public, max-age=300, stale-while-revalidate=600',
      });
    } catch {
      console.error(JSON.stringify({ fn: 'get-catalogue', err: 'fetch_failed' }));
      return jsonResponse({ ok: false, code: 'server_error' }, 500, origin);
    }
  };
}
