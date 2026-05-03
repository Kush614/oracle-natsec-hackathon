// ORACLE — Hub view of the architecture diagram.
// Per spec: black core pill in the center, six panels around it (one per group),
// hairline triple-bezier curves connecting core ↔ panels. Hover dims to 16%,
// click selects + populates the detail rail.

import { archGroups, archNodes, archEdges } from './architecture-data';

const W = 920;
const H = 520;
const CORE_W = 220;
const CORE_H = 64;

/** Static placement of the six group panels around the core. */
const PANEL_POSITIONS: Record<string, { x: number; y: number; w: number; h: number; align: 'left' | 'right' }> = {
  edge:         { x: 40,         y: 40,        w: 240, h: 130, align: 'left'  },
  command:      { x: W - 280,    y: 40,        w: 240, h: 130, align: 'right' },
  ai:           { x: W / 2 - 240, y: H - 200,  w: 480, h: 170, align: 'left'  },
  mesh:         { x: 40,         y: H - 200,   w: 240, h: 130, align: 'left'  },
  security:     { x: W - 280,    y: H - 200,   w: 240, h: 130, align: 'right' },
  integrations: { x: W / 2 - 160, y: H - 18,   w: 320, h: 0,   align: 'left'  },
};

interface HubState {
  hoverId: string | null;
  selectedId: string | null;
}

export interface HubHandle {
  element: HTMLElement;
  setSelected: (id: string | null) => void;
  destroy: () => void;
}

/** Compute the centre of the core pill. */
function coreCenter(): { x: number; y: number } {
  return { x: W / 2, y: H / 2 };
}

/** Group → centroid of all module pins inside that group's panel. */
function panelCentroid(group: string): { x: number; y: number } {
  const p = PANEL_POSITIONS[group];
  if (!p) return coreCenter();
  return { x: p.x + p.w / 2, y: p.y + (p.h > 0 ? p.h / 2 : 0) };
}

/** Layout each node's pin within its group panel. */
function placeNodes(): Map<string, { x: number; y: number; group: string }> {
  const out = new Map<string, { x: number; y: number; group: string }>();
  for (const grp of Object.keys(PANEL_POSITIONS)) {
    const inGroup = archNodes.filter((n) => n.group === grp);
    const p = PANEL_POSITIONS[grp]!;
    const cols = Math.min(inGroup.length, 3);
    inGroup.forEach((n, i) => {
      const col = cols > 0 ? i % cols : 0;
      const row = cols > 0 ? Math.floor(i / cols) : 0;
      const cellW = p.w / Math.max(cols, 1);
      const x = p.x + cellW * (col + 0.5);
      const y = p.h > 0 ? p.y + 38 + row * 28 : p.y;
      out.set(n.id, { x, y, group: grp });
    });
  }
  return out;
}

/** Triple-bezier control points: panel centroid → core. Three slightly offset
 *  curves give the hairline-bundle look from the spec. */
function tripleCurve(from: { x: number; y: number }, to: { x: number; y: number }, idx: number): string {
  const dx = to.x - from.x;
  const offset = (idx - 1) * 4;
  const cp1 = { x: from.x + dx * 0.4 + offset, y: from.y };
  const cp2 = { x: from.x + dx * 0.6 - offset, y: to.y };
  return `M ${from.x} ${from.y} C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${to.x} ${to.y}`;
}

export function buildHubView(
  rail: HTMLElement,
  onSelect: (id: string | null) => void,
): HubHandle {
  const state: HubState = { hoverId: null, selectedId: null };
  const positions = placeNodes();

  const wrap = document.createElement('div');
  wrap.className = 'pl-arch-canvas';
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  wrap.appendChild(svg);

  const linkLayer = document.createElementNS(svgNS, 'g');
  const panelLayer = document.createElementNS(svgNS, 'g');
  const coreLayer = document.createElementNS(svgNS, 'g');
  const nodeLayer = document.createElementNS(svgNS, 'g');
  svg.appendChild(linkLayer);
  svg.appendChild(panelLayer);
  svg.appendChild(coreLayer);
  svg.appendChild(nodeLayer);

  // === Panels (6 group containers) ===
  const panelEls = new Map<string, SVGGElement>();
  for (const [groupId, p] of Object.entries(PANEL_POSITIONS)) {
    if (p.h === 0) continue; // integrations panel is just a centroid hint, no rect
    const meta = archGroups[groupId as keyof typeof archGroups];
    const g = document.createElementNS(svgNS, 'g');
    g.setAttribute('class', 'arch-panel');
    g.dataset.group = groupId;

    const headerBar = document.createElementNS(svgNS, 'rect');
    headerBar.setAttribute('class', 'arch-panel-header');
    headerBar.setAttribute('x', String(p.x));
    headerBar.setAttribute('y', String(p.y));
    headerBar.setAttribute('width', String(p.w));
    headerBar.setAttribute('height', '4');
    headerBar.setAttribute('fill', meta.color);
    g.appendChild(headerBar);

    const body = document.createElementNS(svgNS, 'rect');
    body.setAttribute('x', String(p.x));
    body.setAttribute('y', String(p.y + 4));
    body.setAttribute('width', String(p.w));
    body.setAttribute('height', String(p.h - 4));
    g.appendChild(body);

    const label = document.createElementNS(svgNS, 'text');
    label.setAttribute('class', 'arch-node-sub');
    label.setAttribute('x', String(p.x + 12));
    label.setAttribute('y', String(p.y + 22));
    label.textContent = meta.label;
    g.appendChild(label);

    panelLayer.appendChild(g);
    panelEls.set(groupId, g);
  }

  // === Hairline links (triple bezier per group → core) ===
  const linkEls: Array<{ el: SVGPathElement; nodeIds: Set<string> }> = [];
  const core = coreCenter();
  for (const groupId of Object.keys(PANEL_POSITIONS)) {
    const inGroup = archNodes.filter((n) => n.group === groupId);
    if (inGroup.length === 0) continue;
    const centroid = panelCentroid(groupId);
    for (let i = 0; i < 3; i++) {
      const path = document.createElementNS(svgNS, 'path');
      path.setAttribute('class', 'arch-link');
      path.setAttribute('d', tripleCurve(centroid, core, i));
      linkLayer.appendChild(path);
      linkEls.push({ el: path, nodeIds: new Set(inGroup.map((n) => n.id)) });
    }
  }

  // === Core pill ===
  const coreG = document.createElementNS(svgNS, 'g');
  coreG.setAttribute('class', 'arch-core-pill');
  const coreRect = document.createElementNS(svgNS, 'rect');
  coreRect.setAttribute('x', String(core.x - CORE_W / 2));
  coreRect.setAttribute('y', String(core.y - CORE_H / 2));
  coreRect.setAttribute('width', String(CORE_W));
  coreRect.setAttribute('height', String(CORE_H));
  coreRect.setAttribute('rx', '32');
  coreRect.setAttribute('ry', '32');
  coreG.appendChild(coreRect);
  const coreText = document.createElementNS(svgNS, 'text');
  coreText.setAttribute('x', String(core.x));
  coreText.setAttribute('y', String(core.y + 5));
  coreText.setAttribute('text-anchor', 'middle');
  coreText.textContent = 'ORACLE Core';
  coreG.appendChild(coreText);
  coreLayer.appendChild(coreG);

  // === Nodes (one tappable group per ArchNode) ===
  const nodeEls = new Map<string, SVGGElement>();
  for (const n of archNodes) {
    const pos = positions.get(n.id);
    if (!pos) continue;
    const g = document.createElementNS(svgNS, 'g');
    g.setAttribute('class', 'arch-node');
    g.setAttribute('transform', `translate(${pos.x}, ${pos.y})`);
    g.dataset.id = n.id;

    const dot = document.createElementNS(svgNS, 'circle');
    dot.setAttribute('r', '5');
    dot.setAttribute('fill', archGroups[n.group].color);
    g.appendChild(dot);

    const text = document.createElementNS(svgNS, 'text');
    text.setAttribute('x', '10');
    text.setAttribute('y', '4');
    text.textContent = n.label;
    g.appendChild(text);

    g.addEventListener('mouseenter', () => setHover(n.id));
    g.addEventListener('mouseleave', () => setHover(null));
    g.addEventListener('click', () => setSelected(n.id));

    nodeLayer.appendChild(g);
    nodeEls.set(n.id, g);
  }

  // === Hover/selection state ===
  function relatedNodes(focusId: string): Set<string> {
    const set = new Set<string>([focusId]);
    for (const e of archEdges) {
      if (e.from === focusId) set.add(e.to);
      if (e.to === focusId) set.add(e.from);
    }
    return set;
  }

  function applyHover(): void {
    const focus = state.hoverId ?? state.selectedId;
    if (!focus) {
      wrap.classList.remove('has-hover');
      for (const link of linkEls) link.el.classList.remove('is-related');
      for (const g of nodeEls.values()) g.classList.remove('is-related');
      for (const p of panelEls.values()) p.classList.remove('is-related');
      return;
    }
    wrap.classList.add('has-hover');
    const related = relatedNodes(focus);
    for (const [id, g] of nodeEls) g.classList.toggle('is-related', related.has(id));
    for (const link of linkEls) {
      const nearby = Array.from(link.nodeIds).some((id) => related.has(id));
      link.el.classList.toggle('is-related', nearby);
    }
    for (const [grp, p] of panelEls) {
      const groupHasFocus = archNodes.some((n) => n.group === grp && related.has(n.id));
      p.classList.toggle('is-related', groupHasFocus);
    }
  }

  function setHover(id: string | null): void {
    state.hoverId = id;
    applyHover();
  }

  function renderRail(): void {
    rail.innerHTML = '';
    const id = state.selectedId;
    if (!id) {
      const eyebrow = document.createElement('span');
      eyebrow.className = 'pl-eyebrow';
      eyebrow.textContent = 'Detail rail';
      const empty = document.createElement('div');
      empty.className = 'pl-arch-rail-empty';
      empty.textContent = 'Click any node to inspect.';
      rail.appendChild(eyebrow);
      rail.appendChild(empty);
      return;
    }
    const n = archNodes.find((x) => x.id === id);
    if (!n) return;
    const eyebrow = document.createElement('span');
    eyebrow.className = 'pl-eyebrow';
    eyebrow.textContent = archGroups[n.group].label;
    eyebrow.style.color = archGroups[n.group].color;
    const title = document.createElement('h3');
    title.className = 'pl-arch-rail-title';
    title.textContent = n.label;
    const summary = document.createElement('p');
    summary.style.cssText = 'font-size:14px;color:var(--pl-ink-2);margin:0 0 18px 0;line-height:1.55';
    summary.textContent = n.summary;
    rail.appendChild(eyebrow);
    rail.appendChild(title);
    rail.appendChild(summary);

    const dl = document.createElement('dl');
    const addRow = (label: string, content: string | string[] | undefined): void => {
      if (!content || (Array.isArray(content) && content.length === 0)) return;
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      if (Array.isArray(content)) {
        const tagRow = document.createElement('div');
        tagRow.className = 'pl-tag-row';
        for (const t of content) {
          const tag = document.createElement('span');
          tag.className = 'pl-tag';
          tag.textContent = t;
          tagRow.appendChild(tag);
        }
        dd.appendChild(tagRow);
      } else {
        dd.textContent = content;
      }
      dl.appendChild(dt);
      dl.appendChild(dd);
    };
    addRow('Protocols', n.protocols);
    addRow('Inputs',    n.inputs);
    addRow('Outputs',   n.outputs);
    addRow('Evidence',  n.evidence);

    const connections = archEdges
      .filter((e) => e.from === id || e.to === id)
      .map((e) => (e.from === id ? `→ ${e.to}` : `← ${e.from}`));
    addRow('Connects', connections);
    rail.appendChild(dl);
  }

  function setSelected(id: string | null): void {
    state.selectedId = id;
    onSelect(id);
    renderRail();
    applyHover();
  }

  renderRail();

  return {
    element: wrap,
    setSelected,
    destroy: () => {
      while (wrap.firstChild) wrap.removeChild(wrap.firstChild);
    },
  };
}
