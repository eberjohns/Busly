import type {
  ApiClient,
  ApiResult,
  CatalogueResponse,
  EstimatesResponse,
  SubmitFeedbackPayload,
  SubmitObservationPayload,
} from './types';

const REQUEST_TIMEOUT_MS = 8_000;

export interface SupabaseApiConfig {
  baseUrl: string;
  anonKey: string;
  collectOnly?: boolean;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export class SupabaseApi implements ApiClient {
  private readonly baseUrl: string;
  private readonly anonKey: string;
  private readonly collectOnly: boolean;

  constructor(config: SupabaseApiConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.anonKey = config.anonKey;
    this.collectOnly = config.collectOnly ?? true;
  }

  private fnUrl(name: string): string {
    return `${this.baseUrl}/functions/v1/${name}`;
  }

  async getCatalogue(): Promise<CatalogueResponse> {
    const res = await fetchWithTimeout(this.fnUrl('get-catalogue'), {
      method: 'GET',
      headers: {
        apikey: this.anonKey,
      },
    });
    if (!res.ok) {
      throw new Error(`get-catalogue failed (${res.status})`);
    }
    return (await res.json()) as CatalogueResponse;
  }

  async getEstimates(): Promise<EstimatesResponse> {
    // Collect-only mode (Phase 4): never call the backend for estimates (D-20).
    if (this.collectOnly) {
      const nowIso = new Date().toISOString();
      return {
        server_time: nowIso,
        generated_at: nowIso,
        tiles: { vadakke: null, shakthan: null },
        buses: [],
      };
    }

    const nowIso = new Date().toISOString();
    return {
      server_time: nowIso,
      generated_at: nowIso,
      tiles: { vadakke: null, shakthan: null },
      buses: [],
    };
  }

  private async postFn(name: string, payload: unknown): Promise<ApiResult> {
    try {
      const res = await fetchWithTimeout(this.fnUrl(name), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: this.anonKey,
        },
        body: JSON.stringify(payload),
      });

      if (res.status === 400) {
        try {
          const body = (await res.json()) as { ok?: boolean; code?: string };
          if (body.code === 'invalid_payload') {
            return { ok: false, code: 'invalid_payload' };
          }
        } catch {
          // Malformed error body -> treat as retryable server_error
        }
        return { ok: false, code: 'server_error' };
      }

      if (res.ok) {
        return { ok: true };
      }

      return { ok: false, code: 'server_error' };
    } catch {
      return { ok: false, code: 'server_error' };
    }
  }

  submitObservation(payload: SubmitObservationPayload): Promise<ApiResult> {
    return this.postFn('submit-observation', payload);
  }

  submitFeedback(payload: SubmitFeedbackPayload): Promise<ApiResult> {
    return this.postFn('submit-feedback', payload);
  }
}
