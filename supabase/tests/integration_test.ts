import { assert, assertEquals } from '@std/assert';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? 'http://127.0.0.1:54321';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

const ALL_TABLES = [
  'destinations',
  'stops',
  'buses',
  'bus_aliases',
  'installations',
  'observation_groups',
  'observations',
  'estimates',
  'feedback',
  'estimation_config',
  'admin_users',
  'audit_events',
];

Deno.test('RLS: service_role can select destinations while anon SELECT and INSERT fail on every table', async () => {
  assert(
    ANON_KEY && SERVICE_KEY,
    'SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY required',
  );
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const destRes = await admin.from('destinations').select('slug, name');
  assertEquals(destRes.error, null);
  assert(
    (destRes.data?.length ?? 0) >= 2,
    'Expected seeded destinations for service_role',
  );

  const anon = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  for (const table of ALL_TABLES) {
    const sel = await anon.from(table).select('*').limit(1);
    assert(sel.error !== null, `Expected anon SELECT on ${table} to fail`);

    const ins = await anon.from(table).insert({});
    assert(ins.error !== null, `Expected anon INSERT on ${table} to fail`);
  }
});

Deno.test('submit-observation: 12 concurrent submissions => 8 eligible, 4 over_daily_limit, duplicates ignored', async () => {
  assert(
    ANON_KEY && SERVICE_KEY,
    'SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY required',
  );
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const installationId = `conc-${crypto.randomUUID()}`;
  const nowIso = new Date().toISOString();
  const uuids = Array.from({ length: 12 }, () => crypto.randomUUID());

  const responses = await Promise.all(
    uuids.map((id) =>
      fetch(`${SUPABASE_URL}/functions/v1/submit-observation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: ANON_KEY,
        },
        body: JSON.stringify({
          client_uuid: id,
          installation_id: installationId,
          kind: 'sighting',
          bus_name: 'KLM Travels',
          destination: 'vadakke',
          stop_slug: 'college-front-gate',
          observed_at: nowIso,
          already_on_bus: false,
        }),
      })
    ),
  );

  for (const r of responses) {
    assertEquals(r.status, 200);
    assertEquals(await r.json(), { ok: true });
  }

  // Send duplicate of first UUID
  const dupRes = await fetch(`${SUPABASE_URL}/functions/v1/submit-observation`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: ANON_KEY,
    },
    body: JSON.stringify({
      client_uuid: uuids[0],
      installation_id: installationId,
      kind: 'sighting',
      bus_name: 'KLM Travels',
      destination: 'vadakke',
      stop_slug: 'college-front-gate',
      observed_at: nowIso,
      already_on_bus: false,
    }),
  });
  assertEquals(dupRes.status, 200);

  const { data: rows, error } = await admin
    .from('observations')
    .select('eligible, exclusion_reason')
    .in('client_uuid', uuids);

  assertEquals(error, null);
  assertEquals(rows?.length, 12);
  assertEquals(rows?.filter((r) => r.eligible === true).length, 8);
  assertEquals(
    rows?.filter((r) => r.eligible === false && r.exclusion_reason === 'over_daily_limit')
      .length,
    4,
  );
});

Deno.test('submit-observation: pilot reports beyond 8 stay eligible when PILOT_CODE is configured', async () => {
  const pilotCode = Deno.env.get('PILOT_CODE');
  if (!pilotCode) return;
  assert(
    ANON_KEY && SERVICE_KEY,
    'SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY required',
  );
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const installationId = `pilot-${crypto.randomUUID()}`;
  const nowIso = new Date().toISOString();
  const uuids = Array.from({ length: 10 }, () => crypto.randomUUID());

  for (const id of uuids) {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/submit-observation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: ANON_KEY,
      },
      body: JSON.stringify({
        client_uuid: id,
        installation_id: installationId,
        kind: 'sighting',
        bus_name: 'KLM Travels',
        destination: 'vadakke',
        stop_slug: 'college-front-gate',
        observed_at: nowIso,
        already_on_bus: false,
        pilot_code: pilotCode,
      }),
    });
    assertEquals(res.status, 200);
  }

  const { data: rows, error } = await admin
    .from('observations')
    .select('eligible, source')
    .in('client_uuid', uuids);

  assertEquals(error, null);
  assertEquals(rows?.length, 10);
  assertEquals(rows?.every((r) => r.source === 'pilot' && r.eligible === true), true);
});
