// aisstream.io — live AIS vessel positions over WebSocket.
// Free API key from aisstream.io.
//
// Without a key, no-ops cleanly. With a key, streams live positions
// into the ontology store (alongside seed vessels).
import { upsertVessel } from '../../lib/actions';
import { getState } from '../../lib/store';
import type { Vessel, TrackPoint } from '../../lib/types';
import { scoreVessel } from '../../lib/phantom';
import { markSource } from '../store-extras';

const TRACK_LIMIT = 80;
let socket: WebSocket | null = null;
let reconnectTimer: number | null = null;
let abort = false;
let messageCount = 0;

interface AisPositionReport {
  Latitude: number;
  Longitude: number;
  Sog?: number;
  Cog?: number;
  TrueHeading?: number;
}

interface AisMessage {
  MessageType: string;
  MetaData?: { MMSI: number; ShipName: string; time_utc: string };
  Message?: { PositionReport?: AisPositionReport };
}

export function startAisStream(apiKey?: string): void {
  if (!apiKey || apiKey === 'undefined') {
    markSource('AISstream', false, 0, 'AISSTREAM_API_KEY not configured');
    return;
  }
  abort = false;
  open(apiKey);
}

export function stopAisStream(): void {
  abort = true;
  if (reconnectTimer != null) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  if (socket) {
    try { socket.close(); } catch { /* ignore */ }
    socket = null;
  }
}

function open(apiKey: string): void {
  try {
    socket = new WebSocket('wss://stream.aisstream.io/v0/stream');
  } catch (err) {
    markSource('AISstream', false, 0, String(err).slice(0, 100));
    scheduleReconnect(apiKey);
    return;
  }
  socket.onopen = () => {
    socket?.send(JSON.stringify({
      Apikey: apiKey,
      BoundingBoxes: [[[-90, -180], [90, 180]]],
      FilterMessageTypes: ['PositionReport'],
    }));
    markSource('AISstream', true, 0);
  };
  socket.onmessage = (ev) => {
    try {
      const data = JSON.parse(ev.data as string) as AisMessage;
      if (data.MessageType !== 'PositionReport') return;
      const pos = data.Message?.PositionReport;
      const meta = data.MetaData;
      if (!pos || !meta) return;
      messageCount++;
      ingest(pos, meta);
      if (messageCount % 20 === 0) markSource('AISstream', true, messageCount);
    } catch { /* swallow malformed */ }
  };
  socket.onerror = () => { markSource('AISstream', false, messageCount, 'ws error'); };
  socket.onclose = () => { socket = null; if (!abort) scheduleReconnect(apiKey); };
}

function scheduleReconnect(apiKey: string): void {
  if (reconnectTimer != null) return;
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = null;
    if (!abort) open(apiKey);
  }, 5000);
}

function ingest(pos: AisPositionReport, meta: { MMSI: number; ShipName: string; time_utc: string }): void {
  const id = String(meta.MMSI);
  const existing = getState().vessels[id];
  const point: TrackPoint = { lat: pos.Latitude, lon: pos.Longitude, ts: meta.time_utc ?? new Date().toISOString() };
  const trackHistory = existing
    ? [...existing.trackHistory.slice(-(TRACK_LIMIT - 1)), point]
    : [point];

  const baseVessel: Vessel = existing
    ? { ...existing, lat: pos.Latitude, lon: pos.Longitude, speed: pos.Sog ?? existing.speed, heading: pos.Cog ?? existing.heading, trackHistory, lastSeen: point.ts }
    : {
        id, name: meta.ShipName?.trim() || id, flag: 'XX', vesselType: 0,
        lat: pos.Latitude, lon: pos.Longitude,
        speed: pos.Sog ?? 0, heading: pos.Cog ?? 0,
        lastSeen: point.ts,
        phantomScore: 0, darkScore: 0, identityScore: 0, routeScore: 0, zoneScore: 0, networkScore: 0,
        ofacSanctioned: false, flagChanges: 0, mmsiChanges: 0,
        trackHistory, verificationScore: 0.5,
      };

  // Recompute scores
  const breakdown = scoreVessel(baseVessel);
  const updated: Vessel = {
    ...baseVessel,
    darkScore: breakdown.darkScore,
    identityScore: breakdown.identityScore,
    routeScore: breakdown.routeScore,
    zoneScore: breakdown.zoneScore,
    networkScore: breakdown.networkScore,
    phantomScore: breakdown.total,
  };
  upsertVessel(updated);
}
