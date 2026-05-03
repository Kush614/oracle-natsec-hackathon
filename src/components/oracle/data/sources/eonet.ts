// NASA EONET — natural events (fires, storms, volcanoes). CORS-friendly.
import type { NaturalEvent } from '../types';
import { setNaturalEvents, markSource } from '../store-extras';

const URL = 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=14&limit=200';

export async function fetchEONET(): Promise<NaturalEvent[]> {
  try {
    const r = await fetch(URL);
    if (!r.ok) throw new Error('upstream ' + r.status);
    const data = (await r.json()) as {
      events: Array<{
        id: string;
        title: string;
        categories: Array<{ title: string }>;
        sources?: Array<{ url: string }>;
        geometry: Array<{ date: string; coordinates: number[] }>;
      }>;
    };
    const out: NaturalEvent[] = [];
    for (const e of data.events) {
      const last = e.geometry[e.geometry.length - 1];
      if (!last) continue;
      const coords = last.coordinates;
      const lat = typeof coords[1] === 'number' ? coords[1] : null;
      const lon = typeof coords[0] === 'number' ? coords[0] : null;
      if (lat === null || lon === null) continue;
      out.push({
        id: e.id,
        title: e.title,
        category: e.categories[0]?.title ?? 'Unknown',
        lat,
        lon,
        date: last.date,
        url: e.sources?.[0]?.url,
      });
    }
    setNaturalEvents(out);
    markSource('NASA-EONET', true, out.length);
    return out;
  } catch (err) {
    markSource('NASA-EONET', false, 0, String(err).slice(0, 100));
    return [];
  }
}
