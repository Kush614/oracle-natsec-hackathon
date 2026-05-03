// Convergence detector — sends all open warnings to Claude in a single call,
// asks it to cluster by threat surface and rate similarity 0..1.
//
// Per ORACLE spec: "3 open warnings with pairwise cosine_similarity > 0.85
// in 14-day window → mandatory C-level acknowledgment banner — cannot be
// dismissed without written response."
//
// Real cosine over text embeddings would be cleaner, but Claude grades the
// semantic relationship directly and returns a structured cluster.

import { callClaude } from './claude';
import type { Warning } from './types';

export interface ConvergenceGroup {
  groupId: string;
  threatSurface: string;
  warningIds: string[];
  similarity: number; // mean pairwise similarity 0..1
  rationale: string;
}

export interface ConvergenceResult {
  groups: ConvergenceGroup[];
  hasConvergence: boolean;
  generatedAt: string;
}

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

export function selectRecentOpenWarnings(all: Warning[]): Warning[] {
  const cutoff = Date.now() - FOURTEEN_DAYS_MS;
  return all.filter((w) => {
    if (w.state === 'FORMALLY_REJECTED' && new Date(w.rejectedAt ?? w.issuedAt).getTime() > cutoff) {
      // Spec says rejected warnings still count for convergence — distortion happens at rejection time.
      return true;
    }
    if (w.state === 'ACTED_ON') return false;
    return new Date(w.issuedAt).getTime() > cutoff;
  });
}

export async function detectConvergence(allWarnings: Warning[]): Promise<ConvergenceResult> {
  const candidates = selectRecentOpenWarnings(allWarnings);
  if (candidates.length < 3) {
    return { groups: [], hasConvergence: false, generatedAt: new Date().toISOString() };
  }

  const corpus = candidates
    .map((w, i) => `[${i}] id=${w.id} state=${w.state} by=${w.issuedBy}\n${w.threatDescription}`)
    .join('\n\n---\n\n');

  const result = await callClaude<{ groups?: Array<{ threat_surface?: string; warning_indices?: number[]; similarity?: number; rationale?: string }> }>(
    `You are a CASSANDRA convergence detector for ORACLE.
You receive a numbered list of intelligence warnings. Cluster them by THREAT SURFACE
(same actor, same target, same operational concept). For each cluster of 3 or more
warnings, return:
- threat_surface: a short label (e.g. "Hamas pre-Oct-7 envelope")
- warning_indices: the [N] indices that belong to this group
- similarity: mean pairwise semantic similarity 0..1 (only return clusters with similarity > 0.85)
- rationale: one sentence explaining why this cluster represents a single coherent threat
Return JSON only: {"groups":[{"threat_surface","warning_indices":[N,...],"similarity":0.0-1.0,"rationale":"..."}]}
If no cluster meets the >0.85 threshold with ≥3 members, return {"groups":[]}.`,
    corpus,
    { effort: 'high', jsonOnly: true },
  );

  const groups: ConvergenceGroup[] = (result.parsed?.groups ?? [])
    .filter((g) => Array.isArray(g.warning_indices) && g.warning_indices.length >= 3)
    .map((g, i) => ({
      groupId: `CONV-${Date.now().toString(36)}-${i}`,
      threatSurface: g.threat_surface ?? 'Unknown threat surface',
      warningIds: (g.warning_indices ?? [])
        .filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < candidates.length)
        .map((idx) => candidates[idx]!.id),
      similarity: typeof g.similarity === 'number' ? Math.max(0, Math.min(1, g.similarity)) : 0.85,
      rationale: g.rationale ?? '',
    }))
    .filter((g) => g.warningIds.length >= 3 && g.similarity > 0.85);

  return {
    groups,
    hasConvergence: groups.length > 0,
    generatedAt: new Date().toISOString(),
  };
}
