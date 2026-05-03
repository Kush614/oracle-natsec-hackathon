// ORACLE — Analyst bias fingerprinter.
// Profiles a corpus of an analyst's reports across 5 cognitive bias dimensions.

import type { BiasProfile, IntelReport } from './types';
import { callClaude } from './claude';

export async function fingerprintAnalyst(
  analystName: string,
  reports: IntelReport[],
): Promise<BiasProfile> {
  const corpus =
    reports.length === 0
      ? '(no reports available — return moderate-bias defaults)'
      : reports.map((r) => `# ${r.title}\n${r.fullText}`).join('\n\n---\n\n');

  const result = await callClaude<{
    confirmation_ratio?: number;
    anchoring_score?: number;
    availability_bias?: number;
    mirror_imaging?: number;
    calibration?: number;
    top_biases?: string[];
    recommendations?: string[];
  }>(
    `You are a cognitive bias analyst specializing in intelligence community work.
Analyze this corpus of reports by analyst "${analystName}".
Measure these bias dimensions (each 0..1, where 1 = severe bias except calibration where 1 = well-calibrated):
- confirmation_ratio: % of cited evidence that supports the conclusion
- anchoring_score: how similar is the final report to the likely first draft
- availability_bias: over-reliance on recent events vs historical base rates
- mirror_imaging: assuming the adversary thinks like the analyst's home culture
- calibration: when the analyst says "likely" does it happen 70%+ of the time
Output JSON only.`,
    corpus,
    { effort: 'xhigh', jsonOnly: true },
  );

  const p = result.parsed ?? {};
  return {
    confirmationRatio: p.confirmation_ratio ?? 0.5,
    anchoringScore: p.anchoring_score ?? 0.5,
    availabilityBias: p.availability_bias ?? 0.5,
    mirrorImaging: p.mirror_imaging ?? 0.5,
    calibration: p.calibration ?? 0.5,
    topBiases: p.top_biases ?? [],
    recommendations: p.recommendations ?? [],
  };
}
