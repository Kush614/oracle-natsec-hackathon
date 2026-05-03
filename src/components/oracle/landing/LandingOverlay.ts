// ORACLE — Landing page (light theme).
// Public-facing brief that introduces ORACLE before the dark dashboard launches.
// Strict adherence to design.md: white, ink scale, single accent, hairlines,
// eyebrows, layer cards, numbered rows.

import './landing-light.css';
import {
  ORACLE_PILLARS,
  ORACLE_PRINCIPLES,
  ORACLE_FAILURE_MODES,
  ORACLE_CASE_STUDY,
  ORACLE_WHY_NOW,
  ORACLE_FOUNDRY,
} from './architecture-data';
import { buildHubView } from './hubView';

export class LandingOverlay {
  private root: HTMLElement;
  private mounted = false;

  constructor(private onLaunchOracle: () => void) {
    this.root = document.createElement('div');
    this.root.id = 'oracle-landing';
    this.root.className = 'theme-light';
    this.build();
  }

  public open(): void {
    if (!this.mounted) {
      document.body.appendChild(this.root);
      this.mounted = true;
    }
    this.root.classList.add('open');
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', this.onKey);
  }

  public close(): void {
    this.root.classList.remove('open');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', this.onKey);
  }

  private onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') this.close();
  };

  // ---------- Build ----------

  private build(): void {
    this.root.appendChild(this.buildNav());
    this.root.appendChild(this.buildClose());
    this.root.appendChild(this.buildHero());
    this.root.appendChild(this.buildPillarsSection());
    this.root.appendChild(this.buildFailureModesSection());
    this.root.appendChild(this.buildCaseStudySection());
    this.root.appendChild(this.buildWhyNowSection());
    this.root.appendChild(this.buildFoundrySection());
    this.root.appendChild(this.buildPrinciplesSection());
    this.root.appendChild(this.buildArchitectureSection());
    this.root.appendChild(this.buildClosingCta());
    this.root.appendChild(this.buildFooter());
  }

  // ---- Nav ----------------------------------------------------

  private buildNav(): HTMLElement {
    const nav = document.createElement('nav');
    nav.className = 'pl-nav';

    const brand = document.createElement('div');
    brand.className = 'pl-nav-brand';
    brand.innerHTML = '<span class="pl-nav-brand-mark"></span>ORACLE';

    const links = document.createElement('div');
    links.className = 'pl-nav-links';
    for (const [label, href] of [
      ['MODULES', '#modules'],
      ['FAILURE MODES', '#modes'],
      ['CASE STUDY', '#case'],
      ['FOUNDRY', '#foundry'],
      ['ARCHITECTURE', '#arch'],
    ]) {
      const a = document.createElement('a');
      a.href = href ?? '#';
      a.textContent = label ?? '';
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const target = this.root.querySelector(href ?? '');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      links.appendChild(a);
    }

    const cta = document.createElement('button');
    cta.className = 'pl-btn pl-btn-primary';
    cta.innerHTML = 'Open prototype <span class="pl-arrow">↗</span>';
    cta.addEventListener('click', () => this.onLaunchOracle());

    const right = document.createElement('div');
    right.style.cssText = 'display:flex;align-items:center;gap:24px';
    right.appendChild(links);
    right.appendChild(cta);

    nav.appendChild(brand);
    nav.appendChild(right);
    return nav;
  }

  private buildClose(): HTMLElement {
    const btn = document.createElement('button');
    btn.className = 'pl-close';
    btn.textContent = '✕ Close';
    btn.addEventListener('click', () => this.close());
    return btn;
  }

  // ---- Hero ----------------------------------------------------

  private buildHero(): HTMLElement {
    const section = document.createElement('section');
    section.className = 'pl-section hero';

    const eyebrow = document.createElement('span');
    eyebrow.className = 'pl-eyebrow';
    eyebrow.textContent = 'NatSec hackathon · PS3 / PS4 / PS5';

    const headline = document.createElement('h1');
    headline.className = 'pl-display pl-hero-headline';
    headline.textContent = 'Intelligence failure prevention.';

    // ORACLE full-form line — bold under the headline, monospace.
    const fullform = document.createElement('div');
    fullform.style.cssText =
      'font-family:var(--pl-mono);font-size:13px;font-weight:500;letter-spacing:0.06em;' +
      'color:var(--pl-ink-3);text-transform:uppercase;margin:-12px 0 28px 0';
    fullform.innerHTML =
      '<span style="color:var(--pl-ink)"><b>O</b></span>bjective &nbsp; ' +
      '<span style="color:var(--pl-ink)"><b>R</b></span>easoning &nbsp;' +
      '<span style="color:var(--pl-ink-3)">And</span>&nbsp;' +
      '<span style="color:var(--pl-ink)"><b>C</b></span>ognitive &nbsp; ' +
      '<span style="color:var(--pl-ink)"><b>L</b></span>iability &nbsp; ' +
      '<span style="color:var(--pl-ink)"><b>E</b></span>ngine';

    const sub = document.createElement('p');
    sub.className = 'pl-body pl-hero-sub';
    sub.textContent =
      'Every major intelligence failure had data. The warnings existed. The threat was visible. ' +
      'What failed was the cognitive layer — confirmation bias, groupthink, assumption staleness, ' +
      'distortion in transmission. ORACLE attaches one detector per failure mode. Auditable, ' +
      'Claude-Opus-4.7-powered, $0/month operating cost.';

    const ctas = document.createElement('div');
    ctas.className = 'pl-hero-ctas';

    const cta1 = document.createElement('button');
    cta1.className = 'pl-btn pl-btn-primary';
    cta1.innerHTML = 'Open prototype <span class="pl-arrow">↗</span>';
    cta1.addEventListener('click', () => this.onLaunchOracle());

    const cta2 = document.createElement('button');
    cta2.className = 'pl-btn pl-btn-ghost';
    cta2.textContent = 'View architecture';
    cta2.addEventListener('click', () => {
      const target = this.root.querySelector('#arch');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    ctas.appendChild(cta1);
    ctas.appendChild(cta2);

    const metrics = document.createElement('div');
    metrics.className = 'pl-hero-metrics';
    const metricData: Array<[string, string]> = [
      ['6',  'integrated modules'],
      ['11', 'live data sources'],
      ['25', 'ontology object types'],
      ['$0', 'cost to operate'],
    ];
    for (const [value, label] of metricData) {
      const cell = document.createElement('div');
      const big = document.createElement('strong');
      big.textContent = value;
      const small = document.createElement('small');
      small.textContent = label;
      cell.appendChild(big);
      cell.appendChild(small);
      metrics.appendChild(cell);
    }

    section.appendChild(eyebrow);
    section.appendChild(headline);
    section.appendChild(fullform);
    section.appendChild(sub);
    section.appendChild(ctas);
    section.appendChild(metrics);
    return section;
  }

  // ---- Failure modes -----------------------------------------

  private buildFailureModesSection(): HTMLElement {
    const section = document.createElement('section');
    section.id = 'modes';
    section.className = 'pl-section';

    const eyebrow = document.createElement('span');
    eyebrow.className = 'pl-eyebrow';
    eyebrow.textContent = 'Detection · five cognitive failure modes';
    const h2 = document.createElement('h2');
    h2.className = 'pl-h2';
    h2.textContent = 'Every intelligence failure follows one of five patterns.';
    h2.style.marginBottom = '14px';
    const intro = document.createElement('p');
    intro.className = 'pl-body';
    intro.style.marginBottom = '40px';
    intro.textContent =
      'Each row maps a failure mode to one historical case and to the ORACLE module that detects it. ' +
      'Click a row to inspect the detector in the architecture diagram.';
    section.appendChild(eyebrow);
    section.appendChild(h2);
    section.appendChild(intro);

    const rows = document.createElement('div');
    rows.className = 'pl-rows';
    for (const m of ORACLE_FAILURE_MODES) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'pl-row';
      row.style.cssText =
        'background:transparent;border:none;border-top:1px solid var(--pl-line);' +
        'text-align:left;cursor:pointer;font:inherit;color:inherit;width:100%;display:grid;' +
        'grid-template-columns:88px 1fr;padding:36px 0';

      const num = document.createElement('div');
      num.className = 'pl-row-num';
      num.textContent = m.num;

      const body = document.createElement('div');
      body.className = 'pl-row-body';
      const eb = document.createElement('span');
      eb.className = 'pl-eyebrow';
      eb.textContent = `Mode · detected by ${m.detector}`;
      const h3 = document.createElement('h3');
      h3.className = 'pl-h3';
      h3.textContent = m.mode;

      const realCase = document.createElement('p');
      realCase.className = 'pl-body';
      realCase.style.marginBottom = '10px';
      realCase.innerHTML = `<strong style="color:var(--pl-ink)">Real case.</strong> ${m.realCase}`;

      const mech = document.createElement('p');
      mech.className = 'pl-body';
      mech.innerHTML = `<strong style="color:var(--pl-ink)">Detection.</strong> ${m.mechanism}`;

      body.appendChild(eb);
      body.appendChild(h3);
      body.appendChild(realCase);
      body.appendChild(mech);

      row.appendChild(num);
      row.appendChild(body);
      row.addEventListener('click', () => {
        const archSection = this.root.querySelector('#arch');
        if (archSection) archSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => this.hubHandle?.setSelected(m.detectorId), 600);
      });
      rows.appendChild(row);
    }
    section.appendChild(rows);
    return section;
  }

  // ---- Case study (Iraq WMD) ---------------------------------

  private buildCaseStudySection(): HTMLElement {
    const section = document.createElement('section');
    section.id = 'case';
    section.className = 'pl-section band';

    const eyebrow = document.createElement('span');
    eyebrow.className = 'pl-eyebrow';
    eyebrow.textContent = ORACLE_CASE_STUDY.eyebrow;
    const h2 = document.createElement('h2');
    h2.className = 'pl-h2';
    h2.textContent = ORACLE_CASE_STUDY.title;
    h2.style.marginBottom = '40px';
    section.appendChild(eyebrow);
    section.appendChild(h2);

    // Two-column source-vs-brief diff
    const diff = document.createElement('div');
    diff.style.cssText =
      'display:grid;grid-template-columns:1fr 1fr;gap:1px;background:var(--pl-line);' +
      'border:1px solid var(--pl-line);margin-bottom:40px';
    diff.innerHTML = ''; // ensure clean

    for (const beat of ORACLE_CASE_STUDY.beats) {
      const cell = document.createElement('div');
      cell.style.cssText = 'background:var(--pl-bg);padding:28px 24px';
      const lab = document.createElement('div');
      lab.className = 'pl-eyebrow';
      lab.style.marginBottom = '8px';
      lab.style.color = beat.label === 'Source' ? 'var(--pl-accent)' : 'var(--pl-group-ai)';
      lab.textContent = `${beat.label} · ${beat.date}`;
      const who = document.createElement('div');
      who.style.cssText =
        'font-family:var(--pl-display);font-weight:600;font-size:1.25rem;letter-spacing:-0.015em;margin-bottom:14px';
      who.textContent = beat.who;
      const q = document.createElement('blockquote');
      q.style.cssText =
        'font-family:var(--pl-body);font-size:14px;line-height:1.6;color:var(--pl-ink-2);' +
        'border-left:3px solid var(--pl-line-2);padding-left:14px;margin:0';
      q.textContent = beat.quote;
      cell.appendChild(lab);
      cell.appendChild(who);
      cell.appendChild(q);
      diff.appendChild(cell);
    }
    section.appendChild(diff);

    // Live measurement panel
    const m = ORACLE_CASE_STUDY.measurement;
    const meas = document.createElement('div');
    meas.style.cssText =
      'display:grid;grid-template-columns:auto 1fr;gap:32px;align-items:center;' +
      'padding:24px;border:1px solid var(--pl-line-2);background:var(--pl-bg);margin-bottom:24px';

    const scoreCol = document.createElement('div');
    scoreCol.style.cssText = 'text-align:center;border-right:1px solid var(--pl-line);padding-right:32px';
    const scoreLabel = document.createElement('div');
    scoreLabel.className = 'pl-eyebrow';
    scoreLabel.style.color = 'var(--pl-ink-3)';
    scoreLabel.style.marginBottom = '4px';
    scoreLabel.textContent = 'Distortion score';
    const scoreNum = document.createElement('div');
    scoreNum.style.cssText =
      'font-family:var(--pl-display);font-weight:500;font-size:5rem;line-height:1;letter-spacing:-0.025em;color:var(--pl-group-ai)';
    scoreNum.textContent = String(m.score);
    const scoreOf = document.createElement('div');
    scoreOf.style.cssText =
      'font-family:var(--pl-mono);font-size:11px;letter-spacing:0.06em;color:var(--pl-ink-3);text-transform:uppercase;margin-top:4px';
    scoreOf.textContent = '/ 100  ·  blocks delivery';
    scoreCol.appendChild(scoreLabel);
    scoreCol.appendChild(scoreNum);
    scoreCol.appendChild(scoreOf);

    const verdictCol = document.createElement('div');
    const vl = document.createElement('div');
    vl.className = 'pl-eyebrow';
    vl.style.color = 'var(--pl-ink-3)';
    vl.style.marginBottom = '6px';
    vl.textContent = m.label;
    const verdict = document.createElement('p');
    verdict.className = 'pl-body';
    verdict.style.margin = '0';
    verdict.style.fontStyle = 'italic';
    verdict.textContent = `"${m.verdict}"`;
    verdictCol.appendChild(vl);
    verdictCol.appendChild(verdict);

    meas.appendChild(scoreCol);
    meas.appendChild(verdictCol);
    section.appendChild(meas);

    // Closing line
    const closing = document.createElement('p');
    closing.className = 'pl-body';
    closing.style.cssText =
      'font-size:18px;font-style:italic;color:var(--pl-ink);max-width:none;border-top:1px solid var(--pl-line);padding-top:18px';
    closing.textContent = ORACLE_CASE_STUDY.closing;
    section.appendChild(closing);

    return section;
  }

  // ---- Why Now ------------------------------------------------

  private buildWhyNowSection(): HTMLElement {
    const section = document.createElement('section');
    section.id = 'why';
    section.className = 'pl-section';

    const eyebrow = document.createElement('span');
    eyebrow.className = 'pl-eyebrow';
    eyebrow.textContent = ORACLE_WHY_NOW.eyebrow;
    const h2 = document.createElement('h2');
    h2.className = 'pl-h2';
    h2.style.maxWidth = '900px';
    h2.style.marginBottom = '24px';
    h2.textContent = ORACLE_WHY_NOW.title;
    const body = document.createElement('p');
    body.className = 'pl-body';
    body.style.marginBottom = '24px';
    body.textContent = ORACLE_WHY_NOW.body;

    const cite = document.createElement('div');
    cite.style.cssText =
      'font-family:var(--pl-mono);font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:var(--pl-ink-3);' +
      'border-top:1px solid var(--pl-line);padding-top:14px;margin-top:20px';
    cite.textContent = ORACLE_WHY_NOW.cite;

    section.appendChild(eyebrow);
    section.appendChild(h2);
    section.appendChild(body);
    section.appendChild(cite);
    return section;
  }

  // ---- Foundry architecture -----------------------------------

  private buildFoundrySection(): HTMLElement {
    const section = document.createElement('section');
    section.id = 'foundry';
    section.className = 'pl-section band';

    const eyebrow = document.createElement('span');
    eyebrow.className = 'pl-eyebrow';
    eyebrow.textContent = ORACLE_FOUNDRY.eyebrow;
    const h2 = document.createElement('h2');
    h2.className = 'pl-h2';
    h2.textContent = ORACLE_FOUNDRY.title;
    h2.style.marginBottom = '14px';
    const intro = document.createElement('p');
    intro.className = 'pl-body';
    intro.style.marginBottom = '40px';
    intro.textContent = ORACLE_FOUNDRY.body;

    section.appendChild(eyebrow);
    section.appendChild(h2);
    section.appendChild(intro);

    const grid = document.createElement('div');
    grid.style.cssText =
      'display:grid;grid-template-columns:repeat(2, 1fr);gap:1px;background:var(--pl-line);' +
      'border:1px solid var(--pl-line);margin-bottom:32px';
    for (const block of ORACLE_FOUNDRY.blocks) {
      const cell = document.createElement('div');
      cell.style.cssText = 'background:var(--pl-bg);padding:24px 24px 28px';

      const product = document.createElement('div');
      product.style.cssText =
        'font-family:var(--pl-mono);font-size:11px;font-weight:700;letter-spacing:0.06em;' +
        'text-transform:uppercase;color:var(--pl-accent);margin-bottom:8px';
      product.textContent = block.product;

      const tag = document.createElement('h3');
      tag.className = 'pl-h3';
      tag.style.fontSize = '1.25rem';
      tag.style.marginBottom = '10px';
      tag.textContent = block.tagline;

      const body = document.createElement('p');
      body.className = 'pl-body';
      body.style.fontSize = '13.5px';
      body.style.marginBottom = '12px';
      body.textContent = block.body;

      const items = document.createElement('div');
      items.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px';
      for (const it of block.items) {
        const tagEl = document.createElement('span');
        tagEl.style.cssText =
          'font-family:var(--pl-mono);font-size:10.5px;letter-spacing:0.04em;' +
          'padding:3px 7px;border:1px solid var(--pl-line-2);color:var(--pl-ink-2);background:var(--pl-bg)';
        tagEl.textContent = it;
        items.appendChild(tagEl);
      }

      cell.appendChild(product);
      cell.appendChild(tag);
      cell.appendChild(body);
      cell.appendChild(items);
      grid.appendChild(cell);
    }
    section.appendChild(grid);

    // Audit lineage closing
    const audit = document.createElement('div');
    audit.style.cssText =
      'border-top:1px solid var(--pl-line);padding-top:24px;display:grid;grid-template-columns:auto 1fr;gap:24px;align-items:start';
    const auditMark = document.createElement('div');
    auditMark.style.cssText =
      'font-family:var(--pl-mono);font-size:11px;font-weight:700;letter-spacing:0.06em;' +
      'text-transform:uppercase;color:var(--pl-accent);min-width:120px';
    auditMark.textContent = 'Audit lineage';
    const auditBody = document.createElement('div');
    const auditTitle = document.createElement('h3');
    auditTitle.className = 'pl-h3';
    auditTitle.style.marginBottom = '10px';
    auditTitle.textContent = ORACLE_FOUNDRY.audit.title;
    const auditCopy = document.createElement('p');
    auditCopy.className = 'pl-body';
    auditCopy.textContent = ORACLE_FOUNDRY.audit.body;
    auditBody.appendChild(auditTitle);
    auditBody.appendChild(auditCopy);
    audit.appendChild(auditMark);
    audit.appendChild(auditBody);
    section.appendChild(audit);

    return section;
  }

  // ---- Pillars ------------------------------------------------

  private buildPillarsSection(): HTMLElement {
    const section = document.createElement('section');
    section.id = 'modules';
    section.className = 'pl-section band';

    const eyebrow = document.createElement('span');
    eyebrow.className = 'pl-eyebrow';
    eyebrow.textContent = 'Modules';
    const h2 = document.createElement('h2');
    h2.className = 'pl-h2';
    h2.textContent = 'Six surfaces, one ontology.';
    h2.style.marginBottom = '14px';
    const intro = document.createElement('p');
    intro.className = 'pl-body';
    intro.style.marginBottom = '40px';
    intro.textContent = 'Each module attacks a specific cognitive failure documented in the historical record. They share one ontology — every state change is auditable.';

    section.appendChild(eyebrow);
    section.appendChild(h2);
    section.appendChild(intro);

    const grid = document.createElement('div');
    grid.className = 'pl-layer-grid';
    for (const p of ORACLE_PILLARS) {
      const card = document.createElement('button');
      card.className = 'pl-layer-card';
      card.type = 'button';

      const num = document.createElement('span');
      num.className = 'pl-layer-card-num';
      num.textContent = p.num;

      const label = document.createElement('span');
      label.className = 'pl-layer-card-label';
      label.textContent = p.label;

      const body = document.createElement('p');
      body.className = 'pl-layer-card-body';
      body.textContent = p.copy;

      card.appendChild(num);
      card.appendChild(label);
      card.appendChild(body);
      card.addEventListener('click', () => {
        // Scroll to architecture section + select this node
        const archSection = this.root.querySelector('#arch');
        if (archSection) archSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => this.hubHandle?.setSelected(p.id), 600);
      });
      grid.appendChild(card);
    }
    section.appendChild(grid);
    return section;
  }

  // ---- Principles --------------------------------------------

  private buildPrinciplesSection(): HTMLElement {
    const section = document.createElement('section');
    section.id = 'principles';
    section.className = 'pl-section';

    const eyebrow = document.createElement('span');
    eyebrow.className = 'pl-eyebrow';
    eyebrow.textContent = 'Principles';
    const h2 = document.createElement('h2');
    h2.className = 'pl-h2';
    h2.textContent = 'Five rules the platform encodes.';
    h2.style.marginBottom = '40px';

    section.appendChild(eyebrow);
    section.appendChild(h2);

    const rows = document.createElement('div');
    rows.className = 'pl-rows';
    for (const r of ORACLE_PRINCIPLES) {
      const row = document.createElement('div');
      row.className = 'pl-row';

      const num = document.createElement('div');
      num.className = 'pl-row-num';
      num.textContent = r.num;

      const body = document.createElement('div');
      body.className = 'pl-row-body';
      const eb = document.createElement('span');
      eb.className = 'pl-eyebrow';
      eb.textContent = r.eyebrow;
      const h3 = document.createElement('h3');
      h3.className = 'pl-h3';
      h3.textContent = r.title;
      const p = document.createElement('p');
      p.className = 'pl-body';
      p.textContent = r.body;

      body.appendChild(eb);
      body.appendChild(h3);
      body.appendChild(p);

      row.appendChild(num);
      row.appendChild(body);
      rows.appendChild(row);
    }
    section.appendChild(rows);
    return section;
  }

  // ---- Architecture (Hub view) ------------------------------

  private hubHandle: ReturnType<typeof buildHubView> | null = null;

  private buildArchitectureSection(): HTMLElement {
    const section = document.createElement('section');
    section.id = 'arch';
    section.className = 'pl-section band';
    section.style.padding = 'clamp(60px, 9vw, 140px) 0 0 0';

    const intro = document.createElement('div');
    intro.style.padding = '0 clamp(20px, 4vw, 56px) clamp(40px, 6vw, 80px)';
    const eyebrow = document.createElement('span');
    eyebrow.className = 'pl-eyebrow';
    eyebrow.textContent = 'Architecture';
    const h2 = document.createElement('h2');
    h2.className = 'pl-h2';
    h2.textContent = 'Every module, every connection, every claim — clickable.';
    h2.style.marginBottom = '14px';
    const sub = document.createElement('p');
    sub.className = 'pl-body';
    sub.textContent = 'Hover any node and the rest fades to 16% opacity. Click to open the detail rail. The Hub view shown here is one of five views the architecture page supports — the data is the same across all five.';
    intro.appendChild(eyebrow);
    intro.appendChild(h2);
    intro.appendChild(sub);
    section.appendChild(intro);

    // Toolbar — view tabs (only Hub enabled in this pass; others marked disabled)
    const toolbar = document.createElement('div');
    toolbar.className = 'pl-arch-toolbar';
    const tabs = document.createElement('div');
    tabs.className = 'pl-arch-tabs';
    for (const [id, label, enabled] of [
      ['hub', 'Hub', true],
      ['stack', 'Stack', false],
      ['flow', 'Flow', false],
      ['graph', 'Graph', false],
      ['layered', 'Layered', false],
    ] as Array<[string, string, boolean]>) {
      const b = document.createElement('button');
      b.dataset.id = id;
      b.textContent = label;
      if (id === 'hub') b.classList.add('active');
      if (!enabled) b.disabled = true;
      tabs.appendChild(b);
    }
    const tabHint = document.createElement('div');
    tabHint.className = 'pl-mono';
    tabHint.style.cssText = 'font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:var(--pl-ink-3)';
    tabHint.textContent = '5 views — Hub shown';
    toolbar.appendChild(tabs);
    toolbar.appendChild(tabHint);
    section.appendChild(toolbar);

    // Canvas + rail
    const wrap = document.createElement('div');
    wrap.className = 'pl-arch-wrap';
    const rail = document.createElement('aside');
    rail.className = 'pl-arch-rail';

    this.hubHandle = buildHubView(rail, () => {
      // No-op for now — rail is updated inside hubView
    });
    wrap.appendChild(this.hubHandle.element);
    wrap.appendChild(rail);
    section.appendChild(wrap);

    return section;
  }

  // ---- Closing CTA -------------------------------------------

  private buildClosingCta(): HTMLElement {
    const section = document.createElement('section');
    section.className = 'pl-section';
    section.style.textAlign = 'center';

    const eyebrow = document.createElement('span');
    eyebrow.className = 'pl-eyebrow';
    eyebrow.textContent = 'Prototype';
    const h2 = document.createElement('h2');
    h2.className = 'pl-h2';
    h2.style.cssText = 'max-width:820px;margin:0 auto 18px';
    h2.textContent = 'Warnings impossible to ignore. Assumptions impossible to silently age. Briefings impossible to distort.';

    const dates = document.createElement('div');
    dates.style.cssText =
      'max-width:560px;margin:24px auto 36px;display:grid;grid-template-columns:repeat(4, 1fr);gap:0;' +
      'border-top:1px solid var(--pl-line);border-bottom:1px solid var(--pl-line);padding:18px 0';
    const dateData: Array<[string, string]> = [
      ['Sept 10', '2001'],
      ['Feb 4',   '2003'],
      ['Aug 14',  '2021'],
      ['Oct 6',   '2023'],
    ];
    for (const [d, y] of dateData) {
      const cell = document.createElement('div');
      cell.style.cssText = 'border-right:1px solid var(--pl-line);padding:0 8px';
      const big = document.createElement('div');
      big.style.cssText =
        'font-family:var(--pl-display);font-weight:500;font-size:1.6rem;letter-spacing:-0.025em;color:var(--pl-ink)';
      big.textContent = d;
      const small = document.createElement('div');
      small.style.cssText =
        'font-family:var(--pl-mono);font-size:11px;letter-spacing:0.06em;color:var(--pl-ink-3);margin-top:4px';
      small.textContent = y;
      cell.appendChild(big);
      cell.appendChild(small);
      dates.appendChild(cell);
    }
    (dates.lastChild as HTMLElement).style.borderRight = 'none';

    const datesCaption = document.createElement('p');
    datesCaption.className = 'pl-body';
    datesCaption.style.cssText = 'max-width:580px;margin:0 auto 36px;color:var(--pl-ink-3);font-size:13px';
    datesCaption.textContent = 'What was missing on each of these dates.';

    const cta = document.createElement('button');
    cta.className = 'pl-btn pl-btn-primary';
    cta.style.fontSize = '15px';
    cta.style.padding = '14px 28px';
    cta.innerHTML = 'Open prototype <span class="pl-arrow">↗</span>';
    cta.addEventListener('click', () => this.onLaunchOracle());

    section.appendChild(eyebrow);
    section.appendChild(h2);
    section.appendChild(dates);
    section.appendChild(datesCaption);
    section.appendChild(cta);
    return section;
  }

  // ---- Footer -------------------------------------------------

  private buildFooter(): HTMLElement {
    const f = document.createElement('footer');
    f.className = 'pl-footer';
    f.innerHTML =
      '<div><span>ORACLE · Intelligence Failure Prevention</span></div>' +
      '<div class="center"><span>NatSec Hackathon · Shack15 SF · May 2–3 2026</span></div>' +
      '<div class="right"><span>Built solo · Open data · Claude Opus 4.7</span></div>';
    return f;
  }
}
