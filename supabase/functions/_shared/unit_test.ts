import { assertEquals, assertRejects } from '@std/assert';
import { constantTimeEqual, hmacSha256Hex } from './crypto.ts';
import { isAllowedOrigin, readBoundedJsonBody } from './http.ts';
import {
  evaluateTimestamp,
  parseFeedbackPayload,
  parseObservationPayload,
  sanitiseBusName,
} from './validation.ts';
import { createSubmitObservationHandler } from '../submit-observation/handler.ts';
import { createSubmitFeedbackHandler } from '../submit-feedback/handler.ts';
import { createGetCatalogueHandler } from '../get-catalogue/handler.ts';
import { getServiceSupabaseClient, logDbError } from './supabaseAdmin.ts';
import { classifyTargetUrl } from '../../seed/load-test-seed.ts';

Deno.test('hmacSha256Hex throws when pepper is missing and produces deterministic hex', async () => {
  await assertRejects(() => hmacSha256Hex('', 'inst-1'));
  const h1 = await hmacSha256Hex('test-pepper', 'inst-1');
  const h2 = await hmacSha256Hex('test-pepper', 'inst-1');
  assertEquals(h1.length, 64);
  assertEquals(h1, h2);
  assertEquals(constantTimeEqual('secret', 'secret'), true);
  assertEquals(constantTimeEqual('secret', 'wrong'), false);
});

Deno.test('sanitiseBusName strips control chars and rejects junk', () => {
  assertEquals(sanitiseBusName('  KLM   Travels  '), 'KLM Travels');
  assertEquals(sanitiseBusName('a'), null);
  assertEquals(sanitiseBusName('aaaa'), null);
  assertEquals(sanitiseBusName('...'), null);
  assertEquals(sanitiseBusName(null), null);
});

Deno.test('CORS allow-list and bounded JSON body', async () => {
  // Default allowed: prod + preview on both chembenzz4-ed9 and chembenzz4
  assertEquals(isAllowedOrigin('https://busly-web.chembenzz4-ed9.workers.dev'), true);
  assertEquals(
    isAllowedOrigin(
      'https://phase-4-integration-pilot-busly-web.chembenzz4-ed9.workers.dev',
    ),
    true,
  );
  assertEquals(isAllowedOrigin('https://busly-web.chembenzz4.workers.dev'), true);
  assertEquals(
    isAllowedOrigin('https://phase-3-supabase-busly-web.chembenzz4.workers.dev'),
    true,
  );

  // Localhost always allowed (http, any port)
  assertEquals(isAllowedOrigin('http://localhost:5173'), true);
  assertEquals(isAllowedOrigin('http://127.0.0.1:4173'), true);
  assertEquals(isAllowedOrigin('http://localhost'), true);

  // Blocked: null, http scheme on non-localhost, lookalike suffix, different subdomain
  assertEquals(isAllowedOrigin(null), false);
  assertEquals(isAllowedOrigin('http://busly-web.chembenzz4-ed9.workers.dev'), false);
  assertEquals(
    isAllowedOrigin('https://busly-web.chembenzz4-ed9.workers.dev.evil.com'),
    false,
  );
  assertEquals(isAllowedOrigin('https://busly-web.other-sub.workers.dev'), false);
  assertEquals(isAllowedOrigin('https://evil.example.com'), false);

  // Env override works and replaces defaults while keeping localhost
  const customEnv = 'https://busly.example.com,https://*-busly-web.custom99.workers.dev';
  assertEquals(isAllowedOrigin('https://busly.example.com', customEnv), true);
  assertEquals(
    isAllowedOrigin('https://feat-1-busly-web.custom99.workers.dev', customEnv),
    true,
  );
  assertEquals(
    isAllowedOrigin('https://busly-web.chembenzz4-ed9.workers.dev', customEnv),
    false,
  );
  assertEquals(isAllowedOrigin('http://localhost:5173', customEnv), true);

  const bigBody = JSON.stringify({ pad: 'x'.repeat(5000) });
  const bigReq = new Request('http://localhost/fn', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: bigBody,
  });
  assertEquals((await readBoundedJsonBody(bigReq)).ok, false);

  const nonJsonReq = new Request('http://localhost/fn', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: '{}',
  });
  assertEquals((await readBoundedJsonBody(nonJsonReq)).ok, false);
});

Deno.test('evaluateTimestamp flags future_time and stale', () => {
  const now = Date.parse('2026-12-01T08:00:00Z');
  assertEquals(evaluateTimestamp('2026-12-01T08:02:00Z', now, 5, 12), { ok: true });
  assertEquals(evaluateTimestamp('2026-12-01T08:10:00Z', now, 5, 12), {
    ok: false,
    reason: 'future_time',
  });
  assertEquals(evaluateTimestamp('2026-11-30T19:00:00Z', now, 5, 12), {
    ok: false,
    reason: 'stale',
  });
});

Deno.test('parseObservationPayload ignores unknown fields and validates required fields', () => {
  const parsed = parseObservationPayload({
    client_uuid: '11111111-1111-4111-8111-111111111111',
    installation_id: 'inst-abc',
    kind: 'sighting',
    bus_name: 'KLM Travels',
    destination: 'vadakke',
    stop_slug: 'college-front-gate',
    observed_at: '2026-12-01T08:00:00Z',
    already_on_bus: false,
    from_estimate_id: null,
    pilot_code: 'p1',
    unknown_extra: 'ignored',
  });
  assertEquals(parsed?.destination, 'vadakke');
  assertEquals(parseFeedbackPayload({ client_uuid: 'bad' }), null);
});

Deno.test('submit-observation handler covers valid, missing pepper, malformed, future, stale, unknown stop/bus, pilot', async () => {
  const ingested: Array<Record<string, unknown>> = [];
  const baseDeps = {
    getPepper: () => 'pepper-123',
    getPilotCodeSecret: () => 'pilot-secret',
    nowMs: () => Date.parse('2026-12-01T08:00:00Z'),
    lookupDestination: (slug: string) => Promise.resolve(slug === 'vadakke' ? 1 : null),
    lookupStop: (slug: string) =>
      Promise.resolve(slug === 'college-front-gate' ? 1 : null),
    lookupBusByNormalizedName: (norm: string) =>
      Promise.resolve(norm === 'klm travels' ? 'bus-uuid-1' : null),
    getConfig: () =>
      Promise.resolve({
        dailyLimit: 8,
        pilotDailyLimit: 60,
        futureToleranceMin: 5,
        maxReportAgeHours: 12,
      }),
    ingestObservation: (params: Record<string, unknown>) => {
      ingested.push(params);
      return Promise.resolve({ error: null });
    },
  };

  // Missing pepper -> 500
  const noPepperHandler = createSubmitObservationHandler({
    ...baseDeps,
    getPepper: () => undefined,
  });
  const res500 = await noPepperHandler(
    new Request('http://localhost/submit-observation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }),
  );
  assertEquals(res500.status, 500);

  const handler = createSubmitObservationHandler(baseDeps);

  // Malformed -> 400
  const res400 = await handler(
    new Request('http://localhost/submit-observation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'sighting' }),
    }),
  );
  assertEquals(res400.status, 400);

  // Invalid destination -> 400
  const resBadDest = await handler(
    new Request('http://localhost/submit-observation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_uuid: '11111111-1111-4111-8111-111111111111',
        installation_id: 'inst-1',
        kind: 'sighting',
        bus_name: 'KLM Travels',
        destination: 'invalid_dest',
        stop_slug: 'college-front-gate',
        observed_at: '2026-12-01T08:00:00Z',
        already_on_bus: false,
      }),
    }),
  );
  assertEquals(resBadDest.status, 400);

  // Future timestamp + unknown stop + unknown bus + pilot_code -> 200 {ok:true}, flagged
  const resFuture = await handler(
    new Request('http://localhost/submit-observation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_uuid: '22222222-2222-4222-8222-222222222222',
        installation_id: 'inst-1',
        kind: 'sighting',
        bus_name: 'Mystery Bus',
        destination: 'vadakke',
        stop_slug: 'retired-stop',
        observed_at: '2026-12-01T09:00:00Z',
        already_on_bus: false,
        pilot_code: 'pilot-secret',
      }),
    }),
  );
  assertEquals(resFuture.status, 200);
  assertEquals(ingested[0]?.p_eligible, false);
  assertEquals(ingested[0]?.p_exclusion_reason, 'future_time');
  assertEquals(ingested[0]?.p_stop_id, null);
  assertEquals(ingested[0]?.p_bus_id, null);
  assertEquals(ingested[0]?.p_source, 'pilot');
  assertEquals(ingested[0]?.p_daily_limit, 60);

  // Unknown stop with valid timestamp + wrong pilot_code -> 200, unknown_stop, public
  const resUnknownStop = await handler(
    new Request('http://localhost/submit-observation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_uuid: '33333333-3333-4333-8333-333333333333',
        installation_id: 'inst-1',
        kind: 'sighting',
        bus_name: 'aaa',
        destination: 'vadakke',
        stop_slug: 'unknown-stop',
        observed_at: '2026-12-01T08:00:00Z',
        already_on_bus: false,
        pilot_code: 'wrong-code',
      }),
    }),
  );
  assertEquals(resUnknownStop.status, 200);
  assertEquals(ingested[1]?.p_eligible, false);
  assertEquals(ingested[1]?.p_exclusion_reason, 'unknown_stop');
  assertEquals(ingested[1]?.p_submitted_bus_name, null);
  assertEquals(ingested[1]?.p_source, 'public');
  assertEquals(ingested[1]?.p_daily_limit, 8);
});

Deno.test('submit-feedback and get-catalogue handlers', async () => {
  const fbHandler = createSubmitFeedbackHandler({
    getPepper: () => 'pepper-123',
    getDailyLimit: () => Promise.resolve(30),
    ingestFeedback: (p) => {
      if (p.p_estimate_id === '99999999-9999-4999-8999-999999999999') {
        return Promise.resolve({
          data: { ok: false, code: 'unknown_estimate' },
          error: null,
        });
      }
      return Promise.resolve({ data: { ok: true }, error: null });
    },
  });

  const badEstRes = await fbHandler(
    new Request('http://localhost/submit-feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_uuid: '11111111-1111-4111-8111-111111111111',
        installation_id: 'inst-1',
        session_id: '22222222-2222-4222-8222-222222222222',
        estimate_id: '99999999-9999-4999-8999-999999999999',
        response: 'yes',
        reason: null,
      }),
    }),
  );
  assertEquals(badEstRes.status, 400);

  const okFbRes = await fbHandler(
    new Request('http://localhost/submit-feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_uuid: '11111111-1111-4111-8111-111111111111',
        installation_id: 'inst-1',
        session_id: '22222222-2222-4222-8222-222222222222',
        estimate_id: '44444444-4444-4444-8444-444444444444',
        response: 'no',
        reason: 'wrong_timing',
      }),
    }),
  );
  assertEquals(okFbRes.status, 200);

  const catHandler = createGetCatalogueHandler({
    fetchCatalogue: () => Promise.resolve({ destinations: [], stops: [], buses: [] }),
  });
  const catRes = await catHandler(new Request('http://localhost/get-catalogue'));
  assertEquals(catRes.status, 200);
  assertEquals(
    catRes.headers.get('Cache-Control'),
    'public, max-age=300, stale-while-revalidate=600',
  );
});

Deno.test('classifyTargetUrl refuses unclassifiable and non-allowlisted URLs', () => {
  assertEquals(classifyTargetUrl('http://127.0.0.1:54321', undefined), {
    allowed: true,
    target: 'local',
  });
  assertEquals(
    classifyTargetUrl('https://prodref.supabase.co', 'stagingref').allowed,
    false,
  );
  assertEquals(classifyTargetUrl('https://stagingref.supabase.co', 'stagingref'), {
    allowed: true,
    target: 'staging',
  });
  assertEquals(classifyTargetUrl('not-a-url', 'stagingref').allowed, false);
});

Deno.test('CORS OPTIONS succeeds even when client is missing, POST returns 500, and logDbError formats fields', async () => {
  const handler = createGetCatalogueHandler({
    hasClient: () => false,
    fetchCatalogue: () => Promise.resolve({ destinations: [], stops: [], buses: [] }),
  });

  const optRes = await handler(
    new Request('http://localhost/get-catalogue', {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:5173' },
    }),
  );
  assertEquals(optRes.status, 204);
  assertEquals(
    optRes.headers.get('Access-Control-Allow-Origin'),
    'http://localhost:5173',
  );

  const getRes = await handler(new Request('http://localhost/get-catalogue'));
  assertEquals(getRes.status, 500);

  // Verify getServiceSupabaseClient returns null when env vars are missing
  assertEquals(getServiceSupabaseClient('get-catalogue'), null);

  logDbError('get-catalogue', 'catalogue_stops', {
    code: '42501',
    message: 'permission denied',
    details: 'rls',
    hint: 'check grants',
  }, 403);
});

Deno.test('shared contract-examples fixtures pass Deno validation', async () => {
  const obsRaw = JSON.parse(
    await Deno.readTextFile(
      new URL('../../../docs/contract-examples/submit-observation.json', import.meta.url),
    ),
  ) as Record<string, unknown>;
  const fbRaw = JSON.parse(
    await Deno.readTextFile(
      new URL('../../../docs/contract-examples/submit-feedback.json', import.meta.url),
    ),
  ) as Record<string, unknown>;

  const obs = parseObservationPayload(obsRaw);
  const fb = parseFeedbackPayload(fbRaw);
  assertEquals(obs?.destination, 'vadakke');
  assertEquals(obs?.accuracy_m, 25);
  assertEquals(fb?.response, 'yes');
});
