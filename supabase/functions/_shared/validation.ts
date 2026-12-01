const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FEEDBACK_RESPONSES = new Set(['yes', 'no']);
const FEEDBACK_REASONS = new Set([
  'wrong_timing',
  'wrong_destination',
  'didnt_stop',
  'wasnt_waiting',
]);

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

export function isIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || value.trim().length === 0) return false;
  // Require timezone indicator (Z or +HH:MM / -HH:MM)
  if (!/(Z|[+-]\d{2}:\d{2})$/i.test(value)) return false;
  return !Number.isNaN(Date.parse(value));
}

export function sanitiseBusName(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'string') return null;

  // Strip control characters and collapse whitespace
  let cleaned = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      cleaned += raw[i];
    }
  }
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  if (cleaned.length < 2 || cleaned.length > 60) return null;
  // Must contain at least two alphanumeric characters
  const alnum = cleaned.match(/[a-z0-9]/gi);
  if (!alnum || alnum.length < 2) return null;
  // Reject repeated single character junk (e.g. "aaaa", "1111")
  const distinct = new Set(alnum.map((c) => c.toLowerCase()));
  if (distinct.size === 1 && cleaned.length >= 3) return null;

  return cleaned;
}

export function normaliseBusName(clean: string): string {
  return clean.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function evaluateTimestamp(
  observedAtIso: string,
  serverNowMs: number,
  futureToleranceMin: number,
  maxReportAgeHours: number,
): { ok: true } | { ok: false; reason: 'future_time' | 'stale' } {
  const observedMs = Date.parse(observedAtIso);
  if (observedMs > serverNowMs + futureToleranceMin * 60_000) {
    return { ok: false, reason: 'future_time' };
  }
  if (observedMs < serverNowMs - maxReportAgeHours * 3_600_000) {
    return { ok: false, reason: 'stale' };
  }
  return { ok: true };
}

export interface ParsedObservation {
  client_uuid: string;
  installation_id: string;
  kind: 'sighting';
  bus_name_raw: unknown;
  destination: string;
  stop_slug: string | null;
  observed_at: string;
  already_on_bus: boolean;
  from_estimate_id: string | null;
  pilot_code: string | null;
  lat: number | null;
  lng: number | null;
  accuracy_m: number | null;
}

export function parseObservationPayload(
  body: Record<string, unknown>,
): ParsedObservation | null {
  if (!isUuid(body.client_uuid)) return null;
  if (
    typeof body.installation_id !== 'string' || body.installation_id.trim().length === 0
  ) {
    return null;
  }
  if (body.installation_id.length > 128) return null;
  if (body.kind !== 'sighting') return null;
  if (typeof body.destination !== 'string' || body.destination.trim().length === 0) {
    return null;
  }
  if (
    body.stop_slug !== null && body.stop_slug !== undefined &&
    typeof body.stop_slug !== 'string'
  ) {
    return null;
  }
  if (!isIsoTimestamp(body.observed_at)) return null;
  if (typeof body.already_on_bus !== 'boolean') return null;

  if (
    body.from_estimate_id !== null &&
    body.from_estimate_id !== undefined &&
    !isUuid(body.from_estimate_id)
  ) {
    return null;
  }

  if (
    body.pilot_code !== null &&
    body.pilot_code !== undefined &&
    (typeof body.pilot_code !== 'string' || body.pilot_code.length > 128)
  ) {
    return null;
  }

  if (
    body.bus_name !== null &&
    body.bus_name !== undefined &&
    typeof body.bus_name !== 'string'
  ) {
    return null;
  }

  let lat: number | null = null;
  let lng: number | null = null;
  let accuracy_m: number | null = null;

  if (body.lat !== undefined && body.lat !== null) {
    if (
      typeof body.lat !== 'number' || !Number.isFinite(body.lat) || body.lat < -90 ||
      body.lat > 90
    ) {
      return null;
    }
    lat = Number(body.lat.toFixed(4));
  }
  if (body.lng !== undefined && body.lng !== null) {
    if (
      typeof body.lng !== 'number' || !Number.isFinite(body.lng) || body.lng < -180 ||
      body.lng > 180
    ) {
      return null;
    }
    lng = Number(body.lng.toFixed(4));
  }
  if (body.accuracy_m !== undefined && body.accuracy_m !== null) {
    if (
      typeof body.accuracy_m !== 'number' ||
      !Number.isFinite(body.accuracy_m) ||
      body.accuracy_m < 0 ||
      body.accuracy_m > 100_000
    ) {
      return null;
    }
    accuracy_m = Math.round(body.accuracy_m);
  }

  return {
    client_uuid: body.client_uuid,
    installation_id: body.installation_id.trim(),
    kind: 'sighting',
    bus_name_raw: body.bus_name ?? null,
    destination: body.destination.trim().toLowerCase(),
    stop_slug: typeof body.stop_slug === 'string'
      ? body.stop_slug.trim().toLowerCase()
      : null,
    observed_at: body.observed_at,
    already_on_bus: body.already_on_bus,
    from_estimate_id: (body.from_estimate_id as string | null | undefined) ?? null,
    pilot_code: typeof body.pilot_code === 'string' ? body.pilot_code.trim() : null,
    lat,
    lng,
    accuracy_m,
  };
}

export interface ParsedFeedback {
  client_uuid: string;
  installation_id: string;
  session_id: string;
  estimate_id: string;
  response: 'yes' | 'no';
  reason: string | null;
}

export function parseFeedbackPayload(
  body: Record<string, unknown>,
): ParsedFeedback | null {
  if (!isUuid(body.client_uuid)) return null;
  if (
    typeof body.installation_id !== 'string' || body.installation_id.trim().length === 0
  ) {
    return null;
  }
  if (body.installation_id.length > 128) return null;
  if (!isUuid(body.session_id)) return null;
  if (!isUuid(body.estimate_id)) return null;
  if (typeof body.response !== 'string' || !FEEDBACK_RESPONSES.has(body.response)) {
    return null;
  }
  if (
    body.reason !== null &&
    body.reason !== undefined &&
    (typeof body.reason !== 'string' || !FEEDBACK_REASONS.has(body.reason))
  ) {
    return null;
  }

  return {
    client_uuid: body.client_uuid,
    installation_id: body.installation_id.trim(),
    session_id: body.session_id,
    estimate_id: body.estimate_id,
    response: body.response as 'yes' | 'no',
    reason: (body.reason as string | null | undefined) ?? null,
  };
}
