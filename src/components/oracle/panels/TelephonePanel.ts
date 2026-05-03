// TELEPHONE — Source vs derived brief diff with distortion findings.

import { el } from '../lib/dom';
import { getReports } from '../lib/store';
import { auditDistortion } from '../lib/telephone';
import type { DistortionResult, IntelReport } from '../lib/types';
import { extractPredictions, toPrediction, type ExtractedPrediction } from '../lib/predictionExtractor';
import { submitPrediction } from '../lib/actions';

function highlight(text: string, fragments: string[], cssClass: string): string {
  let out = escapeHtml(text);
  for (const f of fragments) {
    if (!f) continue;
    const safe = escapeHtml(f).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(${safe})`, 'gi');
    out = out.replace(re, `<mark class="${cssClass}">$1</mark>`);
  }
  return out;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function distortionScoreCls(s: number): string {
  if (s >= 70) return 'severe';
  if (s >= 40) return 'moderate';
  return 'minor';
}

function findingsList(d: DistortionResult): HTMLElement {
  const c = el('div');
  if (d.confidenceUpgrades.length > 0) {
    for (const u of d.confidenceUpgrades) {
      c.appendChild(
        el(
          'div',
          { className: `orcl-finding ${u.upgradeLevel === 'severe' ? 'severe' : 'moderate'}` },
          el('div', { className: 'orcl-finding-label' }, `Confidence upgrade — ${u.upgradeLevel}`),
          el('div', { style: 'color:var(--orcl-cyan)' }, '“' + u.sourceText + '”'),
          el('div', { style: 'color:var(--orcl-amber)' }, '→ “' + u.briefText + '”'),
        ),
      );
    }
  }
  for (const r of d.removedCaveats) {
    c.appendChild(
      el(
        'div',
        { className: 'orcl-finding moderate' },
        el('div', { className: 'orcl-finding-label' }, 'Removed caveat'),
        el('div', {}, '“' + r.original + '”'),
        el('div', { style: 'font-size:10px;color:var(--orcl-text-faint)' }, r.whereRemoved),
      ),
    );
  }
  for (const r of d.amplifiedLanguage) {
    c.appendChild(
      el(
        'div',
        { className: 'orcl-finding moderate' },
        el('div', { className: 'orcl-finding-label' }, 'Amplified language'),
        el('div', {}, '“' + r.original + '” → “' + r.amplified + '”'),
      ),
    );
  }
  for (const i of d.inventedAssertions) {
    c.appendChild(
      el(
        'div',
        { className: 'orcl-finding severe' },
        el('div', { className: 'orcl-finding-label' }, 'Invented assertion (no source)'),
        el('div', {}, '“' + i.assertion + '”'),
      ),
    );
  }
  for (const u of d.strippedUncertainty) {
    c.appendChild(
      el(
        'div',
        { className: 'orcl-finding moderate' },
        el('div', { className: 'orcl-finding-label' }, 'Stripped uncertainty'),
        el('div', {}, '“' + u.originalRange + '” → “' + u.finalClaim + '”'),
      ),
    );
  }
  if (d.verdict) {
    c.appendChild(
      el(
        'div',
        { style: 'margin-top:10px;padding:8px;background:rgba(0,0,0,0.4);border-left:3px solid var(--orcl-red);font-size:11px;color:var(--orcl-text)' },
        d.verdict,
      ),
    );
  }
  return c;
}

export function renderTelephonePanel(): HTMLElement {
  const reports = getReports();
  const briefs = reports.filter((r) => r.sourceReportId);

  const select = el('select', {
    style: 'background:rgba(0,0,0,0.5);color:var(--orcl-text);border:1px solid var(--orcl-border-strong);padding:4px 8px;font-family:inherit;font-size:11px;border-radius:2px',
  }) as HTMLSelectElement;
  for (const b of briefs) {
    const opt = el('option', { value: b.id }, b.title) as HTMLOptionElement;
    select.appendChild(opt);
  }

  const sourceCol = el('div', { className: 'orcl-telephone-col' });
  const briefCol = el('div', { className: 'orcl-telephone-col brief' });
  const findingsHost = el('div', { style: 'margin-top:12px' });
  const predictionsHost = el('div', { style: 'margin-top:12px' });

  const renderPair = async (briefId: string): Promise<void> => {
    const brief = reports.find((r) => r.id === briefId);
    if (!brief) return;
    const source = reports.find((r) => r.id === brief.sourceReportId);
    if (!source) return;

    while (sourceCol.firstChild) sourceCol.removeChild(sourceCol.firstChild);
    while (briefCol.firstChild) briefCol.removeChild(briefCol.firstChild);
    while (findingsHost.firstChild) findingsHost.removeChild(findingsHost.firstChild);
    while (predictionsHost.firstChild) predictionsHost.removeChild(predictionsHost.firstChild);

    // Run prediction extraction in parallel with the distortion audit
    void renderPredictions(source, brief, predictionsHost);

    sourceCol.appendChild(el('h4', {}, 'SOURCE — ' + source.title));
    briefCol.appendChild(el('h4', {}, 'BRIEF — ' + brief.title));
    sourceCol.appendChild(el('div', { style: 'color:var(--orcl-text-dim)' }, source.fullText));
    briefCol.appendChild(el('div', { style: 'color:var(--orcl-text-dim)' }, brief.fullText));

    findingsHost.appendChild(el('div', { style: 'color:var(--orcl-text-faint);font-size:11px;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:8px' }, 'Auditing distortion via Claude Opus 4.7…'));

    let result: DistortionResult;
    try {
      result = await auditDistortion(source, brief);
    } catch (err) {
      while (findingsHost.firstChild) findingsHost.removeChild(findingsHost.firstChild);
      findingsHost.appendChild(el('div', { style: 'color:var(--orcl-red)' }, 'Audit failed: ' + (err instanceof Error ? err.message : String(err))));
      return;
    }

    while (findingsHost.firstChild) findingsHost.removeChild(findingsHost.firstChild);

    findingsHost.appendChild(
      el(
        'div',
        { className: `orcl-distortion-score ${distortionScoreCls(result.distortionScore)}` },
        `DISTORTION ${result.distortionScore}/100`,
      ),
    );
    if (result.blocksDelivery) {
      findingsHost.appendChild(
        el('div', { className: 'orcl-blocked-banner' }, '🛑 BRIEF DELIVERY BLOCKED — senior analyst sign-off required'),
      );
    }
    findingsHost.appendChild(findingsList(result));

    // Re-render columns with highlights
    while (sourceCol.firstChild) sourceCol.removeChild(sourceCol.firstChild);
    while (briefCol.firstChild) briefCol.removeChild(briefCol.firstChild);
    sourceCol.appendChild(el('h4', {}, 'SOURCE — ' + source.title));
    const sourceFrags = result.removedCaveats.map((c) => c.original).concat(result.confidenceUpgrades.map((c) => c.sourceText));
    sourceCol.appendChild(
      el('div', {
        style: 'color:var(--orcl-text-dim)',
        innerHTML: highlight(source.fullText, sourceFrags, 'orcl-mark-src'),
      }),
    );
    briefCol.appendChild(el('h4', {}, 'BRIEF — ' + brief.title));
    const briefFrags = result.confidenceUpgrades.map((c) => c.briefText)
      .concat(result.amplifiedLanguage.map((a) => a.amplified))
      .concat(result.inventedAssertions.map((i) => i.assertion));
    briefCol.appendChild(
      el('div', {
        style: 'color:var(--orcl-text-dim)',
        innerHTML: highlight(brief.fullText, briefFrags, 'orcl-mark-brief'),
      }),
    );

    // Inline mark styles (since they reference orcl-overlay variables we add a style tag once)
    const styleId = 'orcl-mark-styles';
    if (!document.getElementById(styleId)) {
      const s = document.createElement('style');
      s.id = styleId;
      s.textContent = `
        #oracle-overlay mark.orcl-mark-src   { background: rgba(0, 217, 255, 0.18); color: var(--orcl-cyan);  padding: 0 2px; border-radius: 2px; }
        #oracle-overlay mark.orcl-mark-brief { background: rgba(255, 68, 85, 0.22); color: var(--orcl-red);   padding: 0 2px; border-radius: 2px; }
      `;
      document.head.appendChild(s);
    }
  };

  select.addEventListener('change', () => renderPair(select.value));
  if (briefs.length > 0) {
    select.value = briefs[0]!.id;
    queueMicrotask(() => renderPair(briefs[0]!.id));
  }

  return el(
    'div',
    { className: 'orcl-panel fullwidth' },
    el(
      'div',
      { className: 'orcl-panel-header' },
      el('span', { className: 'orcl-panel-title' }, 'TELEPHONE'),
      el('span', { className: 'orcl-panel-sub' }, 'Brief distortion auditor'),
      el('span', { style: 'margin-left:auto;display:flex;gap:6px;align-items:center' }, 'Brief:', select),
    ),
    el(
      'div',
      { className: 'orcl-panel-body', style: 'display:flex;flex-direction:column' },
      el('div', { className: 'orcl-telephone' }, sourceCol, briefCol),
      findingsHost,
      predictionsHost,
    ),
  );
}

async function renderPredictions(source: IntelReport, brief: IntelReport, host: HTMLElement): Promise<void> {
  host.appendChild(
    el('div', { style: 'color:var(--orcl-cyan);font-size:11px;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:8px' }, 'Prediction Extraction · spec mapping (will=0.9, likely=0.7, possibly=0.4, ...)'),
  );
  host.appendChild(el('div', { style: 'color:var(--orcl-text-faint);font-size:11px' }, 'Extracting probabilistic claims from source + brief…'));

  const [srcPreds, briefPreds] = await Promise.all([
    extractPredictions(source).catch(() => []),
    extractPredictions(brief).catch(() => []),
  ]);

  while (host.firstChild) host.removeChild(host.firstChild);

  host.appendChild(
    el('div', { style: 'color:var(--orcl-cyan);font-size:11px;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:8px' }, `Predictions extracted — source: ${srcPreds.length} · brief: ${briefPreds.length}`),
  );

  // Submit brief predictions to the store + mark for market creation downstream.
  for (const ep of briefPreds) {
    const id = submitPrediction(toPrediction(ep, brief.authorId, brief.id));
    // marketSim hook is fired below if available
    void maybeOpenMarket(ep, id);
  }

  const grid = el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' });

  grid.appendChild(predictionList('Source — analyst stated', srcPreds, 'var(--orcl-cyan)'));
  grid.appendChild(predictionList('Brief — what reaches commanders', briefPreds, 'var(--orcl-amber)'));
  host.appendChild(grid);

  if (briefPreds.length > srcPreds.length) {
    host.appendChild(
      el(
        'div',
        { style: 'margin-top:8px;padding:6px 10px;background:rgba(255,68,85,0.1);border:1px solid var(--orcl-red);font-size:11px;color:var(--orcl-red);letter-spacing:0.06em' },
        `⚠ Brief contains ${briefPreds.length - srcPreds.length} more probabilistic claim(s) than source — invented predictions, candidate for delivery block.`,
      ),
    );
  }
}

function predictionList(title: string, items: ExtractedPrediction[], color: string): HTMLElement {
  const wrap = el('div', { style: `border:1px solid var(--orcl-border);padding:8px;background:rgba(0,0,0,0.3)` });
  wrap.appendChild(
    el('div', { style: `color:${color};font-size:10px;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:6px` }, title),
  );
  if (items.length === 0) {
    wrap.appendChild(el('div', { className: 'orcl-empty' }, 'no predictions'));
    return wrap;
  }
  for (const p of items) {
    wrap.appendChild(
      el(
        'div',
        { style: 'padding:4px 0;border-bottom:1px solid var(--orcl-border);font-size:11px' },
        el('div', { style: 'color:var(--orcl-text)' }, p.claim),
        el(
          'div',
          { style: 'display:flex;justify-content:space-between;color:var(--orcl-text-faint);font-size:10px;margin-top:2px' },
          el('span', {}, `→ ${(p.probability * 100).toFixed(0)}% (anchored on "${p.sourceLanguage}")`),
          el('span', {}, p.resolutionDate),
        ),
      ),
    );
  }
  return wrap;
}

// Hook resolved at runtime — marketSim opens an internal market if the module is loaded.
async function maybeOpenMarket(ep: ExtractedPrediction, predictionId: string): Promise<void> {
  try {
    const mod = await import('../lib/marketSim');
    if (typeof mod.openMarketForPrediction === 'function') {
      mod.openMarketForPrediction(ep, predictionId);
    }
  } catch { /* marketSim not yet implemented or failed — skip */ }
}

