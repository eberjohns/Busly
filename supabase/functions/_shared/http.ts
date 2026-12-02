export const MAX_BODY_BYTES = 4096;

const LOCALHOST_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;
const WILDCARD_ENTRY_RE = /^https:\/\/\*-busly-web\.([a-z0-9-]+)\.workers\.dev$/i;

const DEFAULT_ALLOWED_ORIGINS = [
  'https://busly-web.chembenzz4.workers.dev',
  'https://*-busly-web.chembenzz4.workers.dev',
  'https://busly-web.chembenzz4-ed9.workers.dev',
  'https://*-busly-web.chembenzz4-ed9.workers.dev',
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesOriginRule(origin: string, rule: string): boolean {
  const trimmed = rule.trim();
  if (!trimmed.toLowerCase().startsWith('https://')) {
    return false;
  }

  const wildcardMatch = trimmed.match(WILDCARD_ENTRY_RE);
  if (wildcardMatch) {
    const sub = wildcardMatch[1];
    const previewRe = new RegExp(
      `^https://[a-z0-9-]+-busly-web\\.${escapeRegex(sub)}\\.workers\\.dev$`,
      'i',
    );
    return previewRe.test(origin);
  }

  return origin.toLowerCase() === trimmed.toLowerCase();
}

export function isAllowedOrigin(
  origin: string | null,
  allowedOriginsEnv?: string,
): boolean {
  if (!origin) return false;
  if (LOCALHOST_RE.test(origin)) return true;

  const raw = allowedOriginsEnv !== undefined
    ? allowedOriginsEnv
    : Deno.env.get('ALLOWED_ORIGINS');

  const rules = raw && raw.trim().length > 0
    ? raw.split(',').map((s) => s.trim()).filter(Boolean)
    : DEFAULT_ALLOWED_ORIGINS;

  return rules.some((rule) => matchesOriginRule(origin, rule));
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
