// One-shot sound effects of «Нічний рейс» (PLAN-V2 7.6). Kept apart from the v1 table (sfx.ts) because the v1 audio test pins
// that table at exactly 19 names; `playSfxRecipe` consults this table second. Each recipe stops every source it starts.
import type { SfxEnv } from './sfx';
import type { SfxName2 } from './index';

type Recipe = (e: SfxEnv, t: number, k: number) => void;

function tone(e: SfxEnv, t: number, f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0, bandpass = 0): void {
  const s = t + delay;
  const o = e.ctx.createOscillator();
  const g = e.ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, s);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, s + dur);
  g.gain.setValueAtTime(0.0001, s);
  g.gain.linearRampToValueAtTime(vol, s + 0.008);
  g.gain.setValueAtTime(vol, s + Math.max(0.01, dur - 0.03));
  g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
  if (bandpass > 0) {
    const bp = e.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = bandpass;
    bp.Q.value = 0.7;
    o.connect(bp).connect(g).connect(e.bus);
  } else {
    o.connect(g).connect(e.bus);
  }
  o.start(s);
  o.stop(s + dur + 0.02);
}

function burst(e: SfxEnv, t: number, dur: number, type: BiquadFilterType, f0: number, f1: number, vol: number, delay = 0, q = 1): void {
  const s = t + delay;
  const src = e.ctx.createBufferSource();
  src.buffer = e.noise;
  const f = e.ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(f0, s);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, s + dur);
  f.Q.value = q;
  const g = e.ctx.createGain();
  g.gain.setValueAtTime(0.0001, s);
  g.gain.linearRampToValueAtTime(vol, s + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
  src.connect(f).connect(g).connect(e.bus);
  src.start(s, e.rand() * 0.5);
  src.stop(s + dur + 0.02);
}

export const SFX_RECIPES2: Record<SfxName2, Recipe> = {
  // Two-tone bus horn: square-ish tones at 311 and 392 Hz through a band-pass, 160 ms, gap 70 ms, 260 ms.
  horn: (e, t, k) => {
    tone(e, t, 311, 311, 0.16, 'square', 0.1 * k, 0, 700);
    tone(e, t, 392, 392, 0.16, 'square', 0.1 * k, 0, 700);
    tone(e, t, 311, 311, 0.26, 'square', 0.1 * k, 0.23, 700);
    tone(e, t, 392, 392, 0.26, 'square', 0.1 * k, 0.23, 700);
  },
  // Short snare roll: 8 band-passed noise taps accelerating over 500 ms, then a low thump.
  drum: (e, t, k) => {
    let at = 0;
    let gap = 0.1;
    for (let i = 0; i < 8; i++) {
      burst(e, t, 0.04, 'bandpass', 1800 + e.rand() * 600, 1200, (0.1 + i * 0.012) * k, at, 0.9);
      at += gap;
      gap *= 0.78;
    }
    tone(e, t, 110, 55, 0.2, 'sine', 0.3 * k, 0.5);
  },
  // Wax stamp: a low sine thud (90 Hz, 120 ms) with a short noise slap.
  stamp: (e, t, k) => {
    tone(e, t, 90, 60, 0.12, 'sine', 0.34 * k);
    burst(e, t, 0.05, 'lowpass', 1800, 600, 0.16 * k);
  },
  // Buffer-stop bump: descending triangle 220 to 130 Hz, 140 ms.
  minus: (e, t, k) => tone(e, t, 220, 130, 0.14, 'triangle', 0.2 * k),
  // Envelope seal cracking: two noise ticks 50 ms apart and a soft upward chime.
  seal: (e, t, k) => {
    burst(e, t, 0.02, 'highpass', 3500, 3500, 0.2 * k);
    burst(e, t, 0.02, 'highpass', 3000, 3000, 0.18 * k, 0.05);
    tone(e, t, 880, 880, 0.25, 'sine', 0.12 * k, 0.1);
    tone(e, t, 1319, 1319, 0.3, 'sine', 0.1 * k, 0.17);
  },
};

export const SFX_NAMES2 = Object.keys(SFX_RECIPES2) as SfxName2[];
