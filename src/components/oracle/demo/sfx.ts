// ORACLE demo — Web Audio synthesized sound effects.
// Zero asset dependencies. Each effect is a tone or short envelope shaped
// for a specific tutorial moment. Volume kept mild (≤0.25 gain) so voice
// narration on top remains intelligible.

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let droneOsc: OscillatorNode | null = null;
let droneGain: GainNode | null = null;

function getCtx(): AudioContext {
  if (!ctx) {
    const Ctor: typeof AudioContext =
      (window as { AudioContext?: typeof AudioContext }).AudioContext ??
      (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext!;
    ctx = new Ctor();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.6;
    masterGain.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Resume the AudioContext after a user gesture (browsers require this). */
export function unlockAudio(): void {
  void getCtx();
}

function envelope(node: AudioNode, peak: number, attack: number, hold: number, release: number): void {
  const c = getCtx();
  const g = ctx!.createGain();
  g.gain.setValueAtTime(0, c.currentTime);
  g.gain.linearRampToValueAtTime(peak, c.currentTime + attack);
  g.gain.linearRampToValueAtTime(peak, c.currentTime + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + attack + hold + release);
  node.connect(g).connect(masterGain!);
}

/** Title chime — ascending C-major arpeggio. Used at cold open. */
export function titleChime(): void {
  const c = getCtx();
  const freqs = [261.63, 329.63, 392.00, 523.25]; // C, E, G, C5
  freqs.forEach((f, i) => {
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const g = c.createGain();
    const start = c.currentTime + i * 0.18;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(0.18, start + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 1.2);
    o.connect(g).connect(masterGain!);
    o.start(start);
    o.stop(start + 1.3);
  });
}

/** Chapter-transition sweep — short descending whoosh. */
export function chapterSweep(): void {
  const c = getCtx();
  const o = c.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(880, c.currentTime);
  o.frequency.exponentialRampToValueAtTime(110, c.currentTime + 0.45);
  envelope(o, 0.08, 0.02, 0.1, 0.35);
  o.start();
  o.stop(c.currentTime + 0.5);
}

/** Spotlight pulse — quick high blip when a panel is highlighted. */
export function spotlightPulse(): void {
  const c = getCtx();
  const o = c.createOscillator();
  o.type = 'triangle';
  o.frequency.value = 1320;
  envelope(o, 0.06, 0.005, 0.02, 0.15);
  o.start();
  o.stop(c.currentTime + 0.2);
}

/** Alert buzz — modulated square for distortion / threat callouts. */
export function alertBuzz(): void {
  const c = getCtx();
  const o = c.createOscillator();
  o.type = 'square';
  o.frequency.value = 220;
  const lfo = c.createOscillator();
  lfo.frequency.value = 9;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 30;
  lfo.connect(lfoGain).connect(o.frequency);
  envelope(o, 0.07, 0.03, 0.55, 0.35);
  o.start();
  lfo.start();
  o.stop(c.currentTime + 1.0);
  lfo.stop(c.currentTime + 1.0);
}

/** Resonant final tone — long held G with reverb-like decay. */
export function finalChime(): void {
  const c = getCtx();
  const freqs = [196.00, 392.00, 587.33]; // G3, G4, D5
  freqs.forEach((f, i) => {
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const g = c.createGain();
    const start = c.currentTime + i * 0.05;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(0.14, start + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 3.5);
    o.connect(g).connect(masterGain!);
    o.start(start);
    o.stop(start + 3.6);
  });
}

/** Continuous low drone — sets the cinematic floor. Toggle on/off. */
export function startDrone(): void {
  if (droneOsc) return;
  const c = getCtx();
  droneOsc = c.createOscillator();
  droneOsc.type = 'sine';
  droneOsc.frequency.value = 65.4; // C2
  droneGain = c.createGain();
  droneGain.gain.setValueAtTime(0, c.currentTime);
  droneGain.gain.linearRampToValueAtTime(0.05, c.currentTime + 1.5);
  droneOsc.connect(droneGain).connect(masterGain!);
  droneOsc.start();
}

export function stopDrone(): void {
  if (!droneOsc || !droneGain || !ctx) return;
  const c = ctx;
  droneGain.gain.cancelScheduledValues(c.currentTime);
  droneGain.gain.setValueAtTime(droneGain.gain.value, c.currentTime);
  droneGain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 1.5);
  const oscRef = droneOsc;
  setTimeout(() => { try { oscRef.stop(); } catch { /* ignore */ } }, 1700);
  droneOsc = null;
  droneGain = null;
}

export function stopAllAudio(): void {
  stopDrone();
}
