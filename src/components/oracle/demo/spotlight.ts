// ORACLE demo — Game-tutorial spotlight overlay.
// Full-screen SVG with a `mask` that punches a hole around the target rect.
// Chapter title floats top, pulsing chevron points at the target.

let overlay: HTMLDivElement | null = null;
let titleEl: HTMLDivElement | null = null;
let captionEl: HTMLDivElement | null = null;
let svgEl: SVGSVGElement | null = null;
let maskRect: SVGRectElement | null = null;
let chevron: HTMLDivElement | null = null;

function ensureMounted(): HTMLDivElement {
  if (overlay) return overlay;
  overlay = document.createElement('div');
  overlay.id = 'orcl-spotlight';
  overlay.style.cssText = [
    'position:fixed', 'inset:0', 'z-index:99998',
    'pointer-events:none',
    'opacity:0', 'transition:opacity 0.35s ease',
  ].join(';');

  // SVG mask layer — dim background + transparent rect for target.
  const svgNS = 'http://www.w3.org/2000/svg';
  svgEl = document.createElementNS(svgNS, 'svg');
  svgEl.setAttribute('width', '100%');
  svgEl.setAttribute('height', '100%');
  svgEl.style.cssText = 'position:absolute;inset:0';
  const defs = document.createElementNS(svgNS, 'defs');
  const mask = document.createElementNS(svgNS, 'mask');
  mask.setAttribute('id', 'orcl-spotlight-mask');
  const fill = document.createElementNS(svgNS, 'rect');
  fill.setAttribute('x', '0'); fill.setAttribute('y', '0');
  fill.setAttribute('width', '100%'); fill.setAttribute('height', '100%');
  fill.setAttribute('fill', 'white');
  mask.appendChild(fill);
  maskRect = document.createElementNS(svgNS, 'rect');
  maskRect.setAttribute('rx', '6'); maskRect.setAttribute('ry', '6');
  maskRect.setAttribute('fill', 'black');
  mask.appendChild(maskRect);
  defs.appendChild(mask);
  svgEl.appendChild(defs);
  const dim = document.createElementNS(svgNS, 'rect');
  dim.setAttribute('x', '0'); dim.setAttribute('y', '0');
  dim.setAttribute('width', '100%'); dim.setAttribute('height', '100%');
  dim.setAttribute('fill', 'rgba(0, 0, 0, 0.65)');
  dim.setAttribute('mask', 'url(#orcl-spotlight-mask)');
  svgEl.appendChild(dim);
  overlay.appendChild(svgEl);

  // Chapter title (top center)
  titleEl = document.createElement('div');
  titleEl.style.cssText = [
    'position:absolute', 'top:88px', 'left:50%', 'transform:translateX(-50%)',
    'font-family:"Inter Tight",sans-serif', 'font-weight:600', 'font-size:24px',
    'letter-spacing:-0.025em', 'color:#00ff88',
    'text-shadow:0 0 16px rgba(0,255,136,0.6)',
    'text-align:center', 'pointer-events:none',
    'opacity:0', 'transition:opacity 0.4s ease',
    'max-width:80vw',
  ].join(';');
  overlay.appendChild(titleEl);

  // Caption (below title) — eyebrow + body sentence
  captionEl = document.createElement('div');
  captionEl.style.cssText = [
    'position:absolute', 'top:130px', 'left:50%', 'transform:translateX(-50%)',
    'font-family:"IBM Plex Mono",monospace', 'font-size:11.5px',
    'letter-spacing:0.06em', 'color:#7a9baf',
    'text-transform:uppercase', 'text-align:center',
    'pointer-events:none', 'opacity:0', 'transition:opacity 0.4s ease',
    'max-width:780px',
  ].join(';');
  overlay.appendChild(captionEl);

  // Chevron pointer (animates above target)
  chevron = document.createElement('div');
  chevron.innerHTML = '▾';
  chevron.style.cssText = [
    'position:absolute', 'font-size:32px', 'color:#00ff88',
    'text-shadow:0 0 16px rgba(0,255,136,0.8)',
    'pointer-events:none',
    'transition:top 0.35s ease, left 0.35s ease, opacity 0.35s ease',
    'opacity:0',
    'animation:orcl-chev-bob 1.2s ease-in-out infinite',
  ].join(';');
  overlay.appendChild(chevron);

  // Bobbing keyframes (injected once)
  if (!document.getElementById('orcl-spotlight-keys')) {
    const style = document.createElement('style');
    style.id = 'orcl-spotlight-keys';
    style.textContent =
      '@keyframes orcl-chev-bob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }';
    document.head.appendChild(style);
  }

  document.body.appendChild(overlay);
  return overlay;
}

export function showSpotlight(opts: {
  target?: HTMLElement | DOMRect | null;
  chapter?: string;
  caption?: string;
}): void {
  const root = ensureMounted();
  root.style.opacity = '1';

  if (titleEl) {
    titleEl.textContent = opts.chapter ?? '';
    titleEl.style.opacity = opts.chapter ? '1' : '0';
  }
  if (captionEl) {
    captionEl.textContent = opts.caption ?? '';
    captionEl.style.opacity = opts.caption ? '1' : '0';
  }

  let rect: DOMRect | null = null;
  if (opts.target instanceof HTMLElement) {
    rect = opts.target.getBoundingClientRect();
  } else if (opts.target instanceof DOMRect) {
    rect = opts.target;
  }

  if (rect && maskRect && chevron) {
    const pad = 10;
    maskRect.setAttribute('x', String(Math.max(0, rect.left - pad)));
    maskRect.setAttribute('y', String(Math.max(0, rect.top - pad)));
    maskRect.setAttribute('width', String(rect.width + pad * 2));
    maskRect.setAttribute('height', String(rect.height + pad * 2));
    chevron.style.top = `${Math.max(40, rect.top - 50)}px`;
    chevron.style.left = `${rect.left + rect.width / 2 - 12}px`;
    chevron.style.opacity = '1';
  } else if (maskRect && chevron) {
    // No target — full-screen dim, hide chevron
    maskRect.setAttribute('width', '0');
    maskRect.setAttribute('height', '0');
    chevron.style.opacity = '0';
  }
}

export function hideSpotlight(): void {
  if (!overlay) return;
  overlay.style.opacity = '0';
  setTimeout(() => {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null;
    titleEl = null;
    captionEl = null;
    svgEl = null;
    maskRect = null;
    chevron = null;
  }, 350);
}
