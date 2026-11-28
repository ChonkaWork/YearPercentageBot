import type { SfxName } from './index';

export interface SfxEnv {
  ctx: AudioContext;
  noise: AudioBuffer;
  bus: AudioNode;
}

/** `v` is an optional small integer variant: the car index for `horn`, the reaction kind for `pop`. */
type Recipe = (e: SfxEnv, t: number, k: number, v: number) => void;

// Pentatonic ladder (semitones above A4) for orb combos.
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const hz = (semi: number): number => 440 * Math.pow(2, semi / 12);

function tone(
  e: SfxEnv,
  t: number,
  f0: number,
  f1: number,
  dur: number,
  type: OscillatorType,
  vol: number,
  delay = 0,
): void {
  const s = t + delay;
  const o = e.ctx.createOscillator();
  const g = e.ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, s);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, s + dur);
  g.gain.setValueAtTime(0.0001, s);
  g.gain.linearRampToValueAtTime(vol, s + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
  o.connect(g).connect(e.bus);
  o.start(s);
  o.stop(s + dur + 0.02);
}

function burst(e: SfxEnv, t: number, dur: number, type: BiquadFilterType, f0: number, f1: number, vol: number, delay = 0): void {
  const s = t + delay;
  const src = e.ctx.createBufferSource();
  src.buffer = e.noise;
  const f = e.ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(f0, s);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, s + dur);
  f.Q.value = 1;
  const g = e.ctx.createGain();
  g.gain.setValueAtTime(0.0001, s);
  g.gain.linearRampToValueAtTime(vol, s + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
  src.connect(f).connect(g).connect(e.bus);
  src.start(s, Math.random() * 0.5);
  src.stop(s + dur + 0.02);
}

/** A held horn voice: soft attack, sustain, short release, through a lowpass so phone speakers stay friendly. */
function hornVoice(e: SfxEnv, s: number, f: number, dur: number, vol: number): void {
  const o = e.ctx.createOscillator();
  const lp = e.ctx.createBiquadFilter();
  const g = e.ctx.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f * 0.97, s);
  o.frequency.linearRampToValueAtTime(f, s + 0.03);
  lp.type = 'lowpass';
  lp.frequency.value = f * 5;
  g.gain.setValueAtTime(0.0001, s);
  g.gain.linearRampToValueAtTime(vol, s + 0.02);
  g.gain.setValueAtTime(vol, s + Math.max(0.03, dur - 0.06));
  g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
  o.connect(lp).connect(g).connect(e.bus);
  o.start(s);
  o.stop(s + dur + 0.02);
}

let combo = 0;
let comboAt = -10;

export const SFX_RECIPES: Record<SfxName, Recipe> = {
  click: (e, t, k) => tone(e, t, 900, 700, 0.05, 'square', 0.12 * k),
  back: (e, t, k) => tone(e, t, 600, 380, 0.07, 'square', 0.12 * k),
  count: (e, t, k) => tone(e, t, 440, 440, 0.18, 'square', 0.2 * k),
  go: (e, t, k) => {
    tone(e, t, 880, 880, 0.4, 'square', 0.2 * k);
    tone(e, t, 1320, 1320, 0.4, 'triangle', 0.14 * k);
  },
  orb: (e, t, k) => {
    if (t - comboAt > 1.5) combo = 0;
    comboAt = t;
    const f = hz(PENTA[Math.min(combo, PENTA.length - 1)]!);
    combo++;
    tone(e, t, f, f * 1.01, 0.14, 'triangle', 0.22 * k);
    tone(e, t, f * 2, f * 2, 0.08, 'sine', 0.08 * k);
  },
  prism: (e, t, k) => {
    [0, 4, 7, 12, 16].forEach((s, i) => tone(e, t, hz(s + 3), hz(s + 3), 0.22, 'triangle', 0.18 * k, i * 0.05));
    burst(e, t, 0.3, 'highpass', 5000, 8000, 0.05 * k);
  },
  // a soft "whoomp": a low sine thump plus a low-passed whoosh. No sawtooth sweep (it sounded like revving).
  boost: (e, t, k) => {
    tone(e, t, 110, 55, 0.28, 'sine', 0.22 * k);
    burst(e, t, 0.55, 'lowpass', 350, 1600, 0.16 * k);
  },
  bump: (e, t, k) => {
    tone(e, t, 150, 55, 0.14, 'sine', 0.4 * k);
    burst(e, t, 0.1, 'lowpass', 1500, 300, 0.25 * k);
  },
  pass: (e, t, k) => burst(e, t, 0.16, 'bandpass', 3000, 900, 0.14 * k),
  lap: (e, t, k) => {
    tone(e, t, 660, 660, 0.12, 'square', 0.16 * k);
    tone(e, t, 990, 990, 0.2, 'square', 0.16 * k, 0.11);
  },
  finish: (e, t, k) => {
    [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => {
      tone(e, t, hz(s - 3), hz(s - 3), 0.22, 'square', 0.14 * k, i * 0.1);
      tone(e, t, hz(s + 9), hz(s + 9), 0.22, 'triangle', 0.1 * k, i * 0.1);
    });
  },
  star: (e, t, k) => {
    tone(e, t, hz(12), hz(12), 0.18, 'triangle', 0.2 * k);
    tone(e, t, hz(19), hz(19), 0.3, 'triangle', 0.2 * k, 0.1);
  },
  unlock: (e, t, k) => {
    [0, 5, 9, 12, 17].forEach((s, i) => tone(e, t, hz(s), hz(s), 0.16, 'square', 0.13 * k, i * 0.07));
    tone(e, t, hz(24), hz(24), 0.4, 'triangle', 0.14 * k, 0.4);
  },
  link: (e, t, k) => {
    tone(e, t, hz(7), hz(7), 0.12, 'triangle', 0.18 * k);
    tone(e, t, hz(14), hz(14), 0.2, 'triangle', 0.18 * k, 0.08);
  },
  join: (e, t, k) => {
    tone(e, t, hz(0), hz(0), 0.1, 'triangle', 0.18 * k);
    tone(e, t, hz(7), hz(7), 0.16, 'triangle', 0.18 * k, 0.09);
  },
  leave: (e, t, k) => {
    tone(e, t, hz(7), hz(7), 0.1, 'triangle', 0.16 * k);
    tone(e, t, hz(0), hz(0), 0.18, 'triangle', 0.16 * k, 0.09);
  },
  // Two-tone car horn (a major third apart). The pitch drifts a little per car index; the van (index 2,
  // Daydream) honks a cheerful rising toot-toot instead of one long note.
  horn: (e, t, k, v) => {
    const car = Math.max(0, Math.min(9, Math.round(v)));
    const p = Math.pow(2, ((car - 4.5) * 0.4) / 12);
    const lo = 392 * p;
    const hi = lo * 1.26;
    if (car === 2) {
      for (let i = 0; i < 2; i++) {
        const up = i === 1 ? 1.122 : 1;
        hornVoice(e, t + i * 0.2, lo * up, 0.16, 0.11 * k);
        hornVoice(e, t + i * 0.2, hi * up, 0.16, 0.09 * k);
      }
    } else {
      hornVoice(e, t, lo, 0.42, 0.11 * k);
      hornVoice(e, t, hi, 0.42, 0.09 * k);
    }
  },
  // Short pop for the four reactions; pitch by reaction kind.
  pop: (e, t, k, v) => {
    const p = [1, 0.9, 1, 1.12, 1.25][Math.max(0, Math.min(4, Math.round(v)))] ?? 1;
    tone(e, t, 720 * p, 240 * p, 0.09, 'sine', 0.3 * k);
    burst(e, t, 0.04, 'highpass', 3500, 3500, 0.07 * k);
  },
};

export const SFX_NAMES = Object.keys(SFX_RECIPES) as SfxName[];

export function playSfxRecipe(e: SfxEnv, name: SfxName, intensity: number, variant = 0): void {
  const r = SFX_RECIPES[name];
  if (!r) return;
  r(e, e.ctx.currentTime + 0.005, Math.min(1.5, Math.max(0.1, intensity)), Number.isFinite(variant) ? variant : 0);
}
