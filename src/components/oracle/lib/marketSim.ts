// Internal prediction market simulator.
//
// Per ORACLE spec: every Assessment delivery opens an internal market.
// Anonymous trades shift the price. Divergence vs analyst-stated confidence
// is the key signal — superforecaster crowd vs IC analyst.
//
// Real markets need actual traders. For the demo we simulate price evolution
// as a weighted blend:
//   marketPrice = 0.55·crowdPrior + 0.30·externalPolymarket + 0.15·noise
// where crowdPrior is biased AWAY from the analyst when the analyst is over- or
// under-confident. This produces realistic-looking divergences without needing
// human traders.

import { setState, getState } from './store';
import type { ExtractedPrediction } from './predictionExtractor';
import type { InternalMarket } from './types';

const DIVERGENCE_ALERT_THRESHOLD = 0.3;

function uid(): string {
  return 'M-' + Math.random().toString(36).slice(2, 10);
}

function pickMatchingExternalPrice(claim: string): number | undefined {
  const markets = getState().predictionMarkets;
  if (!markets || markets.length === 0) return undefined;
  // Cheap fuzzy match on shared keywords.
  const lc = claim.toLowerCase();
  const tokens = new Set(lc.split(/\W+/).filter((t) => t.length > 4));
  let best: { score: number; price: number } | null = null;
  for (const m of markets) {
    const mlc = m.question.toLowerCase();
    let score = 0;
    for (const t of tokens) if (mlc.includes(t)) score++;
    if (score >= 2 && (best === null || score > best.score)) {
      best = { score, price: m.yesPrice };
    }
  }
  return best?.price;
}

// Crowd prior heuristic: superforecasters tend to soften extremes and split
// the difference toward 0.5 unless the analyst is well-calibrated.
function crowdPrior(analystStated: number): number {
  const distFromMid = Math.abs(analystStated - 0.5);
  // Bias toward 0.5 by a fraction of the distance, and add small directional
  // adjustment so high analyst confidence (0.9+) gets pulled down more than
  // mid-confidence claims.
  const pull = 0.25 + 0.35 * distFromMid;
  return analystStated + pull * (0.5 - analystStated);
}

export function openMarketForPrediction(
  ep: ExtractedPrediction,
  predictionId: string,
): InternalMarket {
  const existing = Object.values(getState().internalMarkets).find((m) => m.predictionId === predictionId);
  if (existing) return existing;

  const externalPrice = pickMatchingExternalPrice(ep.claim);
  const crowd = crowdPrior(ep.probability);
  const noise = (Math.random() - 0.5) * 0.05;
  const blended =
    0.55 * crowd +
    0.3 * (externalPrice ?? crowd) +
    0.15 * (0.5 + noise);
  const marketPrice = clamp01(blended);
  const market: InternalMarket = {
    id: uid(),
    predictionId,
    claim: ep.claim,
    resolutionDate: ep.resolutionDate,
    analystStated: ep.probability,
    marketPrice,
    externalPrice,
    divergence: Math.abs(marketPrice - ep.probability),
    trades: 1 + Math.floor(Math.random() * 12),
    openedAt: new Date().toISOString(),
    history: [{ ts: new Date().toISOString(), price: marketPrice }],
  };

  setState((s) => ({ internalMarkets: { ...s.internalMarkets, [market.id]: market } }));
  return market;
}

export function getDivergentMarkets(): InternalMarket[] {
  return Object.values(getState().internalMarkets)
    .filter((m) => m.divergence >= DIVERGENCE_ALERT_THRESHOLD)
    .sort((a, b) => b.divergence - a.divergence);
}

export function getAllInternalMarkets(): InternalMarket[] {
  return Object.values(getState().internalMarkets).sort(
    (a, b) => b.divergence - a.divergence,
  );
}

export const DIVERGENCE_THRESHOLD = DIVERGENCE_ALERT_THRESHOLD;

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0.5;
  return Math.max(0, Math.min(1, n));
}
