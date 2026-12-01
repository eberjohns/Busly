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

async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit,
  parse: (res: Response) => Promise<T>,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    return await parse(res);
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
    return await fetchJsonWithTimeout(
      this.fnUrl('get-catalogue'),
      {
        method: 'GET',
        headers: {
          apikey: this.anonKey,
        },
      },
      async (res) => {
        if (!res.ok) {
          throw new Error(`get-catalogue failed (${res.status})`);
        }
        const data = (await res.json()) as Partial<CatalogueResponse> | null;
        if (!data || !Array.isArray(data.destinations) || !Array.isArray(data.stops)) {
          throw new Error('get-catalogue returned invalid shape');
        }
        return {
          destinations: data.destinations,
          stops: data.stops,
          buses: Array.isArray(data.buses) ? data.buses : [],
        };
      },
    );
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
      return await fetchJsonWithTimeout<ApiResult>(
        this.fnUrl(name),
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: this.anonKey,
          },
          body: JSON.stringify(payload),
        },
        async (res) => {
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
            try {
              const body = (await res.json()) as { ok?: boolean } | null;
              if (body && body.ok === true) {
                return { ok: true };
              }
            } catch {
              // Non-JSON 2xx (e.g. HTML) -> treat as retryable server_error
            }
            return { ok: false, code: 'server_error' };
          }

          return { ok: false, code: 'server_error' };
        },
      );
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
