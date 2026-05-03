// PHANTOM — Vessel threat list + selected vessel detail.

import { el, fmtRelative } from '../lib/dom';
import { getState } from '../lib/store';
import { selectObject, flyTo } from '../lib/actions';
import type { Vessel } from '../lib/types';

function scoreClass(s: number): string {
  if (s >= 70) return 'crit';
  if (s >= 40) return 'warn';
  return 'ok';
}

function vesselRow(v: Vessel): HTMLElement {
  const cls = scoreClass(v.phantomScore);
  return el(
    'div',
    {
      className: 'orcl-vessel-row',
      onclick: () => {
        selectObject('Vessel', v.id);
        flyTo(v.lat, v.lon, 5);
      },
    },
    el('span', {
      className: 'orcl-vessel-dot',
      style: `background:${cls === 'crit' ? '#ff4455' : cls === 'warn' ? '#ffb347' : '#4488ff'}`,
    }),
    el(
      'div',
      {},
      el('div', { className: 'orcl-vessel-name' }, v.name),
      el(
        'div',
        { className: 'orcl-vessel-meta' },
        v.flag,
        ' · ',
        v.ofacSanctioned ? 'OFAC SDN · ' : '',
        fmtRelative(v.lastSeen),
      ),
    ),
    el('div', { className: `orcl-vessel-score ${cls}` }, String(v.phantomScore)),
  );
}

function scoreBar(label: string, val: number, max: number): HTMLElement {
  const pct = Math.min(100, Math.round((val / max) * 100));
  const color = val / max > 0.7 ? '#ff4455' : val / max > 0.4 ? '#ffb347' : '#4488ff';
  return el(
    'div',
    { className: 'orcl-score-bar' },
    el('div', { className: 'orcl-score-bar-label' }, label),
    el(
      'div',
      { className: 'orcl-score-bar-track' },
      el('div', { className: 'orcl-score-bar-fill', style: `width:${pct}%;background:${color}` }),
    ),
    el('div', { className: 'orcl-score-bar-val' }, `${val}/${max}`),
  );
}

function detail(v: Vessel): HTMLElement {
  const total = scoreClass(v.phantomScore);
  const reasons: string[] = [];
  if (v.ofacSanctioned) reasons.push('OFAC SDN listed');
  if (v.flagChanges > 1) reasons.push(`${v.flagChanges} flag changes`);
  if (v.mmsiChanges > 0) reasons.push(`${v.mmsiChanges} MMSI changes`);
  if (v.darkScore >= 14) reasons.push('Extended AIS blackout');
  if (v.zoneScore >= 14) reasons.push('Operating inside high-risk corridor');
  if (v.networkScore >= 12) reasons.push('Network ties to sanctioned vessels');
  if (v.notes) reasons.push(v.notes);

  return el(
    'div',
    { className: 'orcl-vessel-detail' },
    el(
      'div',
      { style: 'display:flex;align-items:baseline;gap:12px;margin-bottom:8px' },
      el(
        'div',
        { className: `orcl-vessel-score ${total}`, style: 'font-size:32px' },
        String(v.phantomScore),
      ),
      el(
        'div',
        {},
        el('div', { className: 'orcl-vessel-name', style: 'font-size:16px' }, v.name),
        el(
          'div',
          { className: 'orcl-vessel-meta' },
          `MMSI ${v.id} · Flag ${v.flag} · Speed ${v.speed.toFixed(1)}kn`,
        ),
      ),
    ),
    scoreBar('Dark', v.darkScore, 20),
    scoreBar('Identity', v.identityScore, 20),
    scoreBar('Route', v.routeScore, 20),
    scoreBar('Zone', v.zoneScore, 20),
    scoreBar('Network', v.networkScore, 20),
    el('div', { style: 'margin-top:10px' }, ...reasons.map((r) => el('div', { className: 'orcl-reason' }, r))),
  );
}

export function renderPhantomPanel(vessels: Vessel[], variant: 'list' | 'detail'): HTMLElement | null {
  if (variant === 'list') {
    const body = el('div', { className: 'orcl-panel-body' });
    if (vessels.length === 0) {
      body.appendChild(el('div', { className: 'orcl-empty' }, 'No vessels in scope'));
    } else {
      for (const v of vessels) body.appendChild(vesselRow(v));
    }
    return el(
      'div',
      { className: 'orcl-panel right-stack' },
      el(
        'div',
        { className: 'orcl-panel-header' },
        el('span', { className: 'orcl-panel-title' }, 'PHANTOM'),
        el('span', { className: 'orcl-panel-sub' }, `${vessels.length} tracked · ${vessels.filter((v) => v.phantomScore > 70).length} crit`),
      ),
      body,
    );
  }
  // Detail
  const sel = getState();
  let target: Vessel | undefined;
  if (sel.selectedType === 'Vessel' && sel.selectedId) {
    target = sel.vessels[sel.selectedId];
  }
  if (!target) {
    // Default to highest-scoring
    target = vessels[0];
  }
  if (!target) return null;
  return el(
    'div',
    { className: 'orcl-panel left-stack' },
    el(
      'div',
      { className: 'orcl-panel-header' },
      el('span', { className: 'orcl-panel-title' }, 'Vessel Detail'),
      el('span', { className: 'orcl-panel-sub' }, target.name),
    ),
    el('div', { className: 'orcl-panel-body' }, detail(target)),
  );
}
