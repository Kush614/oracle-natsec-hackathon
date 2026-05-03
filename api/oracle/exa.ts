// Exa.ai OSINT search proxy.
// POST /api/oracle/exa  body: { query: string, numResults?: number }
// env: EXA_API_KEY

export const config = { runtime: 'edge' };

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300',
    },
  });
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' } });
  }
  if (req.method !== 'POST') return jsonResponse({ error: 'method not allowed' }, 405);

  const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
  const key = env.EXA_API_KEY;

  let body: { query?: string; numResults?: number };
  try {
    body = (await req.json()) as { query?: string; numResults?: number };
  } catch {
    return jsonResponse({ error: 'invalid JSON' }, 400);
  }
  const query = body.query?.trim();
  if (!query) return jsonResponse({ error: 'query required' }, 400);

  if (!key) {
    return jsonResponse({
      source: 'fallback',
      reason: 'EXA_API_KEY not configured',
      query,
      results: [
        { title: 'Reuters: ' + query, url: 'https://www.reuters.com/search?q=' + encodeURIComponent(query), text: 'Wire-service summary placeholder. Set EXA_API_KEY for real results.', publishedDate: new Date().toISOString() },
        { title: 'BBC: ' + query, url: 'https://www.bbc.co.uk/search?q=' + encodeURIComponent(query), text: 'BBC summary placeholder.', publishedDate: new Date(Date.now() - 3600000).toISOString() },
      ],
    });
  }

  try {
    const upstream = await fetch('https://api.exa.ai/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': key },
      body: JSON.stringify({
        query,
        numResults: body.numResults ?? 10,
        useAutoprompt: true,
        contents: { highlights: { numSentences: 3 }, summary: true },
      }),
    });
    const data = await upstream.json();
    return jsonResponse({ source: 'exa.ai', query, ...data });
  } catch (err) {
    return jsonResponse({ source: 'fallback', error: String(err).slice(0, 200), results: [] });
  }
}
