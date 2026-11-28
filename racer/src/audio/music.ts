import type { RegionId } from '../shared/types';
import { hashString, mulberry32, type Rng } from '../shared/rng';

export type MusicKey = RegionId | 'menu' | 'results';

export interface MusicEnv {
  ctx: AudioContext;
  noise: AudioBuffer;
  bus: AudioNode;
}

// ---- scheduler (pure, drivable with a fake clock) ----

export interface SchedulerOpts {
  now: () => number;
  stepDur: number;
  onStep: (step: number, time: number) => void;
  lookahead?: number;
  intervalMs?: number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (h: unknown) => void;
}

export interface Scheduler {
  start(): void;
  stop(): void;
  tick(): void;
  readonly running: boolean;
  readonly step: number;
}

export function createScheduler(o: SchedulerOpts): Scheduler {
  const lookahead = o.lookahead ?? 0.12;
  const intervalMs = o.intervalMs ?? 25;
  const setT = o.setTimer ?? ((fn, ms) => setInterval(fn, ms));
  const clearT = o.clearTimer ?? ((h) => clearInterval(h as ReturnType<typeof setInterval>));
  let handle: unknown = null;
  let next = 0;
  let step = 0;
  const s: Scheduler = {
    get running() {
      return handle !== null;
    },
    get step() {
      return step;
    },
    tick() {
      const now = o.now();
      // After a long stall (hidden tab) restart the clock instead of bursting.
      if (next < now - 0.5) next = now + 0.05;
      while (next < now + lookahead) {
        o.onStep(step, next);
        step++;
        next += o.stepDur;
      }
    },
    start() {
      if (handle !== null) return;
      next = o.now() + 0.06;
      step = 0;
      handle = setT(() => s.tick(), intervalMs);
      s.tick();
    },
    stop() {
      if (handle === null) return;
      clearT(handle);
      handle = null;
    },
  };
  return s;
}

// ---- composition data ----

interface KeyDef {
  bpm: number;
  root: number; // midi
  scale: number[];
  kick: 'four' | 'half' | 'none';
  bassDensity: number;
  arpDensity: number;
  arpWave: OscillatorType;
  bassWave: OscillatorType;
  hatDensity: number;
  level: number;
}

const SCALES = {
  dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  minorPent: [0, 3, 5, 7, 10],
};

export const MUSIC_KEYS: Record<MusicKey, KeyDef> = {
  menu: { bpm: 96, root: 45, scale: SCALES.dorian, kick: 'half', bassDensity: 0.45, arpDensity: 0.5, arpWave: 'triangle', bassWave: 'sawtooth', hatDensity: 0.4, level: 0.9 },
  results: { bpm: 100, root: 48, scale: SCALES.lydian, kick: 'half', bassDensity: 0.4, arpDensity: 0.55, arpWave: 'triangle', bassWave: 'sawtooth', hatDensity: 0.3, level: 0.9 },
  saltglass: { bpm: 112, root: 50, scale: SCALES.mixolydian, kick: 'four', bassDensity: 0.55, arpDensity: 0.6, arpWave: 'square', bassWave: 'sawtooth', hatDensity: 0.6, level: 1 },
  pinewake: { bpm: 104, root: 43, scale: SCALES.dorian, kick: 'four', bassDensity: 0.5, arpDensity: 0.5, arpWave: 'triangle', bassWave: 'sawtooth', hatDensity: 0.5, level: 1 },
  ochre: { bpm: 124, root: 40, scale: SCALES.phrygian, kick: 'four', bassDensity: 0.65, arpDensity: 0.55, arpWave: 'square', bassWave: 'square', hatDensity: 0.65, level: 1 },
  neonhaven: { bpm: 118, root: 42, scale: SCALES.aeolian, kick: 'four', bassDensity: 0.7, arpDensity: 0.7, arpWave: 'sawtooth', bassWave: 'sawtooth', hatDensity: 0.75, level: 1 },
  frostfell: { bpm: 108, root: 47, scale: SCALES.minorPent, kick: 'four', bassDensity: 0.4, arpDensity: 0.45, arpWave: 'triangle', bassWave: 'triangle', hatDensity: 0.35, level: 1 },
  afterglow: { bpm: 132, root: 45, scale: SCALES.harmonicMinor, kick: 'four', bassDensity: 0.75, arpDensity: 0.75, arpWave: 'sawtooth', bassWave: 'sawtooth', hatDensity: 0.8, level: 1 },
};

export interface Composition {
  def: KeyDef;
  progressions: number[][]; // 3 variants of 4 scale degrees
  bass: { hit: boolean; oct: boolean }[][]; // 2 variants x 16
  arp: number[][]; // 2 variants x 16 (chord tone index, -1 rest)
  hat: number[][]; // 2 variants x 16 velocity
}

export function compose(key: MusicKey): Composition {
  const def = MUSIC_KEYS[key];
  const rng: Rng = mulberry32(hashString('music:' + key));
  const n = def.scale.length;
  const progressions: number[][] = [];
  const starts = [0, 0, 0];
  for (let v = 0; v < 3; v++) {
    const p = [starts[v]!];
    for (let i = 1; i < 4; i++) p.push(rng.int(n));
    progressions.push(p);
  }
  const bass = [0, 1].map(() =>
    Array.from({ length: 16 }, (_, i) => ({
      hit: i === 0 || (i % 2 === 0 ? rng.next() < def.bassDensity + 0.3 : rng.next() < def.bassDensity * 0.45),
      oct: i % 4 !== 0 && rng.next() < 0.3,
    })),
  );
  const arp = [0, 1].map(() => {
    const pat: number[] = [];
    let idx = 0;
    for (let i = 0; i < 16; i++) {
      if (rng.next() < def.arpDensity) {
        idx = rng.next() < 0.7 ? (idx + 1) % 6 : rng.int(6);
        pat.push(idx);
      } else pat.push(-1);
    }
    return pat;
  });
  const hat = [0, 1].map(() =>
    Array.from({ length: 16 }, (_, i) => (i % 4 === 2 ? 1 : rng.next() < def.hatDensity * (i % 2 ? 0.45 : 0.7) ? 0.45 : 0)),
  );
  return { def, progressions, bass, arp, hat };
}

export function degreeMidi(def: KeyDef, deg: number): number {
  const n = def.scale.length;
  const oct = Math.floor(deg / n);
  return def.root + 12 * oct + def.scale[((deg % n) + n) % n]!;
}

/** What plays on one global step. Pure, for tests. */
export interface StepPlan {
  chord: number[]; // 3 degrees
  bar: number; // 0..7
  section: number; // 0..3
  bassMidi: number | null;
  arpMidi: number | null;
  kick: boolean;
  hat: number;
  snare: boolean;
  padStart: boolean;
}

export function planStep(c: Composition, step: number): StepPlan {
  const s16 = step % 16;
  const bar = Math.floor(step / 16) % 8;
  const section = Math.floor(step / 128) % 4;
  const variant = section % 2;
  const prog = c.progressions[section === 3 ? 2 : section === 2 ? 1 : 0]!;
  const rootDeg = prog[Math.floor(bar / 2) % 4]!;
  const chord = [rootDeg, rootDeg + 2, rootDeg + 4];
  const breakdown = section === 3 && bar < 4;
  const intro = section === 0 && bar < 2;
  const fill = bar === 7;
  const def = c.def;

  const b = c.bass[variant]![s16]!;
  const bassOn = b.hit && !breakdown && !(fill && s16 >= 14);
  const bassMidi = bassOn ? degreeMidi(def, rootDeg) + (b.oct ? 12 : 0) : null;

  const tones = [chord[0]!, chord[1]!, chord[2]!, chord[0]! + def.scale.length, chord[1]! + def.scale.length, chord[2]! + def.scale.length];
  const a = c.arp[variant]![s16]!;
  const arpOn = a >= 0 && !intro && (section !== 0 || bar >= 4 || s16 % 2 === 0);
  const arpMidi = arpOn ? degreeMidi(def, tones[a]!) + 12 : null;

  let kick = false;
  if (!breakdown && !intro) kick = def.kick === 'four' ? s16 % 4 === 0 : def.kick === 'half' ? s16 === 0 || s16 === 8 : false;
  if (fill && s16 >= 12) kick = false;
  let hat = c.hat[variant]![s16]!;
  if (section === 0 && bar < 2) hat = 0;
  if (fill && s16 >= 8) hat = s16 >= 12 ? 0.8 : 0.5;
  const snare = (s16 === 4 || s16 === 12) && !breakdown && !intro && def.kick !== 'half' ? true : fill && s16 >= 14;
  return { chord, bar, section, bassMidi, arpMidi, kick, hat, snare, padStart: s16 === 0 && bar % 2 === 0 };
}

// ---- playback ----

export interface Music {
  play(key: MusicKey): void;
  stop(fadeMs?: number): void;
  readonly key: MusicKey | null;
  readonly playing: boolean;
}

const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

export function createMusic(env: MusicEnv): Music {
  const { ctx } = env;
  let key: MusicKey | null = null;
  let sched: Scheduler | null = null;
  let trackGain: GainNode | null = null;
  let stopTimer: ReturnType<typeof setTimeout> | null = null;

  function fadeOutAndKill(g: GainNode, s: Scheduler | null, ms: number): void {
    const now = ctx.currentTime;
    g.gain.cancelScheduledValues(now);
    g.gain.setTargetAtTime(0, now, Math.max(0.01, ms / 3000));
    // Scheduler stops immediately: notes already queued play out under the fade.
    s?.stop();
    setTimeout(() => {
      try {
        g.disconnect();
      } catch {
        /* ignore */
      }
    }, ms + 400);
  }

  function halt(ms: number): void {
    if (stopTimer) clearTimeout(stopTimer);
    stopTimer = null;
    if (trackGain) fadeOutAndKill(trackGain, sched, ms);
    sched = null;
    trackGain = null;
    key = null;
  }

  return {
    get key() {
      return key;
    },
    get playing() {
      return sched !== null && sched.running;
    },
    play(k) {
      if (key === k && sched?.running) return;
      if (trackGain) halt(900);
      const comp = compose(k);
      const def = comp.def;
      const tg = ctx.createGain();
      tg.gain.value = 0;
      tg.gain.setTargetAtTime(def.level, ctx.currentTime, 0.4);
      tg.connect(env.bus);
      // Shared per-track filters (voices only add an oscillator and a gain).
      const bassLp = ctx.createBiquadFilter();
      bassLp.type = 'lowpass';
      bassLp.frequency.value = 650;
      bassLp.Q.value = 2;
      const bassHp = ctx.createBiquadFilter();
      bassHp.type = 'highpass';
      bassHp.frequency.value = 60;
      bassLp.connect(bassHp).connect(tg);
      const arpLp = ctx.createBiquadFilter();
      arpLp.type = 'lowpass';
      arpLp.frequency.value = 3200;
      arpLp.connect(tg);
      const padLp = ctx.createBiquadFilter();
      padLp.type = 'lowpass';
      padLp.frequency.value = 1100;
      padLp.connect(tg);
      const hatHp = ctx.createBiquadFilter();
      hatHp.type = 'highpass';
      hatHp.frequency.value = 7000;
      hatHp.connect(tg);
      const snLp = ctx.createBiquadFilter();
      snLp.type = 'bandpass';
      snLp.frequency.value = 1800;
      snLp.connect(tg);

      const stepDur = 60 / def.bpm / 4;

      const voice = (type: OscillatorType, f: number, t: number, dur: number, vol: number, dest: AudioNode, det = 0): void => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = type;
        o.frequency.value = f;
        o.detune.value = det;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(dest);
        o.start(t);
        o.stop(t + dur + 0.03);
      };
      const noise = (t: number, dur: number, vol: number, dest: AudioNode): void => {
        const s = ctx.createBufferSource();
        const g = ctx.createGain();
        s.buffer = env.noise;
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(g).connect(dest);
        s.start(t, ((t * 7) % 0.5));
        s.stop(t + dur + 0.02);
      };

      const onStep = (step: number, t: number): void => {
        const p = planStep(comp, step);
        if (p.padStart) {
          const dur = stepDur * 32;
          for (const d of p.chord) {
            const f = mtof(degreeMidi(def, d) + 12);
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = 'sawtooth';
            o.frequency.value = f;
            o.detune.value = (d % 3 - 1) * 8;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(0.045, t + dur * 0.35);
            g.gain.linearRampToValueAtTime(0.0001, t + dur);
            o.connect(g).connect(padLp);
            o.start(t);
            o.stop(t + dur + 0.05);
          }
        }
        if (p.bassMidi !== null) voice(def.bassWave, mtof(p.bassMidi), t, stepDur * 1.7, 0.22, bassLp);
        if (p.arpMidi !== null) voice(def.arpWave, mtof(p.arpMidi), t, stepDur * 1.4, 0.07, arpLp, step % 3 === 0 ? 6 : -6);
        if (p.kick) {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(160, t);
          o.frequency.exponentialRampToValueAtTime(70, t + 0.1);
          g.gain.setValueAtTime(0.3, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
          o.connect(g).connect(tg);
          o.start(t);
          o.stop(t + 0.2);
        }
        if (p.hat > 0) noise(t, 0.04, 0.09 * p.hat, hatHp);
        if (p.snare) noise(t, 0.12, 0.12, snLp);
      };

      key = k;
      trackGain = tg;
      sched = createScheduler({ now: () => ctx.currentTime, stepDur, onStep });
      sched.start();
    },
    stop(fadeMs = 600) {
      if (trackGain) halt(Math.max(30, fadeMs));
    },
  };
}
