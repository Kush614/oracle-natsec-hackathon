// DEAD STAR — Assumption decay board (3-column kanban).

import { el, fmtRelative } from '../lib/dom';
import { getAllAssumptions, getAssumptionsByStatus } from '../lib/store';
import { revalidateAssumption, flyTo } from '../lib/actions';
import type { Assumption } from '../lib/types';

function assumptionCard(a: Assumption): HTMLElement {
  const pct = Math.round(a.currentConfidence * 100);
  const cls = ['orcl-assumption', a.status];
  if (a.neverReassessed) cls.push('never-reassessed');
  return el(
    'div',
    {
      className: cls.join(' '),
      onclick: () => {
        if (a.lat !== undefined && a.lon !== undefined) flyTo(a.lat, a.lon, 4);
      },
    },
    el('div', { className: 'orcl-assumption-text' }, a.text),
    el(
      'div',
      { className: 'orcl-assumption-bar' },
      el('div', { className: 'orcl-assumption-bar-fill', style: `width:${pct}%` }),
    ),
    el(
      'div',
      { className: 'orcl-assumption-meta' },
      el('span', {}, `Conf ${pct}%`),
      el('span', {}, `${a.contradictionCount} contra · ${a.supportingCount} pro`),
    ),
    el(
      'div',
      { style: 'font-size:10px;color:var(--orcl-text-faint);margin-top:4px' },
      `Last validated ${fmtRelative(a.lastValidatedAt)} · staleness ${a.stalenessScore.toFixed(1)}`,
    ),
    a.neverReassessed
      ? el(
          'div',
          { style: 'margin-top:6px;padding:4px 6px;background:rgba(255,179,71,0.1);font-size:10px;color:var(--orcl-amber);letter-spacing:0.06em' },
          '⚠ NEVER RE-ASSESSED — false-confidence indicator. Iraq WMD pattern.',
        )
      : null,
    a.blocksDecisions
      ? el(
          'div',
          { style: 'margin-top:6px;padding:4px 6px;background:rgba(255,68,85,0.12);font-size:10px;color:var(--orcl-red);letter-spacing:0.06em' },
          '🛑 BLOCKS OPERATIONAL DECISIONS',
        )
      : null,
    a.contradictions.length > 0
      ? el(
          'details',
          { style: 'margin-top:6px' },
          el(
            'summary',
            { style: 'font-size:10px;color:var(--orcl-text-dim);cursor:pointer;text-transform:uppercase;letter-spacing:0.06em' },
            `View ${Math.min(a.contradictions.length, 5)} of ${a.contradictions.length} contradictions`,
          ),
          ...a.contradictions
            .slice(0, 5)
            .map((c) => {
              const strengthLabel = typeof c.strength === 'number'
                ? `[${c.source} · ${(c.strength * 100).toFixed(0)}%] `
                : `[${c.source}] `;
              const node = el(
                'div',
                { style: 'font-size:10px;color:var(--orcl-text-dim);padding:3px 0;border-left:2px solid var(--orcl-red);padding-left:6px;margin:3px 0' },
                strengthLabel + c.text,
              );
              if (c.explanation) {
                node.appendChild(
                  el('div', { style: 'color:var(--orcl-text-faint);margin-top:2px;font-style:italic' }, '↳ ' + c.explanation),
                );
              }
              return node;
            }),
        )
      : null,
    a.status === 'RED' || a.status === 'AMBER'
      ? el(
          'button',
          {
            className: 'orcl-btn',
            style: 'margin-top:8px;width:100%;font-size:10px',
            onclick: (e: Event) => {
              e.stopPropagation();
              const evidence = window.prompt('Evidence summary for re-validation:');
              if (evidence) revalidateAssumption(a.id, 'Operator', evidence);
            },
          },
          'Re-Validate',
        )
      : null,
  );
}

function column(title: string, status: 'GREEN' | 'AMBER' | 'RED', items: Assumption[]): HTMLElement {
  const col = el(
    'div',
    { className: 'orcl-kanban-col' },
    el('div', { className: `orcl-kanban-header ${status}` }, `${title} (${items.length})`),
  );
  if (items.length === 0) {
    col.appendChild(el('div', { className: 'orcl-empty' }, 'No assumptions'));
  } else {
    for (const a of items) col.appendChild(assumptionCard(a));
  }
  return col;
}

export function renderDeadStarPanel(): HTMLElement {
  const all = getAllAssumptions();
  const blocked = all.filter((a) => a.blocksDecisions).length;

  const body = el('div', { className: 'orcl-panel-body' });

  if (blocked > 0) {
    body.appendChild(
      el(
        'div',
        { className: 'orcl-blocked-banner' },
        `🛑 ${blocked} assumption(s) currently blocking operational decisions. Re-validate before proceeding.`,
      ),
    );
  }

  body.appendChild(
    el(
      'div',
      { className: 'orcl-kanban', style: 'height:calc(100% - 48px)' },
      column('Green', 'GREEN', getAssumptionsByStatus('GREEN')),
      column('Amber', 'AMBER', getAssumptionsByStatus('AMBER')),
      column('Red', 'RED', getAssumptionsByStatus('RED')),
    ),
  );

  return el(
    'div',
    { className: 'orcl-panel fullwidth' },
    el(
      'div',
      { className: 'orcl-panel-header' },
      el('span', { className: 'orcl-panel-title' }, 'DEAD STAR'),
      el('span', { className: 'orcl-panel-sub' }, 'Assumption decay tracker · Bayesian belief updates'),
    ),
    body,
  );
}
