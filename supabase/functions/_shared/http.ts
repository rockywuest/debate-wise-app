/** Error with a stable, client-facing code. Anything else becomes a generic 500. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(code);
    this.name = 'HttpError';
  }
}

const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const isOriginAllowed = (origin: string | null): boolean =>
  origin === null || allowedOrigins.length === 0 || allowedOrigins.includes(origin);

const corsHeaders = (req: Request): Headers => {
  const headers = new Headers({
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  });
  const origin = req.headers.get('Origin');
  if (allowedOrigins.length === 0) {
    // Unconfigured deployments stay usable; every request still needs a valid user JWT.
    headers.set('Access-Control-Allow-Origin', '*');
  } else if (origin && allowedOrigins.includes(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
  }
  return headers;
};

const json = (req: Request, status: number, body: unknown): Response => {
  const headers = corsHeaders(req);
  headers.set('Content-Type', 'application/json');
  return new Response(JSON.stringify(body), { status, headers });
};

/**
 * Wraps a POST handler with CORS, method and origin checks and uniform error
 * responses. User content is never logged.
 */
export const serveJson = (name: string, handler: (req: Request) => Promise<unknown>) =>
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: isOriginAllowed(req.headers.get('Origin')) ? 204 : 403, headers: corsHeaders(req) });
    }
    if (!isOriginAllowed(req.headers.get('Origin'))) {
      return json(req, 403, { error: 'origin_not_allowed' });
    }
    if (req.method !== 'POST') {
      return json(req, 405, { error: 'method_not_allowed' });
    }

    try {
      return json(req, 200, await handler(req));
    } catch (error) {
      if (error instanceof HttpError) {
        if (error.status >= 500) console.error(`[${name}] ${error.code}`, error.details ?? '');
        return json(req, error.status, { error: error.code, ...(error.status < 500 && error.details ? { details: error.details } : {}) });
      }
      console.error(`[${name}] unexpected error`, error instanceof Error ? error.message : error);
      return json(req, 500, { error: 'internal_error' });
    }
  });

export const readJsonBody = async (req: Request, maxBytes = 32_768): Promise<unknown> => {
  const raw = await req.text();
  if (new TextEncoder().encode(raw).byteLength > maxBytes) {
    throw new HttpError(413, 'payload_too_large');
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'invalid_json');
  }
};
