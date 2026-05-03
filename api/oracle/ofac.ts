// OFAC SDN list — daily refresh, vessel/MMSI extraction.
// Returns a small JSON of vessel-tagged sanctioned entities.
//
// GET /api/oracle/ofac

export const config = { runtime: 'edge' };

interface OfacEntry {
  type: string;
  name: string;
  ids: string[];        // MMSI/IMO when present
  programs: string[];
  flag?: string;
}

function jsonResponse(body: unknown, status = 200, cacheSeconds = 21600): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': `public, max-age=${cacheSeconds}`,
    },
  });
}

// SDN.CSV is huge (~30MB). For the demo we use the search API endpoint
// which serves a JSON subset. Falls back to a curated list if upstream blocks.
const FALLBACK_VESSEL_MMSIS = [
  '273415750', '273419220', '273441220', '352001999',
  '566123456', '725000123', '477001234', '538008411',
];

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
      },
    });
  }
  if (req.method !== 'GET') return jsonResponse({ error: 'method not allowed' }, 405);

  try {
    // Fetch the search-friendly XML feed instead of the giant CSV.
    const upstream = await fetch(
      'https://www.treasury.gov/ofac/downloads/sdn.xml',
      { headers: { 'User-Agent': 'ORACLE/1.0' } },
    );
    if (!upstream.ok) {
      return jsonResponse({
        source: 'fallback',
        upstreamStatus: upstream.status,
        vessels: FALLBACK_VESSEL_MMSIS.map((id) => ({ id, type: 'vessel' })),
      });
    }
    const xml = await upstream.text();
    const entries = parseVessels(xml);
    return jsonResponse({
      source: 'treasury.gov',
      fetchedAt: new Date().toISOString(),
      total: entries.length,
      vessels: entries.slice(0, 500), // keep payload sane
    });
  } catch (err) {
    return jsonResponse({
      source: 'fallback',
      error: String(err).slice(0, 200),
      vessels: FALLBACK_VESSEL_MMSIS.map((id) => ({ id, type: 'vessel' })),
    });
  }
}

function parseVessels(xml: string): OfacEntry[] {
  const out: OfacEntry[] = [];
  // Crude but adequate XML parse for Vessel-typed entries.
  const sdnEntryRegex = /<sdnEntry>([\s\S]*?)<\/sdnEntry>/g;
  let m: RegExpExecArray | null;
  while ((m = sdnEntryRegex.exec(xml))) {
    const block = m[1] ?? '';
    const isVessel = /<sdnType>Vessel<\/sdnType>/i.test(block);
    if (!isVessel) continue;
    const name = block.match(/<lastName>([^<]+)<\/lastName>/)?.[1] ?? 'UNKNOWN';
    const programs = Array.from(block.matchAll(/<program>([^<]+)<\/program>/g)).map((x) => x[1]!);
    const ids: string[] = [];
    const idRegex = /<id>([\s\S]*?)<\/id>/g;
    let idMatch: RegExpExecArray | null;
    while ((idMatch = idRegex.exec(block))) {
      const idBlock = idMatch[1] ?? '';
      const idType = idBlock.match(/<idType>([^<]+)<\/idType>/)?.[1] ?? '';
      const idNumber = idBlock.match(/<idNumber>([^<]+)<\/idNumber>/)?.[1] ?? '';
      if (/MMSI|IMO|Call Sign/i.test(idType) && idNumber) ids.push(idNumber);
    }
    const flag = block.match(/<vesselFlag>([^<]+)<\/vesselFlag>/)?.[1];
    out.push({ type: 'vessel', name: name.trim(), ids, programs, flag });
  }
  return out;
}
