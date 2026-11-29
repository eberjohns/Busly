export type DestinationSlug = 'vadakke' | 'shakthan';

export type FeedbackResponse = 'yes' | 'no';

export type FeedbackReason =
  'wrong_timing' | 'wrong_destination' | 'didnt_stop' | 'wasnt_waiting';

export interface DestinationItem {
  slug: DestinationSlug;
  name: string;
}

export interface StopItem {
  slug: string;
  name: string;
}

export interface BusCatalogueItem {
  name: string;
  aliases: string[];
}

export interface CatalogueResponse {
  destinations: DestinationItem[];
  stops: StopItem[];
  buses: BusCatalogueItem[];
}

export interface TileEstimate {
  estimate_id: string;
  arrival_at: string;
}

export interface BusEstimate {
  estimate_id: string;
  bus_name: string | null;
  destination: DestinationSlug;
  arrival_at: string;
}

export interface EstimatesResponse {
  server_time: string;
  generated_at: string;
  tiles: {
    vadakke: TileEstimate | null;
    shakthan: TileEstimate | null;
  };
  buses: BusEstimate[];
  fromCache?: boolean;
  fetched_at?: number;
}

export interface SubmitObservationPayload {
  client_uuid: string;
  installation_id: string;
  kind: 'sighting';
  bus_name: string | null;
  destination: DestinationSlug;
  stop_slug: string | null;
  observed_at: string;
  already_on_bus: boolean;
  from_estimate_id: string | null;
  pilot_code: string | null;
  lat?: number;
  lng?: number;
  accuracy_m?: number;
}

export interface SubmitFeedbackPayload {
  client_uuid: string;
  installation_id: string;
  session_id: string;
  estimate_id: string;
  response: FeedbackResponse;
  reason: FeedbackReason | null;
}

export type ApiResult =
  | { ok: true; queued?: boolean }
  | { ok: false; code: 'invalid_payload' | 'server_error' };

export interface ApiClient {
  getCatalogue(): Promise<CatalogueResponse>;
  getEstimates(stopSlug: string): Promise<EstimatesResponse>;
  submitObservation(payload: SubmitObservationPayload): Promise<ApiResult>;
  submitFeedback(payload: SubmitFeedbackPayload): Promise<ApiResult>;
}
