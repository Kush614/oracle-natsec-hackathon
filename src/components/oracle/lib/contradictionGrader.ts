// Claude grades how strongly a piece of evidence contradicts (or supports) an assumption.
// Used by GDELT live feed → updateAssumptionConfidence(strength).
//
// Per ORACLE spec, this is the DEAD STAR contradiction classifier:
//   verdict ∈ {SUPPORT, CONTRADICT, NEUTRAL}
//   strength ∈ [0,1]
//   explanation: one short sentence

import { callClaude } from './claude';

export interface ContradictionVerdict {
  verdict: 'SUPPORT' | 'CONTRADICT' | 'NEUTRAL';
  strength: number;
  explanation: string;
}

export async function gradeContradiction(
  assumptionText: string,
  evidenceText: string,
): Promise<ContradictionVerdict> {
  const result = await callClaude<{
    verdict?: string;
    contradiction_strength?: number;
    explanation?: string;
  }>(
    `You are a DEAD STAR contradiction classifier for ORACLE.
Given a standing intelligence assumption and a single piece of evidence
(news, conflict event, OSINT excerpt), classify the relationship:
- SUPPORT: evidence reinforces the assumption.
- CONTRADICT: evidence undermines or refutes the assumption.
- NEUTRAL: evidence is unrelated or non-dispositive.
For SUPPORT or CONTRADICT, also rate strength 0..1 (1 = decisive).
Output JSON only: {"verdict":"SUPPORT|CONTRADICT|NEUTRAL","contradiction_strength":0.0-1.0,"explanation":"..."}`,
    `ASSUMPTION: ${assumptionText}\n\nEVIDENCE: ${evidenceText}`,
    { effort: 'medium', jsonOnly: true },
  );

  const v = (result.parsed?.verdict ?? 'NEUTRAL').toUpperCase();
  const verdict: ContradictionVerdict['verdict'] =
    v === 'SUPPORT' ? 'SUPPORT' : v === 'CONTRADICT' ? 'CONTRADICT' : 'NEUTRAL';
  const strength = clamp01(result.parsed?.contradiction_strength ?? 0.5);
  return {
    verdict,
    strength,
    explanation: result.parsed?.explanation ?? '',
  };
}

function clamp01(n: unknown): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return 0.5;
  return Math.max(0, Math.min(1, n));
}
