import { buildCorsHeaders, jsonResponse } from '../_shared/http.ts';
import { getServiceSupabaseClient } from '../_shared/supabaseAdmin.ts';

interface CatalogueDeps {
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

function makeProdHandler() {
  return createGetCatalogueHandler({
    fetchCatalogue: async () => {
      const supabase = getServiceSupabaseClient();
      const [
        { data: dests, error: dErr },
        { data: stops, error: sErr },
        { data: buses, error: bErr },
        { data: aliases, error: aErr },
      ] = await Promise.all([
        supabase.from('destinations').select('slug, name').order('id'),
        supabase
          .from('stops')
          .select('slug, name')
          .eq('active', true)
          .order('sort_order'),
        supabase
          .from('buses')
          .select('id, canonical_name')
          .eq('active', true)
          .order('canonical_name'),
        supabase.from('bus_aliases').select('bus_id, alias_normalized'),
      ]);

      if (dErr || sErr || bErr || aErr) {
        throw new Error('Catalogue query failed');
      }

      const aliasMap = new Map<string, string[]>();
      for (const a of aliases ?? []) {
        const key = String(a.bus_id);
        const list = aliasMap.get(key) ?? [];
        list.push(String(a.alias_normalized));
        aliasMap.set(key, list);
      }

      return {
        destinations: (dests ?? []).map((d) => ({
          slug: String(d.slug),
          name: String(d.name),
        })),
        stops: (stops ?? []).map((s) => ({
          slug: String(s.slug),
          name: String(s.name),
        })),
        buses: (buses ?? []).map((b) => ({
          name: String(b.canonical_name),
          aliases: aliasMap.get(String(b.id)) ?? [],
        })),
      };
    },
  });
}

if (import.meta.main) {
  const handler = makeProdHandler();
  Deno.serve(handler);
}
