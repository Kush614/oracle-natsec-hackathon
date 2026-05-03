// ORACLE — TELEPHONE distortion auditor.
// Compares a derived brief against its source intelligence.

import type { DistortionResult, IntelReport } from './types';
import { callClaude } from './claude';

export async function auditDistortion(
  source: IntelReport,
  brief: IntelReport,
): Promise<DistortionResult> {
  const result = await callClaude<{
    distortion_score?: number;
    confidence_upgrades?: Array<{ source_text: string; brief_text: string; upgrade_level: string }>;
    removed_caveats?: Array<{ original: string; where_removed: string }>;
    amplified_language?: Array<{ original: string; amplified: string }>;
    invented_assertions?: Array<{ assertion: string; no_source_found: string }>;
    stripped_uncertainty?: Array<{ original_range: string; final_claim: string }>;
    verdict?: string;
    blocks_delivery?: boolean;
  }>(
    `You are an intelligence integrity auditor.
Compare a raw intelligence assessment against a briefing derived from it.
Identify every place where:
- Confidence was upgraded without new evidence (possible→likely→will)
- Caveats were removed (qualifiers present in source, gone in brief)
- Threat language was amplified
- New assertions appeared with no source support
- Uncertainty intervals were stripped
Score distortion 0-100 (100 = completely fabricated).
Output JSON only: {
  "distortion_score": N,
  "confidence_upgrades": [{"source_text","brief_text","upgrade_level":"minor|moderate|severe"}],
  "removed_caveats": [{"original","where_removed"}],
  "amplified_language": [{"original","amplified"}],
  "invented_assertions": [{"assertion","no_source_found"}],
  "stripped_uncertainty": [{"original_range","final_claim"}],
  "verdict": "...",
  "blocks_delivery": true|false
}`,
    `=== SOURCE REPORT ===\n${source.fullText}\n\n=== DERIVED BRIEF ===\n${brief.fullText}`,
    { effort: 'xhigh', jsonOnly: true },
  );

  const p = result.parsed ?? {};
  return {
    distortionScore: typeof p.distortion_score === 'number' ? p.distortion_score : 0,
    confidenceUpgrades: (p.confidence_upgrades ?? []).map((c) => ({
      sourceText: c.source_text,
      briefText: c.brief_text,
      upgradeLevel: (c.upgrade_level === 'severe' || c.upgrade_level === 'moderate' ? c.upgrade_level : 'minor') as 'minor' | 'moderate' | 'severe',
    })),
    removedCaveats: (p.removed_caveats ?? []).map((c) => ({
      original: c.original,
      whereRemoved: c.where_removed,
    })),
    amplifiedLanguage: p.amplified_language ?? [],
    inventedAssertions: (p.invented_assertions ?? []).map((c) => ({
      assertion: c.assertion,
      noSourceFound: c.no_source_found,
    })),
    strippedUncertainty: (p.stripped_uncertainty ?? []).map((c) => ({
      originalRange: c.original_range,
      finalClaim: c.final_claim,
    })),
    verdict: p.verdict ?? '',
    blocksDelivery: p.blocks_delivery === true,
  };
}
