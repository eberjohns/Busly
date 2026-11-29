import type {
  ApiClient,
  ApiResult,
  CatalogueResponse,
  EstimatesResponse,
  SubmitFeedbackPayload,
  SubmitObservationPayload,
} from './types';

export type MockScenario =
  'normal' | 'sparse' | 'empty' | 'offline' | 'queued' | 'rejected' | 'feedback';

export function getDevScenario(): MockScenario {
  if (!import.meta.env.DEV || typeof window === 'undefined') return 'normal';
  const param = new URLSearchParams(window.location.search).get('scenario');
  switch (param) {
    case 'sparse':
    case 'empty':
    case 'offline':
    case 'queued':
    case 'rejected':
    case 'feedback':
      return param;
    default:
      return 'normal';
  }
}

const CATALOGUE: CatalogueResponse = {
  destinations: [
    { slug: 'vadakke', name: 'Vadakke Stand' },
    { slug: 'shakthan', name: 'Shakthan Stand' },
  ],
  stops: [
    { slug: 'college-front-gate', name: 'College Front Gate' },
    { slug: 'swapna-stop', name: 'Swapna Stop' },
    { slug: 'jilla-hospital-stop', name: 'Jilla Hospital Stop' },
  ],
  buses: [
    { name: 'KLM Travels', aliases: ['klm', 'k l m'] },
    { name: 'Town Express', aliases: ['town exp', 'townexpress'] },
    { name: 'Green Line', aliases: ['greenline', 'green'] },
    { name: 'Test Bus 04', aliases: ['tb4'] },
    { name: 'Test Bus 05', aliases: ['tb5'] },
    { name: 'Test Bus 06', aliases: ['tb6'] },
  ],
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => globalThis.setTimeout(resolve, ms));
}

function isoOffsetMinutes(nowMs: number, minutes: number): string {
  return new Date(nowMs + minutes * 60_000).toISOString();
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export class MockApi implements ApiClient {
  private readonly getScenario: () => MockScenario;
  private readonly baseNowMs: number;
  readonly writtenObservations: SubmitObservationPayload[] = [];
  readonly writtenFeedback: SubmitFeedbackPayload[] = [];
  private readonly seenClientUuids = new Set<string>();

  constructor(getScenario: () => MockScenario = getDevScenario, baseNowMs = Date.now()) {
    this.getScenario = getScenario;
    this.baseNowMs = baseNowMs;
  }

  async getCatalogue(): Promise<CatalogueResponse> {
    if (isBrowserOffline()) {
      throw new Error('Offline');
    }
    await delay(120);
    return CATALOGUE;
  }

  async getEstimates(stopSlug: string): Promise<EstimatesResponse> {
    if (isBrowserOffline()) {
      throw new Error('Offline');
    }
    await delay(220);
    const nowMs = Date.now();
    const anchorMs = this.baseNowMs;
    const scenario = this.getScenario();
    const stopOffset =
      stopSlug === 'swapna-stop' ? 2 : stopSlug === 'jilla-hospital-stop' ? 4 : 0;

    if (scenario === 'empty') {
      return {
        server_time: new Date(nowMs).toISOString(),
        generated_at: new Date(nowMs).toISOString(),
        tiles: { vadakke: null, shakthan: null },
        buses: [],
      };
    }

    if (scenario === 'sparse') {
      return {
        server_time: new Date(nowMs).toISOString(),
        generated_at: new Date(nowMs).toISOString(),
        tiles: {
          vadakke: {
            estimate_id: 'est-klm-1',
            arrival_at: isoOffsetMinutes(anchorMs, 6 + stopOffset),
          },
          shakthan: null,
        },
        buses: [
          {
            estimate_id: 'est-klm-1',
            bus_name: 'KLM Travels',
            destination: 'vadakke',
            arrival_at: isoOffsetMinutes(anchorMs, 6 + stopOffset),
          },
        ],
      };
    }

    if (scenario === 'feedback') {
      return {
        server_time: new Date(nowMs).toISOString(),
        generated_at: new Date(nowMs).toISOString(),
        tiles: {
          vadakke: {
            estimate_id: 'est-klm-1',
            arrival_at: isoOffsetMinutes(anchorMs, 4 + stopOffset),
          },
          shakthan: {
            estimate_id: 'est-town-1',
            arrival_at: isoOffsetMinutes(anchorMs, 8 + stopOffset),
          },
        },
        buses: [
          {
            estimate_id: 'est-fb-soon',
            bus_name: 'KLM Travels',
            destination: 'vadakke',
            arrival_at: isoOffsetMinutes(anchorMs, 0.5),
          },
          {
            estimate_id: 'est-klm-1',
            bus_name: 'KLM Travels',
            destination: 'vadakke',
            arrival_at: isoOffsetMinutes(anchorMs, 4 + stopOffset),
          },
          {
            estimate_id: 'est-town-1',
            bus_name: 'Town Express',
            destination: 'shakthan',
            arrival_at: isoOffsetMinutes(anchorMs, 8 + stopOffset),
          },
        ],
      };
    }

    const buses = [
      {
        estimate_id: 'est-klm-1',
        bus_name: 'KLM Travels',
        destination: 'vadakke' as const,
        arrival_at: isoOffsetMinutes(anchorMs, 4 + stopOffset),
      },
      {
        estimate_id: 'est-town-1',
        bus_name: 'Town Express',
        destination: 'shakthan' as const,
        arrival_at: isoOffsetMinutes(anchorMs, 8 + stopOffset),
      },
      {
        estimate_id: 'est-green-1',
        bus_name: 'Green Line',
        destination: 'vadakke' as const,
        arrival_at: isoOffsetMinutes(anchorMs, 13 + stopOffset),
      },
      {
        estimate_id: 'est-anon-1',
        bus_name: null,
        destination: 'shakthan' as const,
        arrival_at: isoOffsetMinutes(anchorMs, 19 + stopOffset),
      },
      {
        estimate_id: 'est-tb4-1',
        bus_name: 'Test Bus 04',
        destination: 'shakthan' as const,
        arrival_at: isoOffsetMinutes(anchorMs, 25 + stopOffset),
      },
    ];

    return {
      server_time: new Date(nowMs).toISOString(),
      generated_at: new Date(nowMs).toISOString(),
      tiles: {
        vadakke: {
          estimate_id: 'est-klm-1',
          arrival_at: isoOffsetMinutes(anchorMs, 4 + stopOffset),
        },
        shakthan: {
          estimate_id: 'est-town-1',
          arrival_at: isoOffsetMinutes(anchorMs, 8 + stopOffset),
        },
      },
      buses,
      fromCache: scenario === 'offline',
    };
  }

  async submitObservation(payload: SubmitObservationPayload): Promise<ApiResult> {
    if (isBrowserOffline()) {
      throw new Error('Offline');
    }
    await delay(200);
    const scenario = this.getScenario();
    if (scenario === 'rejected') {
      return { ok: false, code: 'invalid_payload' };
    }
    if (scenario === 'queued' || scenario === 'offline') {
      return { ok: false, code: 'server_error' };
    }
    if (!this.seenClientUuids.has(payload.client_uuid)) {
      this.seenClientUuids.add(payload.client_uuid);
      this.writtenObservations.push(payload);
    }
    return { ok: true };
  }

  async submitFeedback(payload: SubmitFeedbackPayload): Promise<ApiResult> {
    if (isBrowserOffline()) {
      throw new Error('Offline');
    }
    await delay(150);
    if (!this.seenClientUuids.has(payload.client_uuid)) {
      this.seenClientUuids.add(payload.client_uuid);
      this.writtenFeedback.push(payload);
    }
    return { ok: true };
  }
}
