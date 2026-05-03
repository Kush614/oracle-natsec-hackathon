// ORACLE — In-memory ontology store with subscribe pattern.
// Simulates Palantir Foundry Ontology + Action Types in TypeScript.
// No external state library — keeps the WorldMonitor dep tree clean.

import type {
  Vessel,
  Warning,
  Assumption,
  Prediction,
  Analyst,
  IntelReport,
  IntelClaim,
  OntologyLink,
  AuditEntry,
  ObjectType,
  InternalMarket,
} from './types';
import type {
  Aircraft,
  Earthquake,
  NaturalEvent,
  NewsEvent,
  PredictionMarket,
  CryptoTick,
  FearGreedReading,
  ConflictEvent,
  SanctionedVessel,
  OsintResult,
} from '../data/types';

export interface LiveSourceStatus {
  ok: boolean;
  lastFetch?: string;
  count?: number;
  error?: string;
}

export interface OntologyState {
  vessels: Record<string, Vessel>;
  warnings: Record<string, Warning>;
  assumptions: Record<string, Assumption>;
  predictions: Record<string, Prediction>;
  analysts: Record<string, Analyst>;
  reports: Record<string, IntelReport>;
  claims: Record<string, IntelClaim>;
  links: OntologyLink[];
  auditLog: AuditEntry[];
  // Live data slices
  aircraft: Record<string, Aircraft>;
  earthquakes: Record<string, Earthquake>;
  naturalEvents: Record<string, NaturalEvent>;
  newsEvents: NewsEvent[];
  predictionMarkets: PredictionMarket[];
  cryptoTicks: CryptoTick[];
  fearGreed: FearGreedReading | null;
  conflictEvents: ConflictEvent[];
  sanctionedVessels: Record<string, SanctionedVessel>;
  osintResults: OsintResult[];
  liveSourceStatus: Record<string, LiveSourceStatus>;
  internalMarkets: Record<string, InternalMarket>;
  // UI state
  selectedId: string | null;
  selectedType: ObjectType | null;
  activeTab: 'PHANTOM' | 'CASSANDRA' | 'DEAD_STAR' | 'ORACLE' | 'TELEPHONE' | 'VISION';
  activeLayers: string[];
  highlighted: string | null;
  cameraTarget: { lat: number; lon: number; zoom?: number } | null;
  globeMode: '2D' | '3D';
}

type Listener = (state: OntologyState) => void;

const initialState: OntologyState = {
  vessels: {},
  warnings: {},
  assumptions: {},
  predictions: {},
  analysts: {},
  reports: {},
  claims: {},
  links: [],
  auditLog: [],
  aircraft: {},
  earthquakes: {},
  naturalEvents: {},
  newsEvents: [],
  predictionMarkets: [],
  cryptoTicks: [],
  fearGreed: null,
  conflictEvents: [],
  sanctionedVessels: {},
  osintResults: [],
  liveSourceStatus: {},
  internalMarkets: {},
  selectedId: null,
  selectedType: null,
  activeTab: 'PHANTOM',
  activeLayers: ['vessels', 'flights', 'warnings', 'claims', 'corridors', 'cables', 'conflicts', 'earthquakes', 'natural', 'news'],
  highlighted: null,
  cameraTarget: null,
  globeMode: '2D',
};

let state: OntologyState = initialState;
const listeners = new Set<Listener>();

export function getState(): OntologyState {
  return state;
}

export function setState(updater: (s: OntologyState) => Partial<OntologyState> | OntologyState): void {
  const patch = updater(state);
  state = { ...state, ...patch };
  for (const fn of listeners) fn(state);
}

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function resetStore(): void {
  state = initialState;
  for (const fn of listeners) fn(state);
}

// ---- selectors ---------------------------------------------------

export function getVesselsByPhantom(): Vessel[] {
  return Object.values(state.vessels).sort((a, b) => b.phantomScore - a.phantomScore);
}

export function getOpenWarnings(): Warning[] {
  return Object.values(state.warnings)
    .filter((w) => w.state !== 'FORMALLY_REJECTED' && w.state !== 'ACTED_ON')
    .sort((a, b) => new Date(a.escalationDeadline).getTime() - new Date(b.escalationDeadline).getTime());
}

export function getAllWarnings(): Warning[] {
  return Object.values(state.warnings).sort(
    (a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime(),
  );
}

export function getAssumptionsByStatus(status: 'GREEN' | 'AMBER' | 'RED'): Assumption[] {
  return Object.values(state.assumptions).filter((a) => a.status === status);
}

export function getAllAssumptions(): Assumption[] {
  return Object.values(state.assumptions);
}

export function getAnalystLeaderboard(): Analyst[] {
  return Object.values(state.analysts).sort((a, b) => a.brierScore - b.brierScore);
}

export function getReports(): IntelReport[] {
  return Object.values(state.reports).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function getClaim(id: string): IntelClaim | undefined {
  return state.claims[id];
}
