// Procedural music (PLAN 5.6): the fallback when a file fails to load and the "box" source.
// Two keys, 84 bpm in 3/4 (eight-note steps, six per bar), a minor key with a raised 6th, a soft
// celesta-like lead, a bass on beat 1 and no drums.
import { hash32, mulberry32 } from '../shared/rng';

export type MusicKey = 'lobby' | 'journey';

export interface MusicEnv {
  ctx: AudioContext;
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

/** Emits each step once, slightly ahead of the audio clock, however jittery the timer is. */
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

export interface KeyDef {
  bpm: number;
  /** MIDI note of the tonic in the bass register. */
  root: number;
  /** Scale steps from the tonic (minor with a raised 6th: index 5 is 9 semitones). */
  scale: number[];
  /** Scale degree of the chord root for each of the four bars of a phrase. */
  progression: number[];
}

/** Minor with a raised 6th (the melodic minor ascending shape). */
export const MINOR_RAISED_SIXTH = [0, 2, 3, 5, 7, 9, 11];

export const MUSIC_KEYS: Record<MusicKey, KeyDef> = {
  lobby: { bpm: 84, root: 57, scale: MINOR_RAISED_SIXTH, progression: [0, 3, 4, 0] },
  journey: { bpm: 84, root: 50, scale: MINOR_RAISED_SIXTH, progression: [0, 5, 3, 4] },
};

/** Eight bars (48 steps) per loop; two four-bar phrases with their own lead lines. */
export const BARS = 8;
export const STEPS_PER_BAR = 6;
export const LOOP_STEPS = BARS * STEPS_PER_BAR;

export interface Composition {
  def: KeyDef;
  /** [phrase 0..1][bar in phrase 0..3][step 0..5] scale degree of the lead, or -1 for a rest. */
  lead: number[][][];
}

const hashKey = (key: string): number => hash32(...Array.from(key, (c) => c.charCodeAt(0)));

export function compose(key: MusicKey): Composition {
  const def = MUSIC_KEYS[key];
  const rng = mulberry32(hashKey('music:' + key));
  const pick = (n: number): number => Math.floor(rng() * n);
  const lead: number[][][] = [];
  for (let phrase = 0; phrase < 2; phrase++) {
    const bars: number[][] = [];
    for (let bar = 0; bar < 4; bar++) {
      const root = def.progression[bar]!;
      const steps: number[] = [];
      for (let s = 0; s < STEPS_PER_BAR; s++) {
        if (rng() < 0.25) {
          steps.push(-1);
          continue;
        }
        const chordTone = [0, 2, 4][pick(3)]!;
        // Passing notes (2nd, 4th, 6th, 7th above the root) keep the line moving between chord tones.
        const passing = [1, 3, 5, 6][pick(4)]!;
        steps.push(root + (rng() < 0.7 ? chordTone : passing));
      }
      // Phrase B ends higher, so the loop does not feel like a copy.
      if (phrase === 1 && bar === 3) steps[STEPS_PER_BAR - 1] = root + 7;
      bars.push(steps);
    }
    lead.push(bars);
  }
  return { def, lead };
}

/** Scale degree to MIDI note. Degrees beyond the scale length wrap into the next octave. */
export function degreeMidi(def: KeyDef, deg: number): number {
  const n = def.scale.length;
  const oct = Math.floor(deg / n);
  return def.root + 12 * oct + def.scale[((deg % n) + n) % n]!;
}

/** What plays on one global step. Pure, for tests. */
export interface StepPlan {
  bar: number; // 0..7 within the loop
  phrase: number; // 0..1
  bassMidi: number | null; // beat 1 of each bar
  leadMidi: number | null;
}

export function planStep(c: Composition, step: number): StepPlan {
  const bar = Math.floor(step / STEPS_PER_BAR) % BARS;
  const s = step % STEPS_PER_BAR;
  const phrase = bar >> 2;
  const inPhrase = bar & 3;
  const def = c.def;
  const deg = c.lead[phrase]![inPhrase]![s]!;
  return {
    bar,
    phrase,
    bassMidi: s === 0 ? degreeMidi(def, def.progression[inPhrase]!) - 12 : null,
    leadMidi: deg >= 0 ? degreeMidi(def, deg) + 12 : null,
  };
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
      tg.gain.setTargetAtTime(1, ctx.currentTime, 0.4);
      tg.connect(env.bus);
      const bassLp = ctx.createBiquadFilter();
      bassLp.type = 'lowpass';
      bassLp.frequency.value = 500;
      bassLp.connect(tg);
      const leadLp = ctx.createBiquadFilter();
      leadLp.type = 'lowpass';
      leadLp.frequency.value = 3200;
      leadLp.connect(tg);

      const stepDur = 60 / def.bpm / 2; // eighth notes

      const voice = (type: OscillatorType, f: number, t: number, dur: number, vol: number, dest: AudioNode): void => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = type;
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(dest);
        o.start(t);
        o.stop(t + dur + 0.03);
      };

      const onStep = (step: number, t: number): void => {
        const p = planStep(comp, step);
        if (p.bassMidi !== null) voice('sine', mtof(p.bassMidi), t, stepDur * 2.6, 0.22, bassLp);
        if (p.leadMidi !== null) {
          // celesta-like: a sine with a quiet octave-up triangle, short decay
          voice('sine', mtof(p.leadMidi), t, stepDur * 1.4, 0.1, leadLp);
          voice('triangle', mtof(p.leadMidi) * 2, t, stepDur * 0.7, 0.025, leadLp);
        }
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
