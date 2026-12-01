import type { SupabaseClient } from '@supabase/supabase-js';
import { getServiceSupabaseClient, logDbError } from '../_shared/supabaseAdmin.ts';
import { createGetCatalogueHandler } from './handler.ts';

const FN = 'get-catalogue';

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

  const handler = createGetCatalogueHandler({
    hasClient: () => getClient() !== null,
    fetchCatalogue: async () => {
      const client = getClient();
      if (!client) throw new Error('missing_client');

      const [destRes, stopRes, busRes, aliasRes] = await Promise.all([
        client.from('destinations').select('slug, name').order('id'),
        client.from('stops').select('slug, name').eq('active', true).order('sort_order'),
        client
          .from('buses')
          .select('id, canonical_name')
          .eq('active', true)
          .order('canonical_name'),
        client.from('bus_aliases').select('bus_id, alias_normalized'),
      ]);

      if (destRes.error) {
        logDbError(FN, 'catalogue_destinations', destRes.error, destRes.status);
        throw new Error('catalogue_destinations_failed');
      }
      if (stopRes.error) {
        logDbError(FN, 'catalogue_stops', stopRes.error, stopRes.status);
        throw new Error('catalogue_stops_failed');
      }
      if (busRes.error) {
        logDbError(FN, 'catalogue_buses', busRes.error, busRes.status);
        throw new Error('catalogue_buses_failed');
      }
      if (aliasRes.error) {
        logDbError(FN, 'catalogue_aliases', aliasRes.error, aliasRes.status);
        throw new Error('catalogue_aliases_failed');
      }

      const aliasMap = new Map<string, string[]>();
      for (const a of aliasRes.data ?? []) {
        const key = String(a.bus_id);
        const list = aliasMap.get(key) ?? [];
        list.push(String(a.alias_normalized));
        aliasMap.set(key, list);
      }

      return {
        destinations: (destRes.data ?? []).map((d) => ({
          slug: String(d.slug),
          name: String(d.name),
        })),
        stops: (stopRes.data ?? []).map((s) => ({
          slug: String(s.slug),
          name: String(s.name),
        })),
        buses: (busRes.data ?? []).map((b) => ({
          name: String(b.canonical_name),
          aliases: aliasMap.get(String(b.id)) ?? [],
        })),
      };
    },
  });

  return handler(req);
});
