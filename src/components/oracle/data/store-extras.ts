// Setters for the live-data slices on the ontology store.
// Type-safe — the slices live in core OntologyState (lib/store.ts).

import { setState, subscribe, getState } from '../lib/store';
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
} from './types';

export function setAircraft(arr: Aircraft[]): void {
  const map: Record<string, Aircraft> = {};
  for (const a of arr) map[a.icao24] = a;
  setState(() => ({ aircraft: map }));
}
export function setEarthquakes(arr: Earthquake[]): void {
  const map: Record<string, Earthquake> = {};
  for (const e of arr) map[e.id] = e;
  setState(() => ({ earthquakes: map }));
}
export function setNaturalEvents(arr: NaturalEvent[]): void {
  const map: Record<string, NaturalEvent> = {};
  for (const e of arr) map[e.id] = e;
  setState(() => ({ naturalEvents: map }));
}
export function setNewsEvents(arr: NewsEvent[]): void {
  setState(() => ({ newsEvents: arr }));
}
export function setPredictionMarkets(arr: PredictionMarket[]): void {
  setState(() => ({ predictionMarkets: arr }));
}
export function setCrypto(arr: CryptoTick[]): void {
  setState(() => ({ cryptoTicks: arr }));
}
export function setFearGreed(reading: FearGreedReading | null): void {
  setState(() => ({ fearGreed: reading }));
}
export function setConflictEvents(arr: ConflictEvent[]): void {
  setState(() => ({ conflictEvents: arr }));
}
export function setSanctionedVessels(arr: SanctionedVessel[]): void {
  const map: Record<string, SanctionedVessel> = {};
  for (const v of arr) map[v.id] = v;
  setState(() => ({ sanctionedVessels: map }));
}
export function setOsintResults(arr: OsintResult[]): void {
  setState(() => ({ osintResults: arr }));
}

export function markSource(name: string, ok: boolean, count?: number, error?: string): void {
  setState((s) => ({
    liveSourceStatus: {
      ...s.liveSourceStatus,
      [name]: { ok, lastFetch: new Date().toISOString(), count, error },
    },
  }));
}

export { subscribe, getState };
