// OFAC SDN sanctioned vessels — via /api/oracle/ofac proxy.
// Updates vessel network scores when matches found in our tracked fleet.
import type { SanctionedVessel } from '../types';
import { setSanctionedVessels, markSource } from '../store-extras';
import { getState } from '../../lib/store';
import { upsertVessel } from '../../lib/actions';
import { scoreVessel } from '../../lib/phantom';

export async function fetchOFAC(): Promise<SanctionedVessel[]> {
  try {
    const r = await fetch('/api/oracle/ofac');
    if (!r.ok) throw new Error('proxy ' + r.status);
    const data = (await r.json()) as {
      source: string;
      vessels: Array<{ id?: string; ids?: string[]; name?: string; flag?: string; programs?: string[]; type?: string }>;
    };
    const out: SanctionedVessel[] = [];
    for (const e of data.vessels) {
      const ids = e.ids ?? (e.id ? [e.id] : []);
      for (const id of ids) {
        if (!id) continue;
        out.push({ id, name: e.name ?? id, flag: e.flag, programs: e.programs ?? [] });
      }
    }
    setSanctionedVessels(out);

    // Update existing tracked vessels: when MMSI matches the SDN list, mark as sanctioned
    // and let scoreVessel() recompute the weighted composite per spec.
    const sanctionedIds = new Set(out.map((v) => v.id));
    const vessels = getState().vessels;
    for (const v of Object.values(vessels)) {
      if (sanctionedIds.has(v.id) && !v.ofacSanctioned) {
        const flagged = { ...v, ofacSanctioned: true };
        const breakdown = scoreVessel(flagged);
        upsertVessel({
          ...flagged,
          darkScore: breakdown.darkScore,
          identityScore: breakdown.identityScore,
          routeScore: breakdown.routeScore,
          zoneScore: breakdown.zoneScore,
          networkScore: breakdown.networkScore,
          phantomScore: breakdown.total,
        });
      }
    }
    markSource('OFAC', true, out.length);
    return out;
  } catch (err) {
    markSource('OFAC', false, 0, String(err).slice(0, 100));
    return [];
  }
}
