// One-shot sound effects (PLAN 5.6 table). Each recipe builds short WebAudio nodes and stops every
// source it starts. `e.rand` is injectable so tests are deterministic; the game never calls it.
import type { SfxName, SfxName1 } from './index';
import { SFX_RECIPES2 } from './sfx2';

export interface SfxEnv {
  ctx: AudioContext;
  noise: AudioBuffer;
  bus: AudioNode;
  rand: () => number;
}

/** `k` is the intensity, already clamped to 0.1..1.5. */
type Recipe = (e: SfxEnv, t: number, k: number) => void;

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
  src.start(s, e.rand() * 0.5);
  src.stop(s + dur + 0.02);
}

/** One whistle blow: two tones (triangle plus a soft 3rd harmonic) through a band-pass, scooping up 4% in 80 ms, with a breath of noise. */
function blow(e: SfxEnv, t: number, dur: number, k: number): void {
  const bp = e.ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1400;
  bp.Q.value = 0.8;
  const g = e.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.16 * k, t + 0.03);
  g.gain.setValueAtTime(0.16 * k, t + Math.max(0.04, dur - 0.05));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  bp.connect(g).connect(e.bus);
  for (const f of [740, 932]) {
    const o = e.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f * 0.96, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
    o.connect(bp);
    o.start(t);
    o.stop(t + dur + 0.02);
    const h = e.ctx.createOscillator();
    h.type = 'sine';
    h.frequency.setValueAtTime(f * 3 * 0.96, t);
    h.frequency.exponentialRampToValueAtTime(f * 3, t + 0.08);
    const hg = e.ctx.createGain();
    hg.gain.value = 0.25;
    h.connect(hg).connect(bp);
    h.start(t);
    h.stop(t + dur + 0.02);
  }
  burst(e, t, dur, 'highpass', 3000, 3000, 0.03 * k);
}

/** Wood creak: sawtooth 110 to 70 Hz through a low-pass that wobbles slowly, then a thud. */
function creak(e: SfxEnv, t: number, k: number): void {
  const o = e.ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(70, t + 0.4);
  const lp = e.ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 400;
  lp.Q.value = 2;
  const lfo = e.ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 2.5;
  const lfoGain = e.ctx.createGain();
  lfoGain.gain.value = 150;
  lfo.connect(lfoGain).connect(lp.frequency);
  const g = e.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.12 * k, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  o.connect(lp).connect(g).connect(e.bus);
  o.start(t);
  o.stop(t + 0.42);
  lfo.start(t);
  lfo.stop(t + 0.42);
  tone(e, t, 80, 40, 0.15, 'sine', 0.25 * k, 0.3);
}

/** Station bell: partials at 1320, 1980 and 2640 Hz, 700 ms decay, struck twice 180 ms apart. */
const bell: Recipe = (e, t, k) => {
  for (const delay of [0, 0.18]) {
    tone(e, t, 1320, 1320, 0.7, 'sine', 0.2 * k, delay);
    tone(e, t, 1980, 1980, 0.7, 'sine', 0.12 * k, delay);
    tone(e, t, 2640, 2640, 0.7, 'sine', 0.06 * k, delay);
  }
};

export const SFX_RECIPES: Record<SfxName1, Recipe> = {
  click: (e, t, k) => tone(e, t, 900, 700, 0.05, 'square', 0.12 * k),
  back: (e, t, k) => tone(e, t, 600, 380, 0.07, 'square', 0.12 * k),
  undo: (e, t, k) => tone(e, t, 520, 340, 0.09, 'triangle', 0.14 * k),
  done: (e, t, k) => {
    tone(e, t, 784, 784, 0.12, 'triangle', 0.16 * k);
    tone(e, t, 1047, 1047, 0.2, 'triangle', 0.16 * k, 0.09);
  },
  invalid: (e, t, k) => {
    tone(e, t, 170, 110, 0.18, 'square', 0.13 * k);
    tone(e, t, 170, 110, 0.18, 'square', 0.13 * k, 0.2);
  },
  // Dice: 4 or 5 low-passed clicks 40 to 90 ms apart, then a soft wooden thump.
  dice: (e, t, k) => {
    const clicks = 4 + (e.rand() < 0.5 ? 0 : 1);
    let at = 0;
    for (let i = 0; i < clicks; i++) {
      burst(e, t, 0.025, 'lowpass', 2500, 2500, 0.2 * k, at);
      at += 0.04 + e.rand() * 0.05;
    }
    tone(e, t, 120, 60, 0.12, 'sine', 0.3 * k, 0.02);
  },
  // Three short band-passed noise scratches, 60 ms apart, each at a random pitch.
  scribble: (e, t, k) => {
    for (let i = 0; i < 3; i++) {
      const f = 2000 + e.rand() * 2000;
      burst(e, t, 0.05, 'bandpass', f, f * 0.9, 0.12 * k, i * 0.06);
    }
  },
  whistle: (e, t, k) => {
    blow(e, t, 0.45, k);
    blow(e, t + 0.53, 0.18, k);
  },
  bell,
  // Delivery chime: sine arpeggio C6, E6, G6, 70 ms apart.
  chime: (e, t, k) => {
    [1047, 1319, 1568].forEach((f, i) => tone(e, t, f, f, 0.3, 'sine', 0.16 * k, i * 0.07));
  },
  // The single top note of the chime, 60 ms.
  tick: (e, t, k) => tone(e, t, 1568, 1568, 0.06, 'sine', 0.14 * k),
  // Order fanfare: brass-like triangle G4 C5 E5 G5 (100 ms each), a held C6, the chime on top.
  fanfare: (e, t, k) => {
    [392, 523, 659, 784].forEach((f, i) => tone(e, t, f, f, 0.1, 'triangle', 0.14 * k, i * 0.1));
    tone(e, t, 1047, 1047, 0.4, 'triangle', 0.14 * k, 0.4);
    [1319, 1568].forEach((f, i) => tone(e, t, f, f, 0.25, 'sine', 0.1 * k, 0.4 + i * 0.07));
  },
  // Downward filtered-noise whoosh (500 ms) with a soft sine sweep 600 to 200 Hz.
  floo: (e, t, k) => {
    burst(e, t, 0.5, 'lowpass', 2400, 400, 0.25 * k);
    tone(e, t, 600, 200, 0.5, 'sine', 0.08 * k);
  },
  willow: (e, t, k) => creak(e, t, k),
  coin: (e, t, k) => {
    tone(e, t, 988, 988, 0.1, 'sine', 0.18 * k);
    tone(e, t, 1319, 1319, 0.2, 'sine', 0.16 * k, 0.08);
  },
  win: (e, t, k) => {
    [523, 659, 784, 1047].forEach((f, i) => tone(e, t, f, f, 0.25, 'triangle', 0.16 * k, i * 0.1));
  },
  lose: (e, t, k) => {
    [330, 262, 220].forEach((f, i) => tone(e, t, f, f, 0.25, 'triangle', 0.14 * k, i * 0.18));
  },
  join: (e, t, k) => {
    tone(e, t, 523, 523, 0.1, 'triangle', 0.16 * k);
    tone(e, t, 784, 784, 0.16, 'triangle', 0.16 * k, 0.09);
  },
  leave: (e, t, k) => {
    tone(e, t, 784, 784, 0.1, 'triangle', 0.16 * k);
    tone(e, t, 523, 523, 0.18, 'triangle', 0.16 * k, 0.09);
  },
};

/** The 19 names of v1 (pinned by the v1 audio test). The night names are `SFX_NAMES2` in sfx2.ts. */
export const SFX_NAMES = Object.keys(SFX_RECIPES) as SfxName1[];

/** Plays one recipe on the bus, a few milliseconds ahead so the first node is not clipped. */
export function playSfxRecipe(e: SfxEnv, name: SfxName, intensity: number): void {
  const r: Recipe | undefined = (SFX_RECIPES as Partial<Record<SfxName, Recipe>>)[name] ?? (SFX_RECIPES2 as Partial<Record<SfxName, Recipe>>)[name];
  if (!r) return;
  r(e, e.ctx.currentTime + 0.005, Math.min(1.5, Math.max(0.1, Number.isFinite(intensity) ? intensity : 1)));
}
