/**
 * Unified sound engine for K3, 5D, TRX WinGo, and Moto Race.
 * 1) Plays real bundled audio files from `/lottery-assets/sounds/*`
 * 2) Falls back automatically to Web Audio API synthesis if assets aren't mounted yet
 * 3) Respects persistent mute preference in localStorage (`lt_sound_muted`)
 */
export type SoundName =
  | 'tap'
  | 'tick'
  | 'tickFinal'
  | 'diceRoll'
  | 'reelStop'
  | 'raceStart'
  | 'win'
  | 'lose'
  | 'change';

const SOUND_FILES: Record<SoundName, string> = {
  tap: '/lottery-assets/sounds/tap.wav',
  tick: '/lottery-assets/sounds/tick.wav',
  tickFinal: '/lottery-assets/sounds/tick_final.wav',
  diceRoll: '/lottery-assets/sounds/dice_roll.wav',
  reelStop: '/lottery-assets/sounds/reel_stop.wav',
  raceStart: '/lottery-assets/sounds/race_start.wav',
  win: '/lottery-assets/sounds/win.wav',
  lose: '/lottery-assets/sounds/lose.wav',
  change: '/lottery-assets/sounds/change.mp3',
};

const MUTE_KEY = 'lt_sound_muted';
let audioCtx: AudioContext | null = null;
const cache = new Map<SoundName, HTMLAudioElement>();

export function isSoundMuted(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    }
  } catch {
    // ignore storage errors
  }
}

export function toggleSoundMuted(): boolean {
  const next = !isSoundMuted();
  setSoundMuted(next);
  return next;
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function synthFallback(name: SoundName): void {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const tone = (freq: number, endFreq: number, dur: number, type: OscillatorType = 'sine', vol = 0.14, delay = 0) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + delay);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + delay + dur);
    gain.gain.setValueAtTime(vol, now + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur);
  };

  switch (name) {
    case 'tap':
      tone(880, 500, 0.05, 'triangle', 0.12);
      break;
    case 'tick':
      tone(760, 760, 0.09, 'sine', 0.14);
      break;
    case 'tickFinal':
      tone(1120, 1120, 0.2, 'square', 0.1);
      break;
    case 'diceRoll':
      for (let i = 0; i < 4; i++) tone(380 + i * 70, 240, 0.07, 'triangle', 0.1, i * 0.09);
      break;
    case 'reelStop':
      tone(200, 90, 0.08, 'triangle', 0.18);
      tone(660, 660, 0.08, 'sine', 0.1, 0.02);
      break;
    case 'raceStart':
      tone(110, 340, 0.55, 'sawtooth', 0.08);
      tone(1046, 1046, 0.18, 'sine', 0.12, 0.05);
      break;
    case 'win':
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.14, i * 0.1));
      break;
    case 'lose':
      tone(320, 170, 0.28, 'sine', 0.12);
      break;
    case 'change':
      tone(580, 880, 0.12, 'triangle', 0.1);
      break;
  }
}

export function playSound(name: SoundName, baseUrl = ''): void {
  if (isSoundMuted() || typeof window === 'undefined') return;
  try {
    let audio = cache.get(name);
    if (!audio) {
      audio = new Audio(`${baseUrl}${SOUND_FILES[name]}`);
      audio.preload = 'auto';
      audio.volume = name === 'change' ? 0.35 : 0.65;
      cache.set(name, audio);
    }
    audio.currentTime = 0;
    const p = audio.play();
    if (p) {
      p.catch(() => synthFallback(name));
    }
  } catch {
    synthFallback(name);
  }
}

export function unlockAudio(): void {
  getContext();
}
