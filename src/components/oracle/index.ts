// ORACLE — Public entry. Mounts launcher buttons into the main app.
// Self-contained: does not touch WorldMonitor's existing UI.

import { OracleOverlay } from './OracleOverlay';
import { LandingOverlay } from './landing/LandingOverlay';

let overlay: OracleOverlay | null = null;
let landing: LandingOverlay | null = null;
let installed = false;

export function installOracleLauncher(): void {
  if (installed) return;
  installed = true;

  const onReady = (): void => {
    if (document.querySelector('.oracle-launcher')) return;

    // 📋 BRIEF — opens the light landing/architecture page
    const briefBtn = document.createElement('button');
    briefBtn.className = 'brief-launcher';
    briefBtn.type = 'button';
    briefBtn.title = 'Open ORACLE brief — landing page with architecture diagram';
    briefBtn.textContent = '📋 BRIEF';
    briefBtn.addEventListener('click', openLanding);
    document.body.appendChild(briefBtn);

    // ◉ ORACLE — opens the dark intel terminal
    const btn = document.createElement('button');
    btn.className = 'oracle-launcher';
    btn.type = 'button';
    btn.title = 'Open ORACLE Intelligence Failure Prevention overlay';
    btn.textContent = '◉ ORACLE';
    btn.addEventListener('click', openOracle);
    document.body.appendChild(btn);

    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'O' || e.key === 'o')) {
        e.preventDefault();
        openOracle();
      }
      if (e.ctrlKey && e.shiftKey && (e.key === 'B' || e.key === 'b')) {
        e.preventDefault();
        openLanding();
      }
    });

    const params = new URLSearchParams(window.location.search);
    if (params.get('oracle') === '1') setTimeout(openOracle, 250);
    if (params.get('brief') === '1') setTimeout(openLanding, 250);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onReady);
  } else {
    onReady();
  }
}

export function openOracle(): void {
  if (!overlay) overlay = new OracleOverlay();
  overlay.open();
}

export function closeOracle(): void {
  overlay?.close();
}

export function openLanding(): void {
  if (!landing) {
    landing = new LandingOverlay(() => {
      // CTA from landing — close brief, open dark prototype.
      landing?.close();
      openOracle();
    });
  }
  landing.open();
}

export function closeLanding(): void {
  landing?.close();
}
