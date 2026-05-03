// ORACLE — Drag-by-header for floating panels.
// Idempotent: safe to call repeatedly on the same panel as renders re-mount.
// Position is persisted as a translate offset on top of the panel's
// CSS-defined home position, so resetting is a single transform clear.

const POS_KEY = 'oracle-panel-positions-v1';

interface PanelPos { x: number; y: number; z?: number; }

let zCounter = 100;

function loadPositions(): Record<string, PanelPos> {
  try {
    return JSON.parse(localStorage.getItem(POS_KEY) ?? '{}') as Record<string, PanelPos>;
  } catch {
    return {};
  }
}

function savePosition(id: string, pos: PanelPos): void {
  try {
    const all = loadPositions();
    all[id] = pos;
    localStorage.setItem(POS_KEY, JSON.stringify(all));
  } catch {
    /* quota — ignore */
  }
}

function parseTranslate(transform: string): { x: number; y: number } {
  const m = transform.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/);
  if (!m) return { x: 0, y: 0 };
  return { x: parseFloat(m[1]!), y: parseFloat(m[2]!) };
}

/** Make a panel draggable by its `.orcl-panel-header`. Idempotent. */
export function makeDraggable(panel: HTMLElement, id: string): void {
  if (panel.dataset.draggableInit === '1') return;
  panel.dataset.draggableInit = '1';
  panel.dataset.panelId = id;

  const header = panel.querySelector<HTMLElement>('.orcl-panel-header');
  if (!header) return;

  header.style.cursor = 'grab';
  header.style.userSelect = 'none';

  // Apply saved offset on first init.
  const saved = loadPositions()[id];
  if (saved) {
    panel.style.transform = `translate(${saved.x}px, ${saved.y}px)`;
    if (saved.z) panel.style.zIndex = String(saved.z);
  }

  // Click anywhere on the panel brings it to front.
  panel.addEventListener('mousedown', () => {
    const z = ++zCounter;
    panel.style.zIndex = String(z);
    if (panel.dataset.panelId) {
      const all = loadPositions();
      all[panel.dataset.panelId] = { ...(all[panel.dataset.panelId] ?? { x: 0, y: 0 }), z };
      try { localStorage.setItem(POS_KEY, JSON.stringify(all)); } catch { /* quota */ }
    }
  }, true);

  let dragging = false;
  let startX = 0;
  let startY = 0;
  let panelX = 0;
  let panelY = 0;

  const onMove = (e: MouseEvent): void => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    // Constrain to viewport — keep at least 80px of header on screen.
    const rect = panel.getBoundingClientRect();
    const maxLeft = -(rect.left - panelX) + window.innerWidth - 80;
    const maxTop = -(rect.top - panelY) + window.innerHeight - 60;
    const minLeft = -(rect.left - panelX) + 80 - rect.width;
    const minTop = -(rect.top - panelY) + 50;
    const newX = Math.min(maxLeft, Math.max(minLeft, panelX + dx));
    const newY = Math.min(maxTop, Math.max(minTop, panelY + dy));
    panel.style.transform = `translate(${newX}px, ${newY}px)`;
  };

  const onUp = (): void => {
    if (!dragging) return;
    dragging = false;
    header.style.cursor = 'grab';
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
    const { x, y } = parseTranslate(panel.style.transform);
    savePosition(id, { x, y, z: parseInt(panel.style.zIndex || '100', 10) });
  };

  header.addEventListener('mousedown', (e: MouseEvent) => {
    // Don't intercept clicks on interactive controls inside the header.
    const t = e.target as HTMLElement;
    if (t.closest('button, input, select, textarea, a, label')) return;
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    const cur = parseTranslate(panel.style.transform);
    panelX = cur.x;
    panelY = cur.y;
    header.style.cursor = 'grabbing';
    e.preventDefault();
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  });
}

/** Reset every saved panel position and clear inline transforms in the DOM. */
export function resetAllPanelPositions(): void {
  try { localStorage.removeItem(POS_KEY); } catch { /* ignore */ }
  zCounter = 100;
  document.querySelectorAll<HTMLElement>('#oracle-overlay .orcl-panel').forEach((p) => {
    p.style.transform = '';
    p.style.zIndex = '';
  });
}

/** Walk all panel descendants of a host and make each draggable.
 *  Stable IDs derived from the panel-title text + an index for uniqueness. */
export function makeAllPanelsDraggable(host: ParentNode, scopeKey: string): void {
  const panels = host.querySelectorAll<HTMLElement>('.orcl-panel');
  panels.forEach((p, i) => {
    const title = p.querySelector('.orcl-panel-title')?.textContent?.trim() ?? `panel-${i}`;
    const id = `${scopeKey}-${title}-${i}`;
    makeDraggable(p, id);
  });
}
