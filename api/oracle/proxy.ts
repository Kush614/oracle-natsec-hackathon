// Generic CORS proxy for ORACLE source modules.
// Restricted to a small allowlist to prevent abuse.
//
// GET /api/oracle/proxy?url=<encoded>

export const config = { runtime: 'edge' };

const ALLOWLIST = [
  'api.acleddata.com',
  'api.opensanctions.org',
  'gamma-api.polymarket.com',
  'api.exa.ai',
  'api.shodan.io',
  'firms.modaps.eosdis.nasa.gov',
  'api.eia.gov',
  'api.stlouisfed.org',
  'data-live.flightradar24.com',
  'feodotracker.abuse.ch',
  'urlhaus-api.abuse.ch',
  'otx.alienvault.com',
  'msi.nga.mil',
  'api.cloudflare.com',
  'data.aishub.net',
  'historic.ais.barentswatch.no',
];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    },
  });
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Api-Key',
      },
    });
  }
  const reqUrl = new URL(req.url);
  const target = reqUrl.searchParams.get('url');
  if (!target) return jsonResponse({ error: 'url param required' }, 400);

  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return jsonResponse({ error: 'invalid url' }, 400);
  }
  if (!ALLOWLIST.some((host) => parsed.hostname === host || parsed.hostname.endsWith('.' + host))) {
    return jsonResponse({ error: 'host not allowlisted', host: parsed.hostname }, 403);
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: forwardHeaders(req),
    });
    const ct = upstream.headers.get('content-type') ?? 'text/plain';
    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        'Content-Type': ct,
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=60',
      },
    });
  } catch (err) {
    return jsonResponse({ error: 'fetch failed', detail: String(err).slice(0, 200) }, 502);
  }
}

function forwardHeaders(req: Request): HeadersInit {
  const h: Record<string, string> = { 'User-Agent': 'ORACLE/1.0' };
  const auth = req.headers.get('authorization');
  if (auth) h.Authorization = auth;
  const apiKey = req.headers.get('x-api-key');
  if (apiKey) h['x-api-key'] = apiKey;
  return h;
}
