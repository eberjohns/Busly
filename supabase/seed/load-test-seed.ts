import { createClient } from '@supabase/supabase-js';

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', 'host.docker.internal']);

export function classifyTargetUrl(
  rawUrl: string,
  stagingAllowlistRaw: string | undefined,
): { allowed: true; target: 'local' | 'staging' } | { allowed: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { allowed: false, reason: 'Unclassifiable SUPABASE_URL (invalid URL)' };
  }

  if (LOCAL_HOSTS.has(parsed.hostname) && parsed.protocol === 'http:') {
    return { allowed: true, target: 'local' };
  }

  const match = parsed.hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i);
  if (!match || parsed.protocol !== 'https:') {
    return {
      allowed: false,
      reason: `Unclassifiable SUPABASE_URL host: ${parsed.hostname}`,
    };
  }

  const ref = match[1].toLowerCase();
  const allowlist = new Set(
    (stagingAllowlistRaw ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );

  if (!allowlist.has(ref)) {
    return {
      allowed: false,
      reason:
        `Refusing to seed non-local project "${ref}" (not in STAGING_PROJECT_REFS allowlist)`,
    };
  }

  return { allowed: true, target: 'staging' };
}

async function main() {
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const stagingRefs = Deno.env.get('STAGING_PROJECT_REFS');

  const check = classifyTargetUrl(url, stagingRefs);
  if (!check.allowed) {
    console.error(`REFUSED: ${check.reason}`);
    Deno.exit(1);
  }
  if (!serviceKey) {
    console.error('REFUSED: SUPABASE_SERVICE_ROLE_KEY is required');
    Deno.exit(1);
  }

  const rawJson = await Deno.readTextFile(
    new URL('./test-catalogue.json', import.meta.url),
  );
  const catalogue = JSON.parse(rawJson) as {
    buses: Array<{ name: string; aliases: string[] }>;
  };

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let busCount = 0;
  let aliasCount = 0;

  for (const bus of catalogue.buses) {
    const { data: busRow, error: busErr } = await supabase
      .from('buses')
      .upsert({ canonical_name: bus.name, active: true }, {
        onConflict: 'canonical_name',
      })
      .select('id')
      .single();

    if (busErr || !busRow) {
      console.error(`Failed upserting bus ${bus.name}: ${busErr?.message ?? 'unknown'}`);
      Deno.exit(1);
    }
    busCount += 1;

    const allAliases = new Set([
      bus.name.toLowerCase().replace(/\s+/g, ' ').trim(),
      ...bus.aliases.map((a) => a.toLowerCase().replace(/\s+/g, ' ').trim()),
    ]);

    for (const alias of allAliases) {
      const { error: aliasErr } = await supabase
        .from('bus_aliases')
        .upsert(
          { bus_id: busRow.id, alias_normalized: alias },
          { onConflict: 'alias_normalized' },
        );
      if (aliasErr) {
        console.error(`Failed upserting alias ${alias}: ${aliasErr.message}`);
        Deno.exit(1);
      }
      aliasCount += 1;
    }
  }

  console.log(
    `Loaded ${busCount} test buses and ${aliasCount} aliases into ${check.target} environment.`,
  );
}

if (import.meta.main) {
  await main();
}
