// ORACLE — Live data orchestrator.
// Owns refresh timers for every connected feed. Activated on overlay open,
// deactivated on close. Single instance per page.

import { fetchUSGS } from './sources/usgs';
import { fetchEONET } from './sources/eonet';
import { fetchOpenSky } from './sources/opensky';
import { fetchGDELT } from './sources/gdelt';
import { fetchPolymarket } from './sources/polymarket';
import { fetchCoinGecko } from './sources/coingecko';
import { fetchFearGreed } from './sources/feargreed';
import { fetchACLED } from './sources/acled';
import { fetchOFAC } from './sources/ofac';
import { fetchFeodo, fetchURLhaus } from './sources/threats';
import { startAisStream, stopAisStream } from './sources/aisstream';
import './store-extras'; // ensure live slices are initialized

interface SourceSpec {
  name: string;
  fn: () => Promise<unknown>;
  intervalMs: number;
}

export class DataOrchestrator {
  private timers: Array<ReturnType<typeof setInterval>> = [];
  private running = false;

  start(): void {
    if (this.running) return;
    this.running = true;

    const sources: SourceSpec[] = [
      { name: 'OpenSky',     fn: fetchOpenSky,     intervalMs: 60 * 1000 },
      { name: 'GDELT',       fn: fetchGDELT,       intervalMs: 5 * 60 * 1000 },
      { name: 'USGS',        fn: fetchUSGS,        intervalMs: 15 * 60 * 1000 },
      { name: 'NASA-EONET',  fn: fetchEONET,       intervalMs: 30 * 60 * 1000 },
      { name: 'Polymarket',  fn: fetchPolymarket,  intervalMs: 5 * 60 * 1000 },
      { name: 'CoinGecko',   fn: fetchCoinGecko,   intervalMs: 5 * 60 * 1000 },
      { name: 'FearGreed',   fn: fetchFearGreed,   intervalMs: 30 * 60 * 1000 },
      { name: 'ACLED',       fn: fetchACLED,       intervalMs: 30 * 60 * 1000 },
      { name: 'OFAC',        fn: fetchOFAC,        intervalMs: 6 * 60 * 60 * 1000 },
      { name: 'Feodo',       fn: fetchFeodo,       intervalMs: 60 * 60 * 1000 },
      { name: 'URLhaus',     fn: fetchURLhaus,     intervalMs: 60 * 60 * 1000 },
    ];

    // Run all once immediately, then schedule.
    for (const s of sources) {
      void s.fn().catch(() => { /* sources handle their own error states */ });
      this.timers.push(setInterval(() => { void s.fn().catch(() => {}); }, s.intervalMs));
    }

    // AIS WebSocket — needs key.
    const aisKey = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_AISSTREAM_API_KEY;
    startAisStream(aisKey);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
    stopAisStream();
  }
}

// Module-level singleton
let instance: DataOrchestrator | null = null;
export function getOrchestrator(): DataOrchestrator {
  if (!instance) instance = new DataOrchestrator();
  return instance;
}
