// USGS earthquakes — significant events, last 7 days. CORS-friendly.
import type { Earthquake } from '../types';
import { setEarthquakes, markSource } from '../store-extras';

const URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_week.geojson';

export async function fetchUSGS(): Promise<Earthquake[]> {
  try {
    const r = await fetch(URL);
    if (!r.ok) throw new Error('upstream ' + r.status);
    const data = (await r.json()) as {
      features: Array<{
        id: string;
        properties: { mag: number; place: string; time: number; url: string };
        geometry: { coordinates: [number, number, number] };
      }>;
    };
    const out: Earthquake[] = data.features.map((f) => ({
      id: f.id,
      mag: f.properties.mag,
      place: f.properties.place,
      lat: f.geometry.coordinates[1],
      lon: f.geometry.coordinates[0],
      depth: f.geometry.coordinates[2],
      time: new Date(f.properties.time).toISOString(),
      url: f.properties.url,
    }));
    setEarthquakes(out);
    markSource('USGS', true, out.length);
    return out;
  } catch (err) {
    markSource('USGS', false, 0, String(err).slice(0, 100));
    return [];
  }
}
