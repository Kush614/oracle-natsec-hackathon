// ORACLE — Red Team Engine.
// Three personas (Devil's Advocate / Mirror / Black Swan) run in parallel
// against an IntelReport. Result feeds the delivery-block decision.

import type { IntelReport, RedTeamResult, RedTeamAssumption, BlackSwanScenario } from './types';
import { callClaude } from './claude';

export async function runRedTeam(report: IntelReport): Promise<RedTeamResult> {
  const [da, mirror, bs] = await Promise.all([
    callClaude<{ assumptions?: RedTeamAssumption[] }>(
      `You are a hostile critic of intelligence assessments.
Find EVERY weak or untested assumption.
For each assumption, generate the strongest possible counter-argument.
Rate each assumption fragility 1 (rock solid) to 10 (collapses easily).
Output JSON only: {"assumptions":[{"text":"...","counter":"...","fragility":N}]}`,
      report.fullText,
      { effort: 'xhigh', jsonOnly: true },
    ),
    callClaude<{
      exploitable_beliefs?: string[];
      missed_capabilities?: string[];
      recommended_disinformation?: string[];
    }>(
      `You are the adversary described in this assessment.
Reading this report: what does the US believe about you?
What would you exploit? What have they missed?
What disinformation could you plant to reinforce their blindspot?
Output JSON only: {"exploitable_beliefs":[],"missed_capabilities":[],"recommended_disinformation":[]}`,
      report.fullText,
      { effort: 'high', jsonOnly: true },
    ),
    callClaude<{ scenarios?: BlackSwanScenario[] }>(
      `Generate 3 plausible scenarios this assessment did NOT consider.
Weight each by historical base rate of similar surprises.
Flag which standing assumption each scenario violates.
Output JSON only: {"scenarios":[{"description":"...","probability":0.0-1.0,"violatesAssumption":"..."}]}`,
      report.fullText,
      { effort: 'high', jsonOnly: true },
    ),
  ]);

  const devilsAdvocate = da.parsed?.assumptions ?? [];
  const blackSwans = bs.parsed?.scenarios ?? [];
  const blindSpotScore = devilsAdvocate.filter((a) => a.fragility >= 7).length;

  return {
    devilsAdvocate,
    mirrorAssessment: JSON.stringify(mirror.parsed ?? {}, null, 2),
    blackSwans,
    blindSpotScore,
    blocksDelivery: blindSpotScore > 3,
  };
}
