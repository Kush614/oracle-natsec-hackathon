// ACLED conflict events — via /api/oracle/acled proxy.
// Falls back to a curated set when the key isn't configured.
import type { ConflictEvent } from '../types';
import { setConflictEvents, markSource } from '../store-extras';

export async function fetchACLED(): Promise<ConflictEvent[]> {
  try {
    const r = await fetch('/api/oracle/acled?days=7');
    if (!r.ok) throw new Error('proxy ' + r.status);
    const data = (await r.json()) as {
      source: string;
      data: Array<{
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
      }>;
    };
    const out: ConflictEvent[] = data.data.map((e) => ({
      id: e.event_id_cnty,
      type: e.event_type,
      subType: e.sub_event_type,
      actor1: e.actor1,
      actor2: e.actor2,
      country: e.country,
      location: e.location,
      lat: Number(e.latitude),
      lon: Number(e.longitude),
      fatalities: Number(e.fatalities) || 0,
      date: e.event_date,
      notes: e.notes,
    })).filter((e) => Number.isFinite(e.lat) && Number.isFinite(e.lon));
    setConflictEvents(out);
    markSource('ACLED', true, out.length);
    return out;
  } catch (err) {
    markSource('ACLED', false, 0, String(err).slice(0, 100));
    return [];
  }
}
