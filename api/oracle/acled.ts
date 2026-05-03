// ACLED conflict events proxy.
// Free researcher tier requires email + key.
//
// GET /api/oracle/acled?days=7&country=Israel
// env: ACLED_API_KEY, ACLED_EMAIL

export const config = { runtime: 'edge' };

interface AcledEvent {
  event_id_cnty: string;
  event_date: string;
  event_type: string;
  sub_event_type: string;
  actor1: string;
  actor2: string;
  country: string;
  location: string;
  latitude: string;
  longitude: string;
  fatalities: string;
  notes: string;
}

function jsonResponse(body: unknown, status = 200, cacheSeconds = 1800): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': `public, max-age=${cacheSeconds}`,
    },
  });
}

// Curated demo events so the demo always works without keys.
const FALLBACK: AcledEvent[] = [
  { event_id_cnty: 'GAZ-001', event_date: new Date(Date.now() - 6 * 3600000).toISOString().slice(0, 10), event_type: 'Battles', sub_event_type: 'Armed clash', actor1: 'Hamas', actor2: 'Israeli forces', country: 'Gaza Strip', location: 'Gaza', latitude: '31.5', longitude: '34.45', fatalities: '12', notes: 'Exchange of fire near border' },
  { event_id_cnty: 'UKR-188', event_date: new Date(Date.now() - 12 * 3600000).toISOString().slice(0, 10), event_type: 'Explosions/Remote violence', sub_event_type: 'Shelling/artillery/missile attack', actor1: 'Military Forces of Russia', actor2: 'Civilians (Ukraine)', country: 'Ukraine', location: 'Pokrovsk', latitude: '48.28', longitude: '37.18', fatalities: '4', notes: 'Sustained shelling of urban districts' },
  { event_id_cnty: 'SDN-040', event_date: new Date(Date.now() - 24 * 3600000).toISOString().slice(0, 10), event_type: 'Battles', sub_event_type: 'Armed clash', actor1: 'RSF', actor2: 'Military Forces of Sudan', country: 'Sudan', location: 'Khartoum', latitude: '15.5', longitude: '32.5', fatalities: '8', notes: 'Engagements in central Khartoum' },
  { event_id_cnty: 'HTI-077', event_date: new Date(Date.now() - 30 * 3600000).toISOString().slice(0, 10), event_type: 'Violence against civilians', sub_event_type: 'Attack', actor1: 'Gang (Haiti)', actor2: 'Civilians (Haiti)', country: 'Haiti', location: 'Port-au-Prince', latitude: '18.5', longitude: '-72.3', fatalities: '6', notes: 'Coordinated attack on neighborhood' },
  { event_id_cnty: 'LBN-021', event_date: new Date(Date.now() - 48 * 3600000).toISOString().slice(0, 10), event_type: 'Explosions/Remote violence', sub_event_type: 'Air/drone strike', actor1: 'Military Forces of Israel', actor2: 'Hezbollah', country: 'Lebanon', location: 'South Lebanon', latitude: '33.85', longitude: '35.5', fatalities: '3', notes: 'Targeted strike on commander vehicle' },
  { event_id_cnty: 'MMR-099', event_date: new Date(Date.now() - 72 * 3600000).toISOString().slice(0, 10), event_type: 'Battles', sub_event_type: 'Armed clash', actor1: 'Resistance forces', actor2: 'Military Forces of Myanmar', country: 'Myanmar', location: 'Sagaing', latitude: '22.0', longitude: '96.0', fatalities: '22', notes: 'PDF offensive in Sagaing' },
];

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' } });
  }
  if (req.method !== 'GET') return jsonResponse({ error: 'method not allowed' }, 405);

  const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
  const key = env.ACLED_API_KEY;
  const email = env.ACLED_EMAIL;

  if (!key || !email) {
    return jsonResponse({ source: 'fallback', reason: 'ACLED_API_KEY+ACLED_EMAIL not configured', count: FALLBACK.length, data: FALLBACK });
  }

  const url = new URL(req.url);
  const days = Number(url.searchParams.get('days') ?? '7');
  const country = url.searchParams.get('country') ?? '';
  const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);

  const params = new URLSearchParams({
    key,
    email,
    event_date: since,
    event_date_where: '>=',
    fields: 'event_id_cnty|event_date|event_type|sub_event_type|actor1|actor2|country|location|latitude|longitude|fatalities|notes',
    limit: '500',
  });
  if (country) params.set('country', country);

  try {
    const upstream = await fetch(`https://api.acleddata.com/acled/read?${params.toString()}`, {
      headers: { 'User-Agent': 'ORACLE/1.0', Accept: 'application/json' },
    });
    if (!upstream.ok) {
      return jsonResponse({ source: 'fallback', upstreamStatus: upstream.status, count: FALLBACK.length, data: FALLBACK });
    }
    const data = (await upstream.json()) as { data?: AcledEvent[] };
    return jsonResponse({
      source: 'acleddata.com',
      fetchedAt: new Date().toISOString(),
      count: data.data?.length ?? 0,
      data: data.data ?? [],
    });
  } catch (err) {
    return jsonResponse({ source: 'fallback', error: String(err).slice(0, 200), count: FALLBACK.length, data: FALLBACK });
  }
}
