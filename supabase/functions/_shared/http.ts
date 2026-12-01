export const MAX_BODY_BYTES = 4096;

const PREVIEW_WORKER_RE = /^https:\/\/[a-z0-9-]+-busly-web\.chembenzz4\.workers\.dev$/i;
const LOCALHOST_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;
const PROD_WORKER_ORIGIN = 'https://busly-web.chembenzz4.workers.dev';

export function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false;
  if (origin === PROD_WORKER_ORIGIN) return true;
  if (PREVIEW_WORKER_RE.test(origin)) return true;
  if (LOCALHOST_RE.test(origin)) return true;
  return false;
}

export function buildCorsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, apikey, Authorization, x-client-info',
    'Access-Control-Max-Age': '86400',
  };
  if (origin && isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

export function jsonResponse(
  body: unknown,
  status: number,
  origin: string | null,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...buildCorsHeaders(origin),
      ...extraHeaders,
    },
  });
}

export async function readBoundedJsonBody(
  req: Request,
  maxBytes = MAX_BODY_BYTES,
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false }> {
  const contentType = req.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return { ok: false };
  }

  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader !== null) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false };
    }
  }

  const buf = await req.arrayBuffer();
  if (buf.byteLength === 0 || buf.byteLength > maxBytes) {
    return { ok: false };
  }

  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(buf);
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { ok: false };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return { ok: false };
  }
}
