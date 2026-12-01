import { afterEach, describe, expect, it, vi } from 'vitest';
import obsFixture from '../../../../docs/contract-examples/submit-observation.json';
import fbFixture from '../../../../docs/contract-examples/submit-feedback.json';
import { SupabaseApi } from '../supabaseApi';
import type { SubmitFeedbackPayload, SubmitObservationPayload } from '../types';

describe('SupabaseApi', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('does not call fetch for getEstimates in collect-only mode', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const api = new SupabaseApi({
      baseUrl: 'https://example.supabase.co',
      anonKey: 'sb_publishable_test',
      collectOnly: true,
    });

    const res = await api.getEstimates();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(res.tiles.vadakke).toBeNull();
    expect(res.tiles.shakthan).toBeNull();
    expect(res.buses).toEqual([]);
  });

  it('sends exact headers and contract fixtures for observation and feedback', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() =>
        Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 })),
      );
    const api = new SupabaseApi({
      baseUrl: 'https://example.supabase.co/',
      anonKey: 'sb_publishable_test',
    });

    const obsRes = await api.submitObservation(obsFixture as SubmitObservationPayload);
    expect(obsRes).toEqual({ ok: true });
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://example.supabase.co/functions/v1/submit-observation',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: 'sb_publishable_test',
        },
        body: JSON.stringify(obsFixture),
      }),
    );

    const fbRes = await api.submitFeedback(fbFixture as SubmitFeedbackPayload);
    expect(fbRes).toEqual({ ok: true });
    expect(fetchSpy).toHaveBeenLastCalledWith(
      'https://example.supabase.co/functions/v1/submit-feedback',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: 'sb_publishable_test',
        },
        body: JSON.stringify(fbFixture),
      }),
    );
  });

  it('maps 400 invalid_payload to rejected and all other errors to retryable server_error', async () => {
    const api = new SupabaseApi({
      baseUrl: 'https://example.supabase.co',
      anonKey: 'sb_publishable_test',
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false, code: 'invalid_payload' }), {
        status: 400,
      }),
    );
    expect(await api.submitObservation(obsFixture as SubmitObservationPayload)).toEqual({
      ok: false,
      code: 'invalid_payload',
    });

    for (const status of [401, 403, 404, 413, 429, 500, 503]) {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response('error', { status }),
      );
      expect(await api.submitObservation(obsFixture as SubmitObservationPayload)).toEqual(
        {
          ok: false,
          code: 'server_error',
        },
      );
    }

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await api.submitObservation(obsFixture as SubmitObservationPayload)).toEqual({
      ok: false,
      code: 'server_error',
    });

    // 200 with HTML body -> retryable server_error
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('<html><body>Bad Gateway</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      }),
    );
    expect(await api.submitObservation(obsFixture as SubmitObservationPayload)).toEqual({
      ok: false,
      code: 'server_error',
    });

    // 200 with { ok: false } -> retryable server_error
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false }), { status: 200 }),
    );
    expect(await api.submitObservation(obsFixture as SubmitObservationPayload)).toEqual({
      ok: false,
      code: 'server_error',
    });

    // getCatalogue with invalid shape throws
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ wrong: true }), { status: 200 }),
    );
    await expect(api.getCatalogue()).rejects.toThrow('invalid shape');
  });

  it('aborts requests after 8 seconds and returns retryable server_error', async () => {
    vi.useFakeTimers();
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );

    const api = new SupabaseApi({
      baseUrl: 'https://example.supabase.co',
      anonKey: 'sb_publishable_test',
    });

    const promise = api.submitObservation(obsFixture as SubmitObservationPayload);
    await vi.advanceTimersByTimeAsync(8_000);
    expect(await promise).toEqual({ ok: false, code: 'server_error' });
  });
});
