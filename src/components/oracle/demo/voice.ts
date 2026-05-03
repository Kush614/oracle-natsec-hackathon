// ORACLE demo — Speech synthesis wrapper.
// Picks a serious-sounding English voice, queues utterances, supports cancel.

let pickedVoice: SpeechSynthesisVoice | null = null;
let cancelled = false;

const PREFERRED_VOICE_HINTS = [
  'Microsoft Mark',
  'Microsoft Guy',
  'Daniel',
  'Alex',
  'Google UK English Male',
  'Google US English',
];

function selectVoice(): void {
  if (!('speechSynthesis' in window)) return;
  const voices = speechSynthesis.getVoices();
  if (voices.length === 0) return;
  for (const hint of PREFERRED_VOICE_HINTS) {
    const v = voices.find((x) => x.name.includes(hint));
    if (v) { pickedVoice = v; return; }
  }
  // Fallback — first English voice
  pickedVoice = voices.find((x) => x.lang.startsWith('en')) ?? voices[0]!;
}

if ('speechSynthesis' in window) {
  selectVoice();
  speechSynthesis.addEventListener('voiceschanged', selectVoice);
}

/** Speak text. Resolves when finished (or interrupted). */
export function speak(text: string, opts: { rate?: number; pitch?: number; volume?: number } = {}): Promise<void> {
  return new Promise((resolve) => {
    if (cancelled) return resolve();
    if (!('speechSynthesis' in window)) return resolve();
    const utt = new SpeechSynthesisUtterance(text);
    utt.rate = opts.rate ?? 1.15; // crisp & fast — fits the under-60s tutorial
    utt.pitch = opts.pitch ?? 0.98;
    utt.volume = opts.volume ?? 1.0;
    if (pickedVoice) utt.voice = pickedVoice;
    utt.onend = () => resolve();
    utt.onerror = () => resolve();
    speechSynthesis.speak(utt);
  });
}

/** Stop any in-progress narration immediately. */
export function cancelSpeech(): void {
  cancelled = true;
  if ('speechSynthesis' in window) {
    speechSynthesis.cancel();
  }
  setTimeout(() => { cancelled = false; }, 100);
}

/** Reset cancel flag — call before starting a new tutorial run. */
export function resetSpeech(): void {
  cancelled = false;
  if ('speechSynthesis' in window) {
    speechSynthesis.cancel();
  }
}
