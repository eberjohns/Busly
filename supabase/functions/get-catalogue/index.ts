import { getServiceSupabaseClient } from '../_shared/supabaseAdmin.ts';
import { createGetCatalogueHandler } from './handler.ts';

Deno.serve((req: Request) => {
  const supabase = getServiceSupabaseClient();

  const handler = createGetCatalogueHandler({
    fetchCatalogue: async () => {
      const [
        { data: dests, error: dErr },
        { data: stops, error: sErr },
        { data: buses, error: bErr },
        { data: aliases, error: aErr },
      ] = await Promise.all([
        supabase.from('destinations').select('slug, name').order('id'),
        supabase.from('stops').select('slug, name').eq('active', true).order(
          'sort_order',
        ),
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

  return handler(req);
});
