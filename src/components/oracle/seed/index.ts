// Seeds the in-memory ontology store with all historical cases.
// Idempotent — safe to call on every overlay open.

import { setState, getState } from '../lib/store';
import { SEED_WARNINGS } from './warnings';
import { SEED_ASSUMPTIONS } from './assumptions';
import { SEED_VESSELS } from './vessels';
import { SEED_ANALYSTS } from './analysts';
import { SEED_REPORTS } from './reports';
import { SEED_CLAIMS } from './claims';
import { openMarketForPrediction } from '../lib/marketSim';

// A handful of pre-seeded markets so the ORACLE tab has something to show
// before any prediction extraction has run. Tied to historical analyst claims.
const SEED_MARKETS: Array<{ claim: string; analystStated: number; resolutionDate: string }> = [
  { claim: 'Hamas will not attempt a large-scale ground operation against Israel before end of 2023.', analystStated: 0.85, resolutionDate: '2023-12-31' },
  { claim: 'Iraq retains active reconstituted nuclear-weapons program as of January 2003.', analystStated: 0.90, resolutionDate: '2004-12-31' },
  { claim: 'Afghan National Security Forces will hold Kabul through end of 2021.', analystStated: 0.78, resolutionDate: '2021-12-31' },
  { claim: 'Russia will not launch full-scale invasion of Ukraine within 6 months.', analystStated: 0.70, resolutionDate: '2022-08-31' },
  { claim: 'Caribbean narco-trafficking corridor remains effectively interdicted by USCG through 2025.', analystStated: 0.72, resolutionDate: '2025-12-31' },
];

export function loadSeedData(): void {
  if (Object.keys(getState().vessels).length > 0) return; // already seeded

  const vessels = Object.fromEntries(SEED_VESSELS.map((v) => [v.id, v]));
  const warnings = Object.fromEntries(SEED_WARNINGS.map((w) => [w.id, w]));
  const assumptions = Object.fromEntries(SEED_ASSUMPTIONS.map((a) => [a.id, a]));
  const analysts = Object.fromEntries(SEED_ANALYSTS.map((a) => [a.id, a]));
  const reports = Object.fromEntries(SEED_REPORTS.map((r) => [r.id, r]));
  const claims = Object.fromEntries(SEED_CLAIMS.map((c) => [c.id, c]));

  setState(() => ({
    vessels,
    warnings,
    assumptions,
    analysts,
    reports,
    claims,
  }));

  // Seed a handful of internal markets so ORACLE tab is populated immediately.
  for (const m of SEED_MARKETS) {
    openMarketForPrediction(
      {
        claim: m.claim,
        probability: m.analystStated,
        resolutionDate: m.resolutionDate,
        resolutionCriteria: 'Historical resolution',
        sourceLanguage: m.analystStated > 0.85 ? 'will' : m.analystStated > 0.65 ? 'likely' : 'probably',
      },
      `seed-${m.claim.slice(0, 16)}`,
    );
  }
}

export { SEED_WARNINGS, SEED_ASSUMPTIONS, SEED_VESSELS, SEED_ANALYSTS, SEED_REPORTS, SEED_CLAIMS };
