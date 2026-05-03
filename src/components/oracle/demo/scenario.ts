// ORACLE — Cinematic CIA-failure tutorial.
// Game-tutorial pacing. ~5 minutes. Iraq WMD 2003 is the primary case study
// (CIA-prepared assessment, CIA-curated Powell brief, CIA-vetted Curveball).
// Afghanistan 2021 + October 7 2023 referenced as supporting acts.

import {
  setActiveTab,
  flyTo,
  setGlobeMode,
} from '../lib/actions';
import {
  unlockAudio,
  startDrone,
  stopAllAudio,
  titleChime,
  chapterSweep,
  spotlightPulse,
  alertBuzz,
  finalChime,
} from './sfx';
import { speak, cancelSpeech, resetSpeech } from './voice';
import { showSpotlight, hideSpotlight } from './spotlight';

let running = false;
let abortFlag = false;

export function isDemoRunning(): boolean {
  return running;
}

export function abortDemo(): void {
  abortFlag = true;
  cancelSpeech();
  stopAllAudio();
  hideSpotlight();
}

const sleep = (ms: number) => new Promise<void>((resolve) => {
  const timer = setTimeout(resolve, ms);
  // Allow abort to wake early
  const check = setInterval(() => {
    if (abortFlag) { clearTimeout(timer); clearInterval(check); resolve(); }
  }, 50);
  setTimeout(() => clearInterval(check), ms + 50);
});

function findEl(selector: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(selector);
}

interface ChapterCtx {
  toast: (msg: string) => void;
}

interface Chapter {
  title: string;
  caption: string;
  narration: string;
  beforeSpeech?: () => void | Promise<void>;
  targetSelector?: string;
  hold?: number; // ms after speech ends before advancing
  sound?: 'sweep' | 'pulse' | 'alert';
}

// Fast tutorial — under 60s total. One short sentence per chapter.
// Speech rate bumped to 1.15. Hold times trimmed to 200ms.
const CHAPTERS: Chapter[] = [
  {
    title: 'ORACLE',
    caption: 'Intelligence failure prevention',
    narration: 'ORACLE. Intelligence failure prevention.',
    beforeSpeech: () => { titleChime(); startDrone(); setGlobeMode('2D'); },
    hold: 200,
  },
  {
    title: 'The Pattern',
    caption: 'Every failure had data',
    narration: 'Every failure had data. The cognitive layer is what failed.',
    sound: 'sweep',
    targetSelector: '.orcl-header',
    hold: 200,
  },
  {
    title: 'PHANTOM',
    caption: 'Vessel threat scoring',
    narration: 'PHANTOM. POSEIDON, eighty-seven out of one hundred. A.I.S. dark, sanctioned ties.',
    beforeSpeech: () => { setActiveTab('PHANTOM'); spotlightPulse(); },
    targetSelector: '.orcl-panel.right-stack',
    hold: 200,
  },
  {
    title: 'CASSANDRA',
    caption: 'Warning ledger',
    narration: 'CASSANDRA. Oct six, twenty-three forty-seven. Warning W zero zero four. Never received.',
    beforeSpeech: () => { setActiveTab('CASSANDRA'); chapterSweep(); flyTo(31.4, 34.38, 5); },
    sound: 'alert',
    targetSelector: '.orcl-panel.center-large',
    hold: 200,
  },
  {
    title: 'DEAD STAR',
    caption: 'Assumption decay',
    narration: 'DEAD STAR. Hamas-deterred assumption. Confidence zero point one nine. Red.',
    beforeSpeech: () => { setActiveTab('DEAD_STAR'); chapterSweep(); },
    targetSelector: '.orcl-panel.fullwidth',
    hold: 200,
  },
  {
    title: 'TELEPHONE — Iraq WMD',
    caption: 'CIA · 2003',
    narration: 'TELEPHONE. Iraq, two-thousand three. Powell brief. Distortion eighty-three. Blocked.',
    beforeSpeech: () => { setActiveTab('TELEPHONE'); flyTo(33.34, 44.40, 4); alertBuzz(); },
    sound: 'alert',
    targetSelector: '.orcl-panel.fullwidth',
    hold: 200,
  },
  {
    title: 'ORACLE',
    caption: 'Calibration over rank',
    narration: 'Brier-ranked leaderboard. Calibration over seniority.',
    beforeSpeech: () => { setActiveTab('ORACLE'); chapterSweep(); },
    targetSelector: '.orcl-panel.fullwidth',
    hold: 200,
  },
  {
    title: 'Real Earth',
    caption: '3D Cesium globe · live data',
    narration: 'Real Earth. Live A.I.S., wind, conflict. Click to dive.',
    beforeSpeech: () => { setGlobeMode('3D'); chapterSweep(); flyTo(13.5, -76.2, 5); },
    hold: 200,
  },
  {
    title: 'Close',
    caption: 'What was missing',
    narration: 'Warnings impossible to ignore. Briefings impossible to distort.',
    beforeSpeech: () => { finalChime(); },
    hold: 400,
  },
];

export async function runDemoScenario(toast: (msg: string) => void): Promise<void> {
  if (running) return;
  running = true;
  abortFlag = false;
  unlockAudio();
  resetSpeech();

  const ctx: ChapterCtx = { toast };

  try {
    for (let i = 0; i < CHAPTERS.length; i++) {
      if (abortFlag) break;
      const ch = CHAPTERS[i]!;
      ctx.toast(`Chapter ${i}/${CHAPTERS.length - 1} — ${ch.title}`);

      // Pre-speech effects (tab switch, camera, sound)
      if (ch.beforeSpeech) await ch.beforeSpeech();
      if (ch.sound === 'sweep') chapterSweep();
      if (ch.sound === 'pulse') spotlightPulse();
      if (ch.sound === 'alert') alertBuzz();

      // Spotlight on target (DOM tick — fast tutorial trims this aggressively)
      await sleep(80);
      const target = ch.targetSelector ? findEl(ch.targetSelector) : null;
      showSpotlight({ chapter: ch.title, caption: ch.caption, target });

      // Voice narration — blocks until done or aborted
      if (!abortFlag) await speak(ch.narration);

      // Chapter hold
      await sleep(ch.hold ?? 800);
    }
  } finally {
    hideSpotlight();
    stopAllAudio();
    cancelSpeech();
    running = false;
    abortFlag = false;
    ctx.toast('Tutorial complete · click ▶ Demo Mode to replay · Esc to skip');
  }
}
