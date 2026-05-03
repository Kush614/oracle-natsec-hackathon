// Cyber threat feeds — Feodo Tracker (C2 IPs), URLhaus (malicious URLs).
// All public, but CORS-blocked → routed via /api/oracle/proxy.
import { markSource } from '../store-extras';

export interface ThreatIp {
  ip: string;
  first_seen: string;
  last_online?: string;
  malware?: string;
}

export async function fetchFeodo(): Promise<ThreatIp[]> {
  try {
    const r = await fetch('/api/oracle/proxy?url=' + encodeURIComponent('https://feodotracker.abuse.ch/downloads/ipblocklist.json'));
    if (!r.ok) throw new Error('proxy ' + r.status);
    const arr = (await r.json()) as Array<{ ip_address: string; first_seen?: string; last_online?: string; malware?: string }>;
    const out: ThreatIp[] = arr.map((x) => ({ ip: x.ip_address, first_seen: x.first_seen ?? '', last_online: x.last_online, malware: x.malware }));
    markSource('Feodo', true, out.length);
    return out;
  } catch (err) {
    markSource('Feodo', false, 0, String(err).slice(0, 100));
    return [];
  }
}

export async function fetchURLhaus(): Promise<Array<{ url: string; threat: string; date_added: string }>> {
  try {
    const r = await fetch('/api/oracle/proxy?url=' + encodeURIComponent('https://urlhaus-api.abuse.ch/v1/urls/recent/limit/50/'));
    if (!r.ok) throw new Error('proxy ' + r.status);
    const data = (await r.json()) as { urls?: Array<{ url: string; threat: string; date_added: string }> };
    const arr = data.urls ?? [];
    markSource('URLhaus', true, arr.length);
    return arr;
  } catch (err) {
    markSource('URLhaus', false, 0, String(err).slice(0, 100));
    return [];
  }
}
