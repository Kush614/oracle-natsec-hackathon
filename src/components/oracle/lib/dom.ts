// ORACLE — Minimal DOM helper. No JSX, no preact, no react.
// Mirrors the WorldMonitor codebase's imperative-DOM convention.

type Attrs = Record<string, string | number | boolean | EventListener | undefined | null>;
type Child = Node | string | number | false | null | undefined;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs)) {
    if (val === undefined || val === null || val === false) continue;
    if (key.startsWith('on') && typeof val === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), val as EventListener);
    } else if (key === 'className') {
      node.className = String(val);
    } else if (key === 'innerHTML') {
      node.innerHTML = String(val);
    } else if (key === 'style' && typeof val === 'string') {
      node.setAttribute('style', val);
    } else if (val === true) {
      node.setAttribute(key, '');
    } else {
      node.setAttribute(key, String(val));
    }
  }
  for (const child of children) {
    if (child === undefined || child === null || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

export function clear(node: HTMLElement): void {
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function fmtUtcClock(d: Date): string {
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}Z`;
}

export function fmtDuration(deadlineIso: string): { text: string; overdue: boolean } {
  const remainingMs = new Date(deadlineIso).getTime() - Date.now();
  const overdue = remainingMs < 0;
  const abs = Math.abs(remainingMs);
  const hours = Math.floor(abs / 3600000);
  const days = Math.floor(hours / 24);
  if (days > 1) return { text: `${days}d ${overdue ? 'overdue' : 'left'}`, overdue };
  if (hours > 1) return { text: `${hours}h ${overdue ? 'overdue' : 'left'}`, overdue };
  const mins = Math.floor(abs / 60000);
  return { text: `${mins}m ${overdue ? 'overdue' : 'left'}`, overdue };
}

export function fmtRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 365) return `${days}d ago`;
  const yrs = Math.floor(days / 365);
  return `${yrs}y ago`;
}
