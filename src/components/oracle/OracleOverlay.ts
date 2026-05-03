// ORACLE — Top-level overlay. Owns the globe + tab bar + active panel.

import './styles.css';
import { el, clear, fmtUtcClock } from './lib/dom';
import { getState, subscribe, getOpenWarnings, getAssumptionsByStatus, getVesselsByPhantom } from './lib/store';
import { setActiveTab, toggleLayer, setGlobeMode } from './lib/actions';
import { loadSeedData } from './seed';
import { OracleGlobe } from './globe/OracleGlobe';
import { CesiumGlobe } from './globe3d/CesiumGlobe';
import { renderPhantomPanel } from './panels/PhantomPanel';
import { renderCassandraPanel } from './panels/CassandraPanel';
import { renderDeadStarPanel } from './panels/DeadStarPanel';
import { renderOraclePanel } from './panels/OraclePanel';
import { renderTelephonePanel } from './panels/TelephonePanel';
import { renderVerificationModal } from './panels/VerificationPanel';
import { renderVisionPanel } from './vision/VisionPanel';
import { runDemoScenario, isDemoRunning, abortDemo } from './demo/scenario';
import { getOrchestrator } from './data/orchestrator';
import { makeAllPanelsDraggable, resetAllPanelPositions } from './lib/draggable';

const LAYERS: Array<{ id: string; label: string }> = [
  { id: 'vessels', label: 'AIS Vessels' },
  { id: 'flights', label: 'Aircraft (OpenSky)' },
  { id: 'warnings', label: 'Warnings' },
  { id: 'claims', label: 'Intel Claims' },
  { id: 'conflicts', label: 'ACLED Events' },
  { id: 'earthquakes', label: 'USGS Earthquakes' },
  { id: 'natural', label: 'NASA EONET' },
  { id: 'news', label: 'GDELT News' },
  { id: 'corridors', label: 'Trafficking Corridors' },
  { id: 'cables', label: 'Undersea Cables' },
];

export class OracleOverlay {
  private root: HTMLElement;
  private globe: OracleGlobe;
  private globe3d: CesiumGlobe | null = null;
  private currentMode: '2D' | '3D' = '2D';
  private clockTimer: number | null = null;
  private unsub: (() => void) | null = null;
  private mounted = false;
  private toastEl: HTMLElement | null = null;

  // Panel host slots — populated based on active tab
  private panelHostMain: HTMLElement;
  private panelHostSide: HTMLElement;
  private panelHostBottom: HTMLElement;
  private modalHost: HTMLElement;

  // Header live values
  private statVessels: HTMLElement;
  private statWarnings: HTMLElement;
  private statClaims: HTMLElement;
  private statRedAssumptions: HTMLElement;
  private clockEl: HTMLElement;
  private demoBtn: HTMLButtonElement;
  private liveDot!: HTMLElement;
  private liveCount!: HTMLElement;
  private modeToggle!: HTMLElement;
  private modeBtn2D!: HTMLButtonElement;
  private modeBtn3D!: HTMLButtonElement;

  // Layer toggles
  private layerBox: HTMLElement;

  // Tabs
  private tabBar: HTMLElement;

  constructor() {
    this.root = el('div', { id: 'oracle-overlay' });
    this.globe = new OracleGlobe();

    // Header
    this.statVessels = el('span', { className: 'orcl-stat-val' }, '0');
    this.statWarnings = el('span', { className: 'orcl-stat-val' }, '0');
    this.statClaims = el('span', { className: 'orcl-stat-val' }, '0');
    this.statRedAssumptions = el('span', { className: 'orcl-stat-val' }, '0');
    this.clockEl = el('span', { className: 'orcl-clock' }, '00:00:00Z');
    this.demoBtn = el(
      'button',
      {
        className: 'orcl-demo-btn',
        onclick: () => this.handleDemoClick(),
      },
      '▶ Tutorial',
    ) as HTMLButtonElement;

    this.liveDot = el('span', { className: 'orcl-live-dot' });
    this.liveCount = el('span', { className: 'orcl-live-count' }, '0/0 live');

    // 2D ⇄ 3D toggle
    const modeBtn2D = el('button', { className: 'active', onclick: () => setGlobeMode('2D') }, '2D') as HTMLButtonElement;
    const modeBtn3D = el('button', { onclick: () => setGlobeMode('3D') }, '3D') as HTMLButtonElement;
    this.modeToggle = el('div', { className: 'orcl-mode-toggle', title: 'Toggle 2D maplibre / 3D Cesium globe' }, modeBtn2D, modeBtn3D);
    this.modeBtn2D = modeBtn2D;
    this.modeBtn3D = modeBtn3D;

    const header = el(
      'div',
      { className: 'orcl-header' },
      el('span', { className: 'orcl-logo' }, 'ORACLE'),
      el('span', { className: 'orcl-tagline' }, 'Intelligence Failure Prevention'),
      el('span', { className: 'orcl-spacer' }),
      el(
        'div',
        { className: 'orcl-live-indicator', title: 'Live data sources connected' },
        this.liveDot,
        this.liveCount,
      ),
      this.modeToggle,
      el('span', { className: 'orcl-defcon' }, 'DEFCON 3'),
      this.statBlock('Vessels', this.statVessels),
      this.statBlock('Warnings', this.statWarnings),
      this.statBlock('Claims', this.statClaims),
      this.statBlock('Red Assumptions', this.statRedAssumptions),
      this.clockEl,
      this.demoBtn,
      el(
        'button',
        { className: 'orcl-close', onclick: () => resetAllPanelPositions(), title: 'Reset all dragged panel positions' },
        '↺ Layout',
      ),
      el(
        'button',
        { className: 'orcl-close', onclick: () => this.close(), title: 'Close ORACLE' },
        '✕ Exit',
      ),
    );

    // Layer box
    this.layerBox = el('div', { className: 'orcl-layers' });

    // Panel hosts
    this.panelHostSide = el('div');
    this.panelHostMain = el('div');
    this.panelHostBottom = el('div');
    this.modalHost = el('div');

    // Tab bar
    this.tabBar = el('div', { className: 'orcl-tabbar' });

    this.root.appendChild(this.globe.container);
    this.root.appendChild(header);
    this.root.appendChild(this.layerBox);
    this.root.appendChild(this.panelHostSide);
    this.root.appendChild(this.panelHostMain);
    this.root.appendChild(this.panelHostBottom);
    this.root.appendChild(this.modalHost);
    this.root.appendChild(this.tabBar);
  }

  private statBlock(label: string, valEl: HTMLElement): HTMLElement {
    return el('div', { className: 'orcl-stat' }, label, valEl);
  }

  // ---- Mount/unmount --------------------------------------------

  public open(): void {
    if (!this.mounted) {
      document.body.appendChild(this.root);
      this.mounted = true;
    }
    this.root.classList.add('open');
    loadSeedData();
    this.applyGlobeMode(getState().globeMode);
    getOrchestrator().start();

    // Initial renders
    this.renderTabs();
    this.renderLayers();
    this.renderHeaderStats();
    this.renderActiveTab();

    // Subscriptions
    this.unsub = subscribe((s) => {
      this.renderHeaderStats();
      this.renderLayers();
      this.renderTabs();
      this.renderActiveTab();
      if (s.globeMode !== this.currentMode) this.applyGlobeMode(s.globeMode);
    });

    // Clock
    this.clockTimer = window.setInterval(() => {
      this.clockEl.textContent = fmtUtcClock(new Date());
    }, 1000);
    this.clockEl.textContent = fmtUtcClock(new Date());

    document.addEventListener('keydown', this.onKeyDown);
  }

  public close(): void {
    this.root.classList.remove('open');
    // Stop camera / model loops in any active panel.
    for (const host of [this.panelHostMain, this.panelHostSide, this.panelHostBottom]) {
      for (const child of Array.from(host.children)) {
        const fn = (child as HTMLElement & { __destroy?: () => void }).__destroy;
        if (typeof fn === 'function') fn();
      }
    }
    if (this.clockTimer != null) {
      clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
    this.unsub?.();
    this.unsub = null;
    getOrchestrator().stop();
    if (this.globe3d) {
      this.globe3d.destroy();
      this.globe3d = null;
    }
    document.removeEventListener('keydown', this.onKeyDown);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      // If a tutorial is running, Esc skips IT first (don't close the overlay).
      if (isDemoRunning()) { abortDemo(); return; }
      this.close();
    }
  };

  // ---- Header ---------------------------------------------------

  private renderHeaderStats(): void {
    const s = getState();
    const vessels = Object.values(s.vessels);
    const open = getOpenWarnings();
    const claims = Object.values(s.claims);
    const red = getAssumptionsByStatus('RED');

    this.statVessels.textContent = String(vessels.length);
    this.statVessels.className = 'orcl-stat-val';
    this.statWarnings.textContent = String(open.length);
    this.statWarnings.className =
      'orcl-stat-val ' + (open.length > 5 ? 'crit' : open.length > 0 ? 'warn' : 'ok');
    this.statClaims.textContent = String(claims.length);
    this.statClaims.className = 'orcl-stat-val';
    this.statRedAssumptions.textContent = String(red.length);
    this.statRedAssumptions.className = 'orcl-stat-val ' + (red.length > 0 ? 'crit' : 'ok');

    // Live source indicator
    const status = (s as { liveSourceStatus?: Record<string, { ok: boolean }> }).liveSourceStatus ?? {};
    const total = Object.keys(status).length;
    const ok = Object.values(status).filter((x) => x.ok).length;
    this.liveCount.textContent = `${ok}/${total} live`;
    this.liveDot.className = 'orcl-live-dot ' + (ok > 0 ? 'on' : 'off');
    const titles = Object.entries(status).map(([k, v]) => `${k}: ${v.ok ? 'OK' : 'FAIL'}`).join('\n');
    this.liveCount.title = titles;
  }

  // ---- Layer toggles --------------------------------------------

  private renderLayers(): void {
    clear(this.layerBox);
    this.layerBox.appendChild(el('div', { className: 'orcl-layers-title' }, 'Map Layers'));
    const active = getState().activeLayers;
    for (const layer of LAYERS) {
      const on = active.includes(layer.id);
      this.layerBox.appendChild(
        el(
          'div',
          {
            className: 'orcl-layer' + (on ? ' on' : ''),
            onclick: () => toggleLayer(layer.id),
          },
          el('span', { className: 'orcl-layer-dot' }),
          layer.label,
        ),
      );
    }
  }

  // ---- Tabs -----------------------------------------------------

  private renderTabs(): void {
    const active = getState().activeTab;
    const tabs: Array<{ id: typeof active; label: string }> = [
      { id: 'PHANTOM', label: 'PHANTOM' },
      { id: 'CASSANDRA', label: 'CASSANDRA' },
      { id: 'DEAD_STAR', label: 'DEAD STAR' },
      { id: 'ORACLE', label: 'ORACLE' },
      { id: 'TELEPHONE', label: 'TELEPHONE' },
      { id: 'VISION', label: 'VISION' },
    ];
    clear(this.tabBar);
    for (const t of tabs) {
      this.tabBar.appendChild(
        el(
          'button',
          {
            className: 'orcl-tab' + (active === t.id ? ' active' : ''),
            onclick: () => setActiveTab(t.id),
          },
          t.label,
        ),
      );
    }
  }

  // ---- Active tab content ---------------------------------------

  private renderActiveTab(): void {
    const tab = getState().activeTab;
    // Call any per-panel __destroy hooks (e.g. VISION's camera) before clearing.
    for (const host of [this.panelHostMain, this.panelHostSide, this.panelHostBottom]) {
      for (const child of Array.from(host.children)) {
        const fn = (child as HTMLElement & { __destroy?: () => void }).__destroy;
        if (typeof fn === 'function') fn();
      }
    }
    clear(this.panelHostMain);
    clear(this.panelHostSide);
    clear(this.panelHostBottom);
    clear(this.modalHost);

    if (tab === 'PHANTOM') {
      // Globe stays as background. Right side stack: vessel list, vessel detail.
      const list = renderPhantomPanel(getVesselsByPhantom(), 'list');
      if (list) this.panelHostSide.appendChild(list);
      const detail = renderPhantomPanel(getVesselsByPhantom(), 'detail');
      if (detail) this.panelHostBottom.appendChild(detail);
    } else if (tab === 'CASSANDRA') {
      const inbox = renderCassandraPanel(this.modalHost);
      this.panelHostMain.appendChild(inbox);
    } else if (tab === 'DEAD_STAR') {
      this.panelHostMain.appendChild(renderDeadStarPanel());
    } else if (tab === 'ORACLE') {
      this.panelHostMain.appendChild(renderOraclePanel());
    } else if (tab === 'TELEPHONE') {
      this.panelHostMain.appendChild(renderTelephonePanel());
    } else if (tab === 'VISION') {
      this.panelHostMain.appendChild(renderVisionPanel());
    }

    // Verification modal — appears whenever an IntelClaim is selected
    const sel = getState();
    if (sel.selectedType === 'IntelClaim' && sel.selectedId) {
      this.modalHost.appendChild(renderVerificationModal(sel.selectedId));
    }

    // Make every freshly-mounted panel draggable by its header.
    makeAllPanelsDraggable(this.panelHostMain, tab);
    makeAllPanelsDraggable(this.panelHostSide, tab);
    makeAllPanelsDraggable(this.panelHostBottom, tab);
  }

  // ---- Demo mode ------------------------------------------------

  private async handleDemoClick(): Promise<void> {
    if (isDemoRunning()) return;
    this.demoBtn.disabled = true;
    try {
      await runDemoScenario((message) => this.toast(message));
    } finally {
      this.demoBtn.disabled = false;
    }
  }

  // ---- Globe mode swap ------------------------------------------

  private applyGlobeMode(mode: '2D' | '3D'): void {
    this.currentMode = mode;
    this.modeBtn2D.className = mode === '2D' ? 'active' : '';
    this.modeBtn3D.className = mode === '3D' ? 'active' : '';

    if (mode === '3D') {
      this.globe.container.style.display = 'none';
      if (!this.globe3d) {
        this.globe3d = new CesiumGlobe();
        this.root.insertBefore(this.globe3d.container, this.root.firstChild);
        void this.globe3d.init();
      } else {
        this.globe3d.container.style.display = 'block';
      }
    } else {
      if (this.globe3d) this.globe3d.container.style.display = 'none';
      this.globe.container.style.display = 'block';
      this.globe.init();
    }
  }

  public toast(message: string, holdMs = 5000): void {
    if (this.toastEl) {
      this.toastEl.remove();
      this.toastEl = null;
    }
    this.toastEl = el('div', { className: 'orcl-toast' }, message);
    this.root.appendChild(this.toastEl);
    setTimeout(() => {
      this.toastEl?.remove();
      this.toastEl = null;
    }, holdMs);
  }
}
