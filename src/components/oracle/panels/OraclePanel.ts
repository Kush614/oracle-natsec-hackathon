// ORACLE — Analyst leaderboard ranked by Brier score (lower = better calibrated).

import { el } from '../lib/dom';
import { getAnalystLeaderboard, getReports, getState } from '../lib/store';
import { fingerprintAnalyst } from '../lib/bias';
import type { Analyst, BiasProfile } from '../lib/types';
import '../data/store-extras';
import { getAllInternalMarkets, DIVERGENCE_THRESHOLD } from '../lib/marketSim';

function brierClass(b: number): string {
  if (b < 0.18) return 'ok';
  if (b < 0.25) return 'warn';
  return 'crit';
}

function radar(profile: BiasProfile): HTMLElement {
  // Hand-rolled SVG radar
  const dims = [
    { key: 'confirmation', label: 'Confirm', val: profile.confirmationRatio },
    { key: 'anchoring', label: 'Anchor', val: profile.anchoringScore },
    { key: 'availability', label: 'Recent', val: profile.availabilityBias },
    { key: 'mirror', label: 'Mirror', val: profile.mirrorImaging },
    { key: 'calibration', label: 'Calib', val: 1 - profile.calibration }, // invert so high = bad
  ];
  const cx = 90, cy = 90, R = 70;
  const ptStr = dims.map((d, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / dims.length;
    const r = R * Math.min(1, Math.max(0, d.val));
    return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
  }).join(' ');
  const ringStr = (rr: number) => dims.map((_, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / dims.length;
    return `${cx + rr * Math.cos(angle)},${cy + rr * Math.sin(angle)}`;
  }).join(' ');

  const labelEls = dims.map((d, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / dims.length;
    const lx = cx + (R + 12) * Math.cos(angle);
    const ly = cy + (R + 12) * Math.sin(angle);
    return `<text x="${lx}" y="${ly}" text-anchor="middle" dy="3" fill="#7a9baf" font-size="9" letter-spacing="0.06em">${d.label}</text>`;
  }).join('');

  const svg = `
    <svg viewBox="0 0 180 180" width="180" height="180" xmlns="http://www.w3.org/2000/svg">
      <polygon points="${ringStr(R)}" fill="rgba(0,0,0,0.4)" stroke="rgba(0,255,136,0.15)" stroke-width="1"/>
      <polygon points="${ringStr(R * 0.66)}" fill="none" stroke="rgba(0,255,136,0.1)" stroke-width="1"/>
      <polygon points="${ringStr(R * 0.33)}" fill="none" stroke="rgba(0,255,136,0.08)" stroke-width="1"/>
      <polygon points="${ptStr}" fill="rgba(255,68,85,0.25)" stroke="#ff4455" stroke-width="1.5"/>
      ${labelEls}
    </svg>`;
  return el('div', { innerHTML: svg, style: 'flex-shrink:0' });
}

function analystRow(a: Analyst, idx: number): HTMLElement {
  const rankCls = idx === 0 ? 'gold' : idx === 1 ? 'silver' : idx === 2 ? 'bronze' : '';
  return el(
    'div',
    { className: 'orcl-analyst' },
    el('div', { className: `orcl-rank ${rankCls}` }, `#${idx + 1}`),
    el(
      'div',
      {},
      el('div', { className: 'orcl-analyst-name' }, a.name),
      el('div', { className: 'orcl-analyst-rank-text' }, `${a.rank} · ${a.resolvedPredictions}/${a.totalPredictions} resolved`),
    ),
    el(
      'div',
      { className: 'orcl-brier' },
      el('div', { className: `orcl-brier-val ${brierClass(a.brierScore)}` }, a.brierScore.toFixed(3)),
      el('div', { style: 'font-size:9px;color:var(--orcl-text-faint);text-transform:uppercase;letter-spacing:0.08em' }, 'Brier (90d)'),
    ),
  );
}

export function renderOraclePanel(): HTMLElement {
  const leaderboard = getAnalystLeaderboard();
  const top = leaderboard[0];

  const leftCol = el(
    'div',
    { style: 'flex:1;min-width:0' },
    el('div', { style: 'font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:var(--orcl-text-dim);margin-bottom:8px' }, 'Leaderboard — sorted by Brier score (lower = better)'),
    ...leaderboard.map((a, i) => analystRow(a, i)),
  );

  const rightCol = el(
    'div',
    { style: 'width:280px;flex-shrink:0' },
    el('div', { style: 'font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:var(--orcl-text-dim);margin-bottom:8px' }, top ? `Bias profile — ${top.name}` : 'Bias profile'),
  );
  const radarSlot = el('div', { style: 'display:flex;align-items:center;justify-content:center;padding:8px' });
  rightCol.appendChild(radarSlot);
  const findingsSlot = el('div', { style: 'font-size:10px;color:var(--orcl-text-dim)' });
  rightCol.appendChild(findingsSlot);
  rightCol.appendChild(
    el(
      'div',
      { style: 'margin-top:12px;padding:8px;background:rgba(0,0,0,0.3);border:1px solid var(--orcl-border);font-size:10px;color:var(--orcl-text-dim);line-height:1.6' },
      el('div', { style: 'color:var(--orcl-cyan);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:4px' }, 'Why Brier?'),
      'The Good Judgment Project showed superforecasters with no clearance beat CIA analysts by 30%. Brier measures whether "likely" actually happens 70%+ of the time. ORACLE is the IC\'s first accuracy-by-track-record leaderboard.',
    ),
  );

  if (top) {
    // Render placeholder while LLM call resolves
    radarSlot.appendChild(
      el('div', { style: 'color:var(--orcl-text-faint);font-size:10px;text-transform:uppercase;letter-spacing:0.08em' }, 'Profiling…'),
    );
    findingsSlot.appendChild(el('div', {}, 'Calibration analysis loading…'));
    fingerprintAnalyst(top.name, getReports().filter((r) => r.authorId === top.id))
      .then((profile) => {
        while (radarSlot.firstChild) radarSlot.removeChild(radarSlot.firstChild);
        radarSlot.appendChild(radar(profile));
        while (findingsSlot.firstChild) findingsSlot.removeChild(findingsSlot.firstChild);
        for (const b of profile.topBiases.slice(0, 3)) {
          findingsSlot.appendChild(el('div', { className: 'orcl-reason', style: 'color:var(--orcl-amber)' }, b));
        }
        for (const r of profile.recommendations.slice(0, 2)) {
          findingsSlot.appendChild(el('div', { style: 'margin-top:6px;color:var(--orcl-green);font-size:10px' }, '→ ' + r));
        }
      })
      .catch(() => {
        while (radarSlot.firstChild) radarSlot.removeChild(radarSlot.firstChild);
        radarSlot.appendChild(el('div', { style: 'color:var(--orcl-text-faint);font-size:10px' }, 'Profile unavailable'));
      });
  }

  // Internal prediction markets — opened from extracted predictions.
  // 3-way comparison: analyst stated vs ORACLE internal market vs Polymarket external.
  const internalMarkets = getAllInternalMarkets();
  const internalCol = el(
    'div',
    { style: 'width:300px;flex-shrink:0;border-left:1px solid var(--orcl-border);padding-left:16px' },
    el('div', { style: 'font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:var(--orcl-text-dim);margin-bottom:8px' }, `Internal Markets — analyst vs crowd${internalMarkets.length === 0 ? ' (open TELEPHONE to seed)' : ''}`),
  );
  for (const m of internalMarkets.slice(0, 8)) {
    const analystPct = Math.round(m.analystStated * 100);
    const marketPct = Math.round(m.marketPrice * 100);
    const extPct = m.externalPrice !== undefined ? Math.round(m.externalPrice * 100) : null;
    const divPct = Math.round(m.divergence * 100);
    const alert = m.divergence >= DIVERGENCE_THRESHOLD;
    internalCol.appendChild(
      el(
        'div',
        { style: `padding:6px;border-bottom:1px solid var(--orcl-border);${alert ? 'background:rgba(255,68,85,0.05);border-left:2px solid var(--orcl-red);' : ''}` },
        el('div', { style: 'font-size:11px;color:var(--orcl-text);margin-bottom:4px' }, m.claim.slice(0, 90)),
        el(
          'div',
          { style: 'display:grid;grid-template-columns:48px 1fr 32px;gap:6px;align-items:center;font-size:10px' },
          el('span', { style: 'color:var(--orcl-cyan)' }, 'Analyst'),
          el('div', { style: 'flex:1;height:3px;background:rgba(0,0,0,0.5);position:relative;overflow:hidden' },
            el('div', { style: `position:absolute;inset:0 auto 0 0;width:${analystPct}%;background:var(--orcl-cyan)` })),
          el('span', { style: 'color:var(--orcl-cyan);font-variant-numeric:tabular-nums;text-align:right' }, `${analystPct}%`),
        ),
        el(
          'div',
          { style: 'display:grid;grid-template-columns:48px 1fr 32px;gap:6px;align-items:center;font-size:10px;margin-top:2px' },
          el('span', { style: 'color:var(--orcl-amber)' }, 'Market'),
          el('div', { style: 'flex:1;height:3px;background:rgba(0,0,0,0.5);position:relative;overflow:hidden' },
            el('div', { style: `position:absolute;inset:0 auto 0 0;width:${marketPct}%;background:var(--orcl-amber)` })),
          el('span', { style: 'color:var(--orcl-amber);font-variant-numeric:tabular-nums;text-align:right' }, `${marketPct}%`),
        ),
        extPct !== null
          ? el(
              'div',
              { style: 'display:grid;grid-template-columns:48px 1fr 32px;gap:6px;align-items:center;font-size:10px;margin-top:2px' },
              el('span', { style: 'color:var(--orcl-purple)' }, 'Polym.'),
              el('div', { style: 'flex:1;height:3px;background:rgba(0,0,0,0.5);position:relative;overflow:hidden' },
                el('div', { style: `position:absolute;inset:0 auto 0 0;width:${extPct}%;background:var(--orcl-purple)` })),
              el('span', { style: 'color:var(--orcl-purple);font-variant-numeric:tabular-nums;text-align:right' }, `${extPct}%`),
            )
          : null,
        alert
          ? el('div', { style: 'margin-top:4px;color:var(--orcl-red);font-size:10px;letter-spacing:0.06em' }, `⚠ DIVERGENCE ${divPct}% — analyst over-/under-confident vs crowd`)
          : null,
        el('div', { style: 'margin-top:4px;color:var(--orcl-text-faint);font-size:10px' }, `${m.trades} trades · resolves ${m.resolutionDate}`),
      ),
    );
  }
  if (internalMarkets.length === 0) {
    internalCol.appendChild(
      el(
        'div',
        { style: 'padding:8px;color:var(--orcl-text-faint);font-size:11px;border:1px dashed var(--orcl-border)' },
        'Internal markets seed when assessments are processed by TELEPHONE — open the TELEPHONE tab and select a brief, then return here.',
      ),
    );
  }

  // Polymarket — external crowd predictions.
  const markets = getState().predictionMarkets ?? [];
  const marketCol = el(
    'div',
    { style: 'width:260px;flex-shrink:0;border-left:1px solid var(--orcl-border);padding-left:16px' },
    el('div', { style: 'font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:var(--orcl-text-dim);margin-bottom:8px' }, `Polymarket — external crowd${markets.length === 0 ? ' (loading…)' : ''}`),
  );
  for (const m of markets.slice(0, 8)) {
    const pct = Math.round(m.yesPrice * 100);
    marketCol.appendChild(
      el(
        'a',
        {
          href: m.url ?? '#',
          target: '_blank',
          style: 'display:block;padding:6px;border-bottom:1px solid var(--orcl-border);font-size:11px;color:var(--orcl-text);text-decoration:none',
        },
        el('div', { style: 'color:var(--orcl-text);margin-bottom:4px' }, m.question.slice(0, 90)),
        el(
          'div',
          { style: 'display:flex;align-items:center;gap:8px' },
          el('div', { style: 'flex:1;height:3px;background:rgba(0,0,0,0.5);position:relative;overflow:hidden' },
            el('div', { style: `position:absolute;inset:0 auto 0 0;width:${pct}%;background:${pct >= 50 ? 'var(--orcl-green)' : 'var(--orcl-amber)'}` })),
          el('span', { style: 'font-family:Orbitron,monospace;font-weight:600;color:' + (pct >= 50 ? 'var(--orcl-green)' : 'var(--orcl-amber)') + ';font-variant-numeric:tabular-nums;font-size:11px' }, pct + '%'),
        ),
      ),
    );
  }
  if (markets.length === 0) {
    marketCol.appendChild(
      el('div', { className: 'orcl-empty' }, 'Connecting to Polymarket gamma API…'),
    );
  }

  return el(
    'div',
    { className: 'orcl-panel fullwidth' },
    el(
      'div',
      { className: 'orcl-panel-header' },
      el('span', { className: 'orcl-panel-title' }, 'ORACLE'),
      el('span', { className: 'orcl-panel-sub' }, 'Analyst Performance · Bias Fingerprint · Crowd Forecast'),
    ),
    el(
      'div',
      { className: 'orcl-panel-body', style: 'display:flex;gap:16px;overflow-x:auto' },
      leftCol,
      rightCol,
      internalCol,
      marketCol,
    ),
  );
}
