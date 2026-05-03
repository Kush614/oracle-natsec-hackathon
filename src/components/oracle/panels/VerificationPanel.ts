// VerificationPanel — Modal that opens when a claim pin is selected.
// Shows 4-source verification and runs Claude synthesis on demand.

import { el } from '../lib/dom';
import { getClaim } from '../lib/store';
import { selectObject, updateClaim } from '../lib/actions';
import { verifyClaim } from '../lib/verification';
import { runRedTeam } from '../lib/redteam';
import type { IntelClaim, RedTeamResult } from '../lib/types';

function score100(s: number): string {
  return Math.round(s * 100) + '%';
}

function sourceRow(s: IntelClaim['sources'][number]): HTMLElement {
  const conf = score100(s.confidence);
  return el(
    'div',
    {
      style: 'display:grid;grid-template-columns:18px 80px 60px 1fr;gap:8px;font-size:11px;padding:5px 0;border-bottom:1px solid var(--orcl-border)',
    },
    el('span', { style: 'color:' + (s.confirmed ? 'var(--orcl-green)' : 'var(--orcl-red)') }, s.confirmed ? '✓' : '✗'),
    el('span', { style: 'font-weight:600;letter-spacing:0.06em' }, s.type),
    el('span', { style: 'color:var(--orcl-text-dim)' }, conf),
    el('span', { style: 'color:var(--orcl-text)' }, s.evidence),
  );
}

export function renderVerificationModal(claimId: string): HTMLElement {
  const claim = getClaim(claimId);
  const close = () => selectObject(null, null);

  const backdrop = el('div', {
    className: 'orcl-modal-backdrop open',
    onclick: (e: Event) => {
      if ((e.target as HTMLElement).classList.contains('orcl-modal-backdrop')) close();
    },
  });

  if (!claim) {
    backdrop.appendChild(el('div', { className: 'orcl-modal' }, 'Claim not found.'));
    return backdrop;
  }

  const sourcesHost = el('div');
  for (const s of claim.sources) sourcesHost.appendChild(sourceRow(s));

  const synthesisHost = el('div', { style: 'margin-top:12px' });
  const redTeamHost = el('div', { style: 'margin-top:12px' });

  const verifyBtn = el(
    'button',
    {
      className: 'orcl-btn primary',
      onclick: async () => {
        verifyBtn.setAttribute('disabled', 'true');
        synthesisHost.textContent = 'Synthesizing 4-source evidence via Claude Opus 4.7…';
        try {
          const result = await verifyClaim(claim);
          updateClaim(claim.id, {
            verificationScore: result.verificationScore,
            sources: result.sources,
            contradicts: result.contradictsAssumptions,
            threatLevel: result.threatLevel,
            deceptionIndicators: result.deceptionIndicators,
            recommendedAction: result.recommendedAction,
          });
          while (synthesisHost.firstChild) synthesisHost.removeChild(synthesisHost.firstChild);
          synthesisHost.appendChild(
            el(
              'div',
              { style: 'padding:8px;background:rgba(0,0,0,0.4);border-left:3px solid var(--orcl-green)' },
              el('div', { style: 'font-size:11px;color:var(--orcl-green);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:6px' }, 'Synthesis Complete'),
              el('div', { style: 'font-size:11px;color:var(--orcl-text)' }, 'Verification: ' + score100(result.verificationScore) + ' · Threat: ' + result.threatLevel),
              result.deceptionIndicators.length > 0
                ? el(
                    'div',
                    { style: 'margin-top:6px' },
                    el('div', { style: 'font-size:10px;color:var(--orcl-amber);text-transform:uppercase;letter-spacing:0.08em' }, 'Deception indicators:'),
                    ...result.deceptionIndicators.map((d) => el('div', { className: 'orcl-reason' }, d)),
                  )
                : null,
              result.recommendedAction
                ? el(
                    'div',
                    { style: 'margin-top:8px;padding:6px;background:rgba(0,255,136,0.08);font-size:11px;color:var(--orcl-green);border-left:2px solid var(--orcl-green)' },
                    'Recommended: ' + result.recommendedAction,
                  )
                : null,
            ),
          );
        } catch (err) {
          synthesisHost.textContent = 'Synthesis failed: ' + (err instanceof Error ? err.message : String(err));
        } finally {
          verifyBtn.removeAttribute('disabled');
        }
      },
    },
    'Re-Verify (Claude Opus 4.7)',
  ) as HTMLButtonElement;

  const redTeamBtn = el(
    'button',
    {
      className: 'orcl-btn',
      onclick: async () => {
        redTeamBtn.setAttribute('disabled', 'true');
        redTeamHost.textContent = 'Red team running 3 personas in parallel…';
        try {
          const fakeReport = {
            id: 'TMP-' + claim.id,
            title: 'Verification of: ' + claim.description,
            authorId: 'AN-001',
            createdAt: new Date().toISOString(),
            fullText: claim.description + '\n\nSources: ' + JSON.stringify(claim.sources),
            blindSpotScore: 0,
            deliveryBlocked: false,
            predictionsExtracted: 0,
            assumptionsCited: claim.contradicts,
            verificationScore: claim.verificationScore,
          };
          const rt: RedTeamResult = await runRedTeam(fakeReport);
          while (redTeamHost.firstChild) redTeamHost.removeChild(redTeamHost.firstChild);
          redTeamHost.appendChild(
            el(
              'div',
              { style: 'padding:8px;background:rgba(0,0,0,0.4);border-left:3px solid ' + (rt.blocksDelivery ? 'var(--orcl-red)' : 'var(--orcl-amber)') },
              el(
                'div',
                { style: 'font-size:11px;color:var(--orcl-amber);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:6px' },
                `Red Team — ${rt.devilsAdvocate.length} fragile assumption(s) · blind-spot ${rt.blindSpotScore}`,
              ),
              ...rt.devilsAdvocate.slice(0, 4).map((a) =>
                el(
                  'div',
                  { style: 'margin:6px 0;padding:6px;background:rgba(0,0,0,0.3)' },
                  el('div', { style: 'font-size:10px;color:var(--orcl-text-faint)' }, `Fragility ${a.fragility}/10`),
                  el('div', { style: 'font-size:11px;color:var(--orcl-cyan)' }, '“' + a.text + '”'),
                  el('div', { style: 'font-size:11px;color:var(--orcl-amber);margin-top:4px' }, '↳ ' + a.counter),
                ),
              ),
              rt.blackSwans.length > 0
                ? el(
                    'div',
                    { style: 'margin-top:8px' },
                    el('div', { style: 'font-size:10px;color:var(--orcl-text-faint);text-transform:uppercase;letter-spacing:0.08em' }, 'Black Swans:'),
                    ...rt.blackSwans.map((b) =>
                      el(
                        'div',
                        { style: 'font-size:11px;color:var(--orcl-text);padding:3px 0' },
                        `[${Math.round(b.probability * 100)}%] ${b.description}`,
                      ),
                    ),
                  )
                : null,
              rt.blocksDelivery
                ? el('div', { style: 'margin-top:8px;color:var(--orcl-red);font-size:11px;letter-spacing:0.08em' }, '🛑 BLINDSPOT THRESHOLD EXCEEDED — assessment blocked pending revision')
                : null,
            ),
          );
        } catch (err) {
          redTeamHost.textContent = 'Red team failed: ' + (err instanceof Error ? err.message : String(err));
        } finally {
          redTeamBtn.removeAttribute('disabled');
        }
      },
    },
    'Run Red Team (3 personas)',
  ) as HTMLButtonElement;

  const modal = el(
    'div',
    { className: 'orcl-modal' },
    el('h3', {}, 'INTEL CLAIM ' + claim.id),
    el(
      'div',
      { style: 'font-size:13px;color:var(--orcl-text);margin-bottom:10px' },
      claim.description,
    ),
    el(
      'div',
      { style: 'display:flex;gap:10px;align-items:center;font-size:11px;color:var(--orcl-text-dim);margin-bottom:14px' },
      el('span', { className: 'orcl-pill ' + (claim.verificationScore >= 0.7 ? 'ok' : claim.verificationScore >= 0.4 ? 'warn' : 'crit') }, 'Verification ' + score100(claim.verificationScore)),
      claim.threatLevel ? el('span', { className: 'orcl-pill ' + (claim.threatLevel === 'CRITICAL' || claim.threatLevel === 'HIGH' ? 'crit' : 'warn') }, claim.threatLevel) : null,
      el('span', {}, claim.lat.toFixed(2) + ', ' + claim.lon.toFixed(2)),
    ),
    sourcesHost,
    synthesisHost,
    redTeamHost,
    el('div', { className: 'orcl-modal-actions' }, verifyBtn, redTeamBtn, el('button', { className: 'orcl-btn', onclick: close }, 'Close')),
  );
  backdrop.appendChild(modal);
  return backdrop;
}
