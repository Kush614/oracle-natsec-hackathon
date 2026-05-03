// ORACLE — PHANTOM Vessel Scorer (rule-based, no LLM).
// 5 sub-scores, each 0-20. Total 0-100.

import type { Vessel } from './types';
import { NARCO_CORRIDORS } from '../seed/geo';

export interface PhantomBreakdown {
  darkScore: number;
  identityScore: number;
  routeScore: number;
  zoneScore: number;
  networkScore: number;
  total: number;
  reasons: string[];
}

function pointInBox(lat: number, lon: number, box: [number, number][]): boolean {
  const lats = box.map((p) => p[1]);
  const lons = box.map((p) => p[0]);
  return (
    lat >= Math.min(...lats) && lat <= Math.max(...lats) &&
    lon >= Math.min(...lons) && lon <= Math.max(...lons)
  );
}

export function scoreVessel(vessel: Vessel, sanctionedNeighbors = 0): PhantomBreakdown {
  const reasons: string[] = [];

  // Dark — hours since lastSeen, capped at 24h → 20pts
  const hoursDark = Math.max(
    0,
    (Date.now() - new Date(vessel.lastSeen).getTime()) / 3600000,
  );
  const darkScore = Math.min(20, Math.round((hoursDark / 24) * 20));
  if (darkScore > 8) reasons.push(`AIS dark for ${hoursDark.toFixed(1)}hrs`);

  // Identity — flag + MMSI changes
  const identityScore = Math.min(20, vessel.flagChanges * 5 + vessel.mmsiChanges * 8);
  if (identityScore > 8) reasons.push(`${vessel.flagChanges} flag changes, ${vessel.mmsiChanges} MMSI changes`);

  // Route — proxy: variance in track lat/lon
  const track = vessel.trackHistory;
  let routeScore = 0;
  if (track.length > 4) {
    const latVar = variance(track.map((p) => p.lat));
    const lonVar = variance(track.map((p) => p.lon));
    const v = (latVar + lonVar);
    routeScore = Math.min(20, Math.round(v * 5));
    if (routeScore > 8) reasons.push('Track deviation high — non-direct routing');
  }

  // Zone — time within narco/shadow zone
  let zoneScore = 0;
  const inZone = NARCO_CORRIDORS.some((c) => pointInBox(vessel.lat, vessel.lon, c.coordinates));
  if (inZone) {
    zoneScore = 20;
    reasons.push('Currently within trafficking/shadow corridor');
  } else {
    const recentInZone = track.filter((p) =>
      NARCO_CORRIDORS.some((c) => pointInBox(p.lat, p.lon, c.coordinates)),
    ).length;
    zoneScore = Math.min(16, Math.round((recentInZone / Math.max(track.length, 1)) * 20));
    if (zoneScore > 8) reasons.push(`${recentInZone}/${track.length} track points inside corridor`);
  }

  // Network — sanctioned neighbors + own OFAC. Capped at 20 per spec.
  const networkScore = Math.min(
    20,
    (vessel.ofacSanctioned ? 12 : 0) + sanctionedNeighbors * 5,
  );
  if (vessel.ofacSanctioned) reasons.push('OFAC SDN listed');
  if (sanctionedNeighbors > 0) reasons.push(`Shared port with ${sanctionedNeighbors} sanctioned vessel(s) in 72hrs`);

  // Weighted composite per ORACLE spec (each sub-score 0..20, weights sum to 1, scaled ×5 to 0..100).
  // phantom = 5 × (dark·0.25 + identity·0.20 + route·0.20 + zone·0.20 + network·0.15)
  const total = Math.round(
    5 *
      (darkScore * 0.25 +
        identityScore * 0.2 +
        routeScore * 0.2 +
        zoneScore * 0.2 +
        networkScore * 0.15),
  );

  return { darkScore, identityScore, routeScore, zoneScore, networkScore, total, reasons };
}

function variance(xs: number[]): number {
  if (xs.length === 0) return 0;
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return xs.reduce((acc, x) => acc + (x - mean) ** 2, 0) / xs.length;
}
