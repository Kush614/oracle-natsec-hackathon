// ORACLE — Action Types (simulated Palantir Action Types).
// Every mutation goes through one of these. Audit log is append-only.

import { setState, getState } from './store';
import type {
  Vessel,
  Warning,
  Assumption,
  Prediction,
  IntelClaim,
  IntelReport,
  OntologyLink,
  AuditEntry,
} from './types';

function now(): string {
  return new Date().toISOString();
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function audit(entry: Omit<AuditEntry, 'id' | 'timestamp'>): void {
  setState((s) => ({
    auditLog: [
      ...s.auditLog,
      { id: uid('audit'), timestamp: now(), ...entry },
    ],
  }));
}

// ---- Vessel actions ---------------------------------------------

export function upsertVessel(vessel: Vessel): void {
  setState((s) => ({ vessels: { ...s.vessels, [vessel.id]: vessel } }));
  audit({ action: 'VESSEL_UPSERT', objectId: vessel.id, objectType: 'Vessel', actor: 'SYSTEM' });
}

// ---- Warning actions --------------------------------------------

export function createWarning(input: Omit<Warning, 'id'>): string {
  const id = uid('W');
  const warning: Warning = { id, ...input };
  setState((s) => ({ warnings: { ...s.warnings, [id]: warning } }));
  audit({ action: 'WARNING_ISSUED', objectId: id, objectType: 'Warning', actor: input.issuedBy });
  return id;
}

export function receiveWarning(id: string, recipient: string): void {
  const w = getState().warnings[id];
  if (!w) throw new Error(`Warning ${id} not found`);
  if (w.state !== 'ISSUED') return;
  setState((s) => ({
    warnings: {
      ...s.warnings,
      [id]: { ...s.warnings[id]!, state: 'RECEIVED', receivedAt: now() },
    },
  }));
  audit({ action: 'WARNING_RECEIVED', objectId: id, objectType: 'Warning', actor: recipient });
}

export function reviewWarning(id: string, reviewer: string): void {
  const w = getState().warnings[id];
  if (!w) throw new Error(`Warning ${id} not found`);
  setState((s) => ({
    warnings: {
      ...s.warnings,
      [id]: { ...s.warnings[id]!, state: 'REVIEWED', reviewedAt: now() },
    },
  }));
  audit({ action: 'WARNING_REVIEWED', objectId: id, objectType: 'Warning', actor: reviewer });
}

export function actOnWarning(id: string, actor: string, actionTaken: string): void {
  const w = getState().warnings[id];
  if (!w) throw new Error(`Warning ${id} not found`);
  setState((s) => ({
    warnings: {
      ...s.warnings,
      [id]: { ...s.warnings[id]!, state: 'ACTED_ON', actedOnAt: now() },
    },
  }));
  audit({
    action: 'WARNING_ACTED_ON',
    objectId: id,
    objectType: 'Warning',
    actor,
    details: { actionTaken },
  });
}

// IMMUTABLE write-once. Cannot be edited or undone.
export function formallyRejectWarning(id: string, rationale: string, rejectedBy: string): void {
  const w = getState().warnings[id];
  if (!w) throw new Error(`Warning ${id} not found`);
  if (w.state === 'FORMALLY_REJECTED') {
    throw new Error('Warning already rejected. Audit trail is immutable.');
  }
  if (!rationale || rationale.trim().length < 50) {
    throw new Error('Formal rejection requires substantive written rationale (min 50 chars).');
  }
  setState((s) => ({
    warnings: {
      ...s.warnings,
      [id]: {
        ...s.warnings[id]!,
        state: 'FORMALLY_REJECTED',
        rejectionRationale: rationale,
        rejectedAt: now(),
        rejectedBy,
      },
    },
  }));
  audit({
    action: 'WARNING_FORMALLY_REJECTED',
    objectId: id,
    objectType: 'Warning',
    actor: rejectedBy,
    details: { rationale },
  });
}

// Per spec: 48-hour timer per warning state transition.
const ESCALATION_WINDOW_MS = 48 * 60 * 60 * 1000;

export function escalateWarning(id: string, nextAnalyst: string): void {
  const w = getState().warnings[id];
  if (!w) throw new Error(`Warning ${id} not found`);
  setState((s) => ({
    warnings: {
      ...s.warnings,
      [id]: {
        ...s.warnings[id]!,
        escalationDeadline: new Date(Date.now() + ESCALATION_WINDOW_MS).toISOString(),
      },
    },
  }));
  audit({
    action: 'WARNING_ESCALATED',
    objectId: id,
    objectType: 'Warning',
    actor: 'AUTO_ESCALATION',
    details: { nextAnalyst },
  });
}

// ---- Assumption actions -----------------------------------------

export function upsertAssumption(a: Assumption): void {
  setState((s) => ({ assumptions: { ...s.assumptions, [a.id]: a } }));
}

// Bayesian belief update with strength-graded likelihood + staleness decay.
//
// Per ORACLE spec: a contradiction's likelihood depends on how strongly it
// contradicts. Likelihoods:
//   contradicting: P(E|H) = 0.2 + (1 - strength) × 0.3   (strong contra → 0.2; weak → 0.5)
//   supporting:    P(E|H) = 0.5 + strength × 0.3         (weak support → 0.5; strong → 0.8)
//
// strength ∈ [0,1]; default 0.5 when un-graded.
export function updateAssumptionConfidence(
  assumptionId: string,
  evidenceType: 'supporting' | 'contradicting',
  source: string,
  text: string,
  strength = 0.5,
  explanation?: string,
): void {
  const a = getState().assumptions[assumptionId];
  if (!a) return;

  const s01 = Math.max(0, Math.min(1, strength));
  const likelihood =
    evidenceType === 'contradicting' ? 0.2 + (1 - s01) * 0.3 : 0.5 + s01 * 0.3;

  const prior = a.currentConfidence;
  // Standard Bayesian update with complementary likelihood for the not-H branch.
  const notLikelihood = 1 - likelihood;
  const posterior =
    (prior * likelihood) / (prior * likelihood + (1 - prior) * notLikelihood);

  const daysSince = Math.max(
    0,
    Math.floor(
      (Date.now() - new Date(a.lastValidatedAt).getTime()) / (1000 * 60 * 60 * 24),
    ),
  );

  const newContradictionCount =
    evidenceType === 'contradicting' ? a.contradictionCount + 1 : a.contradictionCount;
  const newSupportingCount =
    evidenceType === 'supporting' ? a.supportingCount + 1 : a.supportingCount;

  const stalenessScore = daysSince * Math.log(newContradictionCount + 1);
  const decayFactor = Math.exp(-0.03 * daysSince);
  const finalScore = Math.max(0, Math.min(1, posterior * decayFactor));

  const status: 'GREEN' | 'AMBER' | 'RED' =
    finalScore > 0.6 ? 'GREEN' : finalScore > 0.4 ? 'AMBER' : 'RED';

  setState((store) => ({
    assumptions: {
      ...store.assumptions,
      [assumptionId]: {
        ...store.assumptions[assumptionId]!,
        currentConfidence: finalScore,
        stalenessScore,
        contradictionCount: newContradictionCount,
        supportingCount: newSupportingCount,
        status,
        blocksDecisions: finalScore < 0.2,
        contradictions:
          evidenceType === 'contradicting'
            ? [
                ...store.assumptions[assumptionId]!.contradictions,
                { source, text, date: now(), strength: s01, explanation },
              ]
            : store.assumptions[assumptionId]!.contradictions,
      },
    },
  }));

  audit({
    action: 'ASSUMPTION_UPDATED',
    objectId: assumptionId,
    objectType: 'Assumption',
    actor: source,
    details: { evidenceType, text, strength: s01, newScore: finalScore, status },
  });
}

export function revalidateAssumption(assumptionId: string, validator: string, evidence: string): void {
  const a = getState().assumptions[assumptionId];
  if (!a) return;
  setState((s) => ({
    assumptions: {
      ...s.assumptions,
      [assumptionId]: {
        ...s.assumptions[assumptionId]!,
        lastValidatedAt: now(),
        stalenessScore: 0,
        currentConfidence: Math.min(1, a.currentConfidence + 0.2),
      },
    },
  }));
  audit({
    action: 'ASSUMPTION_REVALIDATED',
    objectId: assumptionId,
    objectType: 'Assumption',
    actor: validator,
    details: { evidence },
  });
}

// ---- Prediction actions -----------------------------------------

export function submitPrediction(p: Omit<Prediction, 'id'>): string {
  const id = uid('P');
  const prediction: Prediction = { id, ...p };
  setState((s) => ({ predictions: { ...s.predictions, [id]: prediction } }));
  audit({
    action: 'PREDICTION_SUBMITTED',
    objectId: id,
    objectType: 'Prediction',
    actor: p.analystId,
  });
  return id;
}

export function resolvePrediction(id: string, outcome: boolean): void {
  const p = getState().predictions[id];
  if (!p) return;
  // Brier contribution = (probability − outcome)^2
  const brier = (p.probability - (outcome ? 1 : 0)) ** 2;
  setState((s) => ({
    predictions: {
      ...s.predictions,
      [id]: { ...s.predictions[id]!, resolutionOutcome: outcome, brierContribution: brier },
    },
  }));
  // Update analyst's rolling Brier (simple incremental average)
  const analyst = getState().analysts[p.analystId];
  if (analyst) {
    const resolved = analyst.resolvedPredictions + 1;
    const newBrier =
      (analyst.brierScore * analyst.resolvedPredictions + brier) / resolved;
    setState((s) => ({
      analysts: {
        ...s.analysts,
        [p.analystId]: {
          ...s.analysts[p.analystId]!,
          brierScore: newBrier,
          resolvedPredictions: resolved,
          calibrationScore: 1 - newBrier,
        },
      },
    }));
  }
  audit({
    action: 'PREDICTION_RESOLVED',
    objectId: id,
    objectType: 'Prediction',
    actor: 'SYSTEM',
    details: { outcome, brier },
  });
}

// ---- Claim actions ----------------------------------------------

export function createClaim(c: Omit<IntelClaim, 'id'>): string {
  const id = uid('C');
  const claim: IntelClaim = { id, ...c };
  setState((s) => ({ claims: { ...s.claims, [id]: claim } }));
  audit({ action: 'CLAIM_CREATED', objectId: id, objectType: 'IntelClaim', actor: 'SYSTEM' });
  return id;
}

export function updateClaim(id: string, patch: Partial<IntelClaim>): void {
  const c = getState().claims[id];
  if (!c) return;
  setState((s) => ({ claims: { ...s.claims, [id]: { ...s.claims[id]!, ...patch } } }));
}

// ---- Report actions ---------------------------------------------

export function upsertReport(r: IntelReport): void {
  setState((s) => ({ reports: { ...s.reports, [r.id]: r } }));
}

export function blockReportDelivery(id: string, reason: string): void {
  const r = getState().reports[id];
  if (!r) return;
  setState((s) => ({
    reports: {
      ...s.reports,
      [id]: { ...s.reports[id]!, deliveryBlocked: true, deliveryBlockReason: reason },
    },
  }));
  audit({
    action: 'REPORT_BLOCKED',
    objectId: id,
    objectType: 'IntelReport',
    actor: 'RED_TEAM',
    details: { reason },
  });
}

// ---- Link actions -----------------------------------------------

export function addLink(link: Omit<OntologyLink, 'id' | 'createdAt'>): void {
  const newLink: OntologyLink = { id: uid('L'), createdAt: now(), ...link };
  setState((s) => ({ links: [...s.links, newLink] }));
}

// ---- UI actions -------------------------------------------------

export function selectObject(type: import('./types').ObjectType | null, id: string | null): void {
  setState(() => ({ selectedType: type, selectedId: id }));
}

export function setActiveTab(tab: import('./store').OntologyState['activeTab']): void {
  setState(() => ({ activeTab: tab }));
}

export function toggleLayer(layer: string): void {
  setState((s) => ({
    activeLayers: s.activeLayers.includes(layer)
      ? s.activeLayers.filter((l) => l !== layer)
      : [...s.activeLayers, layer],
  }));
}

export function flyTo(lat: number, lon: number, zoom?: number): void {
  setState(() => ({ cameraTarget: { lat, lon, zoom } }));
}

export function setHighlighted(id: string | null): void {
  setState(() => ({ highlighted: id }));
}

export function setGlobeMode(mode: '2D' | '3D'): void {
  setState(() => ({ globeMode: mode }));
}
