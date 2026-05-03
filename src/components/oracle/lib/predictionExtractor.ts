// ORACLE Prediction Extractor.
//
// Per spec: "Extract every probabilistic claim from this assessment.
// Restate each as a testable, binary prediction with a clear resolution date.
// Assign a probability based on the analyst's confidence language:
//   will = 0.9, likely = 0.7, probably = 0.65,
//   possibly = 0.4, unlikely = 0.2, will not = 0.05"
//
// Falls back to a deterministic rule-based extractor when the LLM stub is in use.

import { callClaude } from './claude';
import type { IntelReport, Prediction } from './types';

export interface ExtractedPrediction {
  claim: string;
  probability: number;
  resolutionDate: string;
  resolutionCriteria: string;
  sourceLanguage: string;
}

const CONFIDENCE_LADDER: Array<{ phrase: RegExp; probability: number; label: string }> = [
  { phrase: /\b(will not|won['']t|cannot|never)\b/i, probability: 0.05, label: 'will not' },
  { phrase: /\b(unlikely|improbable)\b/i, probability: 0.2, label: 'unlikely' },
  { phrase: /\b(possibly|might|may|could)\b/i, probability: 0.4, label: 'possibly' },
  { phrase: /\b(probably|in all likelihood)\b/i, probability: 0.65, label: 'probably' },
  { phrase: /\b(likely|expected to|anticipate)\b/i, probability: 0.7, label: 'likely' },
  { phrase: /\b(will|certain|definite|inevitabl)\b/i, probability: 0.9, label: 'will' },
];

export async function extractPredictions(report: IntelReport): Promise<ExtractedPrediction[]> {
  // Try Claude first.
  try {
    const result = await callClaude<{ predictions?: ExtractedPrediction[] }>(
      `You extract probabilistic claims from intelligence assessments.
For each claim:
- claim: testable binary prediction (one sentence)
- probability: based STRICTLY on the analyst's confidence language —
    "will" => 0.9, "likely" / "expected to" => 0.7, "probably" => 0.65,
    "possibly" / "may" / "could" => 0.4, "unlikely" => 0.2, "will not" => 0.05
- resolution_date: ISO date when this could be evaluated (use 90 days from now if unspecified)
- resolution_criteria: how would we know it happened
- source_language: the exact phrase from the source that anchored your probability
Output JSON only: {"predictions":[{"claim","probability","resolution_date","resolution_criteria","source_language"}]}`,
      report.fullText,
      { effort: 'high', jsonOnly: true },
    );
    const out = (result.parsed?.predictions ?? [])
      .filter((p) => typeof p.claim === 'string' && typeof p.probability === 'number')
      .map((p) => ({
        claim: p.claim,
        probability: clamp01(p.probability),
        resolutionDate: p.resolutionDate ?? defaultResolutionDate(),
        resolutionCriteria: p.resolutionCriteria ?? '',
        sourceLanguage: p.sourceLanguage ?? '',
      }));
    if (out.length > 0) return out;
  } catch { /* fall through to heuristic */ }

  // Heuristic fallback — split into sentences, find confidence words, map to probability.
  return heuristicExtract(report.fullText);
}

function heuristicExtract(text: string): ExtractedPrediction[] {
  const sentences = text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .filter((s) => s.length > 30);

  const out: ExtractedPrediction[] = [];
  for (const sent of sentences) {
    let best: { probability: number; label: string } | null = null;
    for (const rung of CONFIDENCE_LADDER) {
      if (rung.phrase.test(sent)) {
        if (!best || rung.probability > best.probability) {
          best = { probability: rung.probability, label: rung.label };
        }
      }
    }
    if (!best) continue;
    out.push({
      claim: sent.trim(),
      probability: best.probability,
      resolutionDate: defaultResolutionDate(),
      resolutionCriteria: 'ACLED + GDELT review on resolution date',
      sourceLanguage: best.label,
    });
    if (out.length >= 6) break;
  }
  return out;
}

function defaultResolutionDate(): string {
  return new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0.5;
  return Math.max(0, Math.min(1, n));
}

// Convenience converter — used when feeding the prediction store.
export function toPrediction(
  ep: ExtractedPrediction,
  analystId: string,
  reportId: string,
): Omit<Prediction, 'id'> {
  return {
    claim: ep.claim,
    analystId,
    probability: ep.probability,
    resolutionDate: ep.resolutionDate,
    reportId,
  };
}
