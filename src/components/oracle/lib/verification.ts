// ORACLE — 4-source intel claim verifier (LLM synthesis layer).
// Source-checks themselves are stubbed (real APIs out of hackathon scope),
// but the synthesis call is real Claude.

import type { IntelClaim, VerificationSource } from './types';
import { callClaude } from './claude';

export interface VerificationResult {
  verificationScore: number;
  sources: VerificationSource[];
  contradictsAssumptions: string[];
  threatLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  deceptionIndicators: string[];
  recommendedAction: string;
}

export async function verifyClaim(claim: IntelClaim): Promise<VerificationResult> {
  // The 4 source checks would normally hit real APIs.
  // For the hackathon they return what was seeded into the claim.
  const sources = claim.sources;

  const result = await callClaude<{
    verification_score?: number;
    sources?: VerificationSource[];
    contradicts_assumptions?: string[];
    threat_level?: string;
    deception_indicators?: string[];
    recommended_action?: string;
  }>(
    `You are an intelligence verification officer.
Synthesize evidence from 4 independent sources (AIS, GDELT, SATELLITE, ACLED/SIGINT).
Determine if evidence supports, contradicts, or is neutral on the claim.
Flag adversary deception indicators.
Output JSON only: {
  "verification_score": 0..1,
  "sources": [{"type","confirmed","confidence","evidence"}],
  "contradicts_assumptions": ["A-001",...],
  "threat_level": "LOW"|"MEDIUM"|"HIGH"|"CRITICAL",
  "deception_indicators": [],
  "recommended_action": "..."
}`,
    `CLAIM: ${claim.description}
LOCATION: ${claim.lat}, ${claim.lon}
SOURCES: ${JSON.stringify(sources, null, 2)}`,
    { effort: 'high', jsonOnly: true },
  );

  const p = result.parsed ?? {};
  return {
    verificationScore: typeof p.verification_score === 'number' ? p.verification_score : claim.verificationScore,
    sources: p.sources ?? sources,
    contradictsAssumptions: p.contradicts_assumptions ?? claim.contradicts ?? [],
    threatLevel: (p.threat_level as 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL') ?? 'MEDIUM',
    deceptionIndicators: p.deception_indicators ?? claim.deceptionIndicators ?? [],
    recommendedAction: p.recommended_action ?? claim.recommendedAction ?? '',
  };
}
