// OpenSky — global aircraft state vectors. CORS-friendly (no auth).
// Heavy payload — we sample to ~500 random aircraft to keep the globe fast.
import type { Aircraft } from '../types';
import { setAircraft, markSource } from '../store-extras';

const URL = 'https://opensky-network.org/api/states/all';

// Heuristic for "military-ish" callsigns
const MIL_PREFIXES = ['RCH', 'CNV', 'PAT', 'SAM', 'AF1', 'NAVY', 'IRON', 'BISON', 'LAGR', 'CMTS'];

export async function fetchOpenSky(): Promise<Aircraft[]> {
  try {
    const r = await fetch(URL);
    if (!r.ok) throw new Error('upstream ' + r.status);
    const data = (await r.json()) as {
      time: number;
      states: Array<unknown[]> | null;
    };
    if (!data.states) {
      markSource('OpenSky', true, 0);
      return [];
    }
    const out: Aircraft[] = [];
    for (const s of data.states) {
      const lon = s[5];
      const lat = s[6];
      if (typeof lat !== 'number' || typeof lon !== 'number') continue;
      const callsign = typeof s[1] === 'string' ? s[1].trim() : undefined;
      const icao24 = typeof s[0] === 'string' ? s[0] : '';
      if (!icao24) continue;
      const isMil = !!callsign && MIL_PREFIXES.some((p) => callsign.startsWith(p));
      out.push({
        icao24,
        callsign,
        originCountry: typeof s[2] === 'string' ? s[2] : undefined,
        lat,
        lon,
        altitude: typeof s[7] === 'number' ? s[7] : undefined,
        velocity: typeof s[9] === 'number' ? s[9] : undefined,
        heading: typeof s[10] === 'number' ? s[10] : undefined,
        isMilitary: isMil,
        lastSeen: new Date(data.time * 1000).toISOString(),
      });
    }
    // Down-sample for performance — keep all military-tagged + random sample of civilian.
    const mil = out.filter((a) => a.isMilitary);
    const civ = out.filter((a) => !a.isMilitary);
    const sampled = [...mil, ...sample(civ, Math.max(0, 500 - mil.length))];
    setAircraft(sampled);
    markSource('OpenSky', true, sampled.length);
    return sampled;
  } catch (err) {
    markSource('OpenSky', false, 0, String(err).slice(0, 100));
    return [];
  }
}

function sample<T>(arr: T[], n: number): T[] {
  if (arr.length <= n) return arr;
  const out: T[] = [];
  const seen = new Set<number>();
  while (out.length < n) {
    const i = Math.floor(Math.random() * arr.length);
    if (seen.has(i)) continue;
    seen.add(i);
    out.push(arr[i]!);
  }
  return out;
}
