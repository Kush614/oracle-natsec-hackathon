// CASSANDRA — Warning ledger with state machine + immutable rejection.

import { el, fmtDuration, fmtRelative } from '../lib/dom';
import { getAllWarnings, getOpenWarnings } from '../lib/store';
import { actOnWarning, formallyRejectWarning, receiveWarning, reviewWarning, flyTo } from '../lib/actions';
import type { Warning } from '../lib/types';
import { detectConvergence, type ConvergenceResult } from '../lib/convergence';

function warningCard(w: Warning, onOpen: (w: Warning) => void): HTMLElement {
  const dur = fmtDuration(w.escalationDeadline);
  const cls = ['orcl-warning'];
  if (w.state === 'FORMALLY_REJECTED') cls.push('rejected');
  else if (w.state === 'ACTED_ON') cls.push('acted');
  else if (w.neverReceived) cls.push('never-received');
  else if (dur.overdue) cls.push('overdue');

  return el(
    'div',
    {
      className: cls.join(' '),
      onclick: () => {
        if (w.lat !== undefined && w.lon !== undefined) flyTo(w.lat, w.lon, 5);
        onOpen(w);
      },
    },
    el(
      'div',
      { className: 'orcl-warning-row' },
      el('span', { className: `orcl-warning-state ${w.state}` }, w.state.replace('_', ' ')),
      el('span', { style: 'color:var(--orcl-text-faint)' }, w.id),
      el('span', { style: 'flex:1' }),
      el(
        'span',
        {
          style: 'color:' + (w.neverReceived ? '#ff4455' : dur.overdue ? '#ff4455' : '#7a9baf'),
        },
        w.neverReceived ? '⚠ NEVER RECEIVED' : dur.text,
      ),
    ),
    el('div', { className: 'orcl-warning-text' }, w.threatDescription),
    el(
      'div',
      { style: 'font-size:10px;color:var(--orcl-text-faint);text-transform:uppercase;letter-spacing:0.06em' },
      `Issued by ${w.issuedBy} · ${fmtRelative(w.issuedAt)}`,
    ),
    w.rejectionRationale
      ? el(
          'div',
          {
            style: 'margin-top:6px;padding:6px;background:rgba(0,0,0,0.4);font-size:11px;color:var(--orcl-text-dim);border-left:2px solid var(--orcl-text-faint)',
          },
          el('div', { style: 'font-size:10px;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:4px;color:var(--orcl-text-faint)' }, 'Immutable rationale (audit-locked)'),
          w.rejectionRationale,
          el('div', { style: 'font-size:10px;margin-top:4px;color:var(--orcl-text-faint)' }, `${w.rejectedBy} · ${fmtRelative(w.rejectedAt ?? w.issuedAt)}`),
        )
      : null,
  );
}

function detailModal(w: Warning, close: () => void): HTMLElement {
  const isFinal = w.state === 'FORMALLY_REJECTED' || w.state === 'ACTED_ON';
  const rationale = el('textarea', {
    placeholder: 'Substantive rationale (min 50 chars). This text is locked once submitted.',
  }) as HTMLTextAreaElement;

  const submitReject = () => {
    try {
      formallyRejectWarning(w.id, rationale.value, 'Operator');
      close();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      alert(msg);
    }
  };

  const transition = (next: 'RECEIVED' | 'REVIEWED' | 'ACTED_ON') => {
    if (next === 'RECEIVED') receiveWarning(w.id, 'Operator');
    if (next === 'REVIEWED') reviewWarning(w.id, 'Operator');
    if (next === 'ACTED_ON') actOnWarning(w.id, 'Operator', 'Acted via CASSANDRA inbox');
    close();
  };

  const sourceList = el(
    'div',
    {},
    ...w.sources.map((s) =>
      el(
        'div',
        { style: 'font-size:11px;color:var(--orcl-text-dim);padding:2px 0' },
        `${s.confirmed ? '✓' : '✗'} ${s.type} · ${Math.round(s.confidence * 100)}% — ${s.evidence}`,
      ),
    ),
  );

  return el(
    'div',
    { className: 'orcl-modal' },
    el('h3', {}, `Warning ${w.id}`),
    el('div', { style: 'font-size:11px;color:var(--orcl-text-dim);margin-bottom:10px' }, `Issued by ${w.issuedBy} · ${fmtRelative(w.issuedAt)}`),
    el('div', { style: 'font-size:13px;color:var(--orcl-text);margin-bottom:14px' }, w.threatDescription),
    sourceList,
    isFinal
      ? el(
          'div',
          { style: 'margin-top:14px;padding:8px;background:rgba(0,0,0,0.4);font-size:12px;color:var(--orcl-text-dim)' },
          'This warning has reached a terminal state. Audit trail is immutable.',
          w.rejectionRationale
            ? el('div', { style: 'margin-top:8px' }, el('strong', {}, 'Rationale: '), w.rejectionRationale)
            : null,
        )
      : el(
          'div',
          { style: 'margin-top:14px' },
          w.state === 'ISSUED'
            ? el(
                'div',
                {},
                el('div', { style: 'font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--orcl-text-dim);margin-bottom:6px' }, 'Acknowledge receipt to start review timer'),
              )
            : null,
          rationale,
          el('div', { style: 'font-size:10px;color:var(--orcl-text-faint);margin-top:4px' }, 'Required only for FORMAL REJECTION. Once submitted, cannot be edited or deleted.'),
        ),
    el(
      'div',
      { className: 'orcl-modal-actions' },
      el('button', { className: 'orcl-btn', onclick: () => close() }, 'Close'),
      !isFinal
        ? el(
            'button',
            {
              className: 'orcl-btn',
              onclick: () => transition(w.state === 'ISSUED' ? 'RECEIVED' : w.state === 'RECEIVED' ? 'REVIEWED' : 'ACTED_ON'),
            },
            w.state === 'ISSUED' ? 'Acknowledge Receipt' : w.state === 'RECEIVED' ? 'Mark Reviewed' : 'Mark Acted On',
          )
        : null,
      !isFinal ? el('button', { className: 'orcl-btn danger', onclick: submitReject }, 'Formal Reject (Immutable)') : null,
    ),
  );
}

export function renderCassandraPanel(modalHost: HTMLElement): HTMLElement {
  const all = getAllWarnings();
  const open = getOpenWarnings();
  const overdue = open.filter((w) => new Date(w.escalationDeadline).getTime() < Date.now());
  const neverReceived = all.filter((w) => w.neverReceived);

  const openModal = (w: Warning): void => {
    while (modalHost.firstChild) modalHost.removeChild(modalHost.firstChild);
    const backdrop = el('div', { className: 'orcl-modal-backdrop open' });
    const close = () => backdrop.remove();
    backdrop.appendChild(detailModal(w, close));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });
    modalHost.appendChild(backdrop);
  };

  const body = el('div', { className: 'orcl-panel-body' });

  // Convergence detector — Claude-graded clustering. Renders a placeholder
  // immediately, then replaces with real groups when the LLM call returns.
  const convergenceHost = el('div');
  body.appendChild(convergenceHost);
  void renderConvergence(all, convergenceHost);

  if (neverReceived.length > 0) {
    body.appendChild(
      el(
        'div',
        { style: 'background:rgba(255,68,85,0.1);border:1px solid var(--orcl-red);padding:8px 10px;margin-bottom:10px;font-size:11px;color:var(--orcl-red);letter-spacing:0.06em' },
        `🚨 ${neverReceived.length} warning(s) ISSUED but never received within escalation window. Under ORACLE these cannot disappear silently.`,
      ),
    );
  }

  body.appendChild(
    el(
      'div',
      { style: 'display:flex;gap:8px;font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:var(--orcl-text-faint);margin-bottom:8px;padding:4px 0;border-bottom:1px solid var(--orcl-border)' },
      el('span', {}, `${all.length} total`),
      el('span', {}, '·'),
      el('span', {}, `${open.length} open`),
      el('span', {}, '·'),
      el('span', { style: 'color:var(--orcl-red)' }, `${overdue.length} overdue`),
    ),
  );

  for (const w of all) body.appendChild(warningCard(w, openModal));

  return el(
    'div',
    { className: 'orcl-panel center-large' },
    el(
      'div',
      { className: 'orcl-panel-header' },
      el('span', { className: 'orcl-panel-title' }, 'CASSANDRA'),
      el('span', { className: 'orcl-panel-sub' }, 'Warning Accountability Ledger'),
    ),
    body,
  );
}

const ACK_KEY = 'oracle-convergence-acks';

function loadAcks(): Record<string, { rationale: string; ackedBy: string; ackedAt: string }> {
  try {
    return JSON.parse(localStorage.getItem(ACK_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function saveAck(groupId: string, rationale: string): void {
  const acks = loadAcks();
  acks[groupId] = { rationale, ackedBy: 'Operator', ackedAt: new Date().toISOString() };
  try { localStorage.setItem(ACK_KEY, JSON.stringify(acks)); } catch { /* quota */ }
}

async function renderConvergence(allWarnings: Warning[], host: HTMLElement): Promise<void> {
  // Quick placeholder — the LLM call can take a few seconds.
  host.appendChild(
    el(
      'div',
      { style: 'padding:6px 10px;margin-bottom:10px;font-size:10px;color:var(--orcl-text-faint);text-transform:uppercase;letter-spacing:0.08em;border:1px dashed var(--orcl-border)' },
      'Running convergence detector (Claude semantic similarity)…',
    ),
  );

  let result: ConvergenceResult;
  try {
    result = await detectConvergence(allWarnings);
  } catch (err) {
    while (host.firstChild) host.removeChild(host.firstChild);
    host.appendChild(
      el('div', { style: 'padding:6px 10px;color:var(--orcl-text-faint);font-size:11px' }, 'Convergence check failed: ' + (err instanceof Error ? err.message : String(err))),
    );
    return;
  }

  while (host.firstChild) host.removeChild(host.firstChild);
  if (!result.hasConvergence) {
    host.appendChild(
      el(
        'div',
        { style: 'padding:6px 10px;margin-bottom:10px;font-size:10px;color:var(--orcl-text-faint);text-transform:uppercase;letter-spacing:0.08em;border:1px solid var(--orcl-border)' },
        '✓ No convergence cluster detected (≥3 warnings, similarity > 0.85, 14-day window)',
      ),
    );
    return;
  }

  const acks = loadAcks();
  for (const group of result.groups) {
    const acked = acks[group.groupId];
    const banner = el(
      'div',
      { className: 'orcl-convergence', style: 'margin-bottom:10px' },
      el('div', { style: 'font-size:13px;letter-spacing:0.06em;font-weight:700' }, `⚠ CONVERGENCE — ${group.threatSurface}`),
      el(
        'div',
        { style: 'margin-top:4px;font-size:11px;color:var(--orcl-text)' },
        `${group.warningIds.length} warnings · mean similarity ${(group.similarity * 100).toFixed(0)}% · ${group.rationale}`,
      ),
      el(
        'div',
        { style: 'margin-top:6px;font-size:10px;color:var(--orcl-text-dim)' },
        'Linked: ' + group.warningIds.join(', '),
      ),
    );

    if (acked) {
      banner.appendChild(
        el(
          'div',
          { style: 'margin-top:8px;padding:6px;background:rgba(0,255,136,0.08);border-left:2px solid var(--orcl-green);font-size:11px;color:var(--orcl-green)' },
          `✓ Acknowledged by ${acked.ackedBy} at ${new Date(acked.ackedAt).toLocaleString()}: "${acked.rationale}"`,
        ),
      );
    } else {
      const textarea = el('textarea', {
        placeholder: 'Required: written response (min 30 chars). C-level acknowledgment cannot be dismissed without rationale.',
        style: 'width:100%;min-height:60px;margin-top:8px;padding:6px;background:rgba(0,0,0,0.5);color:var(--orcl-text);border:1px solid var(--orcl-red);font-family:inherit;font-size:11px;border-radius:2px;resize:vertical',
      }) as HTMLTextAreaElement;
      const ackBtn = el(
        'button',
        {
          className: 'orcl-btn primary',
          style: 'margin-top:6px',
          onclick: () => {
            const text = textarea.value.trim();
            if (text.length < 30) {
              alert('C-level acknowledgment requires substantive written rationale (min 30 chars).');
              return;
            }
            saveAck(group.groupId, text);
            // Re-render
            void renderConvergence(allWarnings, host);
          },
        },
        'Acknowledge & Lock',
      );
      banner.appendChild(textarea);
      banner.appendChild(ackBtn);
    }

    host.appendChild(banner);
  }
}
