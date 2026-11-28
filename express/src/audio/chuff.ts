// Steam-engine chuffs (PLAN 5.6). A voice is a look-ahead scheduler (the pattern of music.ts) that
// schedules one noise puff per beat. Rate = 1.5 + 6.5 * speedFrac puffs per second; below
// speedFrac 0.03 there are none; every 4th puff is accented (30% louder, 15% lower).
// A far voice (the opponent's train) is quieter and low-passed by the bus it is given.

export const CHUFF_MIN_SPEED = 0.03;
export const CHUFF_MAX_VOICES = 2;
export const CHUFF_LOOKAHEAD = 0.12;
export const CHUFF_TICK_MS = 25;
const NEAR_PEAK = 0.5;
const FAR_PEAK = 0.15;
const ACCENT_GAIN = 1.3;
const ACCENT_FREQ = 0.85;
const BAND_HI = 520;
const BAND_LO = 220;
const PUFF_SEC = 0.09;
const STOP_RAMP_SEC = 0.05;
const STOP_SILENCE_SEC = 0.15;

/** Puffs per second for a speed fraction (0..1). Zero below the minimum speed. */
export function chuffRate(speedFrac: number): number {
  const s = Number.isFinite(speedFrac) ? Math.min(1, Math.max(0, speedFrac)) : 0;
  return s < CHUFF_MIN_SPEED ? 0 : 1.5 + 6.5 * s;
}

export interface ChuffEnv {
  ctx: AudioContext;
  noise: AudioBuffer;
  /** Bus for near voices. */
  near: AudioNode;
  /** Bus for far voices (already low-passed by the owner). */
  far: AudioNode;
  setInterval?: (fn: () => void, ms: number) => unknown;
  clearInterval?: (h: unknown) => void;
  /** Runs `fn` after `ms`, used to disconnect a stopped voice. */
  later?: (fn: () => void, ms: number) => void;
  /** Called for every voice start and stop, so the owner can duck the music and log. */
  onVoice?: (phase: 'start' | 'stop', far: boolean) => void;
  /** Called for every puff at its scheduled time. Tests use it to count. */
  onPuff?: (t: number, accent: boolean, far: boolean) => void;
}

export interface ChuffApi {
  /** Starts a voice and returns its id. A third voice steals the oldest. */
  start(o?: { far?: boolean }): number;
  setSpeed(id: number, speedFrac: number): void;
  /** Silences the voice within CHUFF_LOOKAHEAD + 0.05 s and forgets it. Unknown ids are ignored. */
  stop(id: number): void;
  /** Voices currently sounding. */
  readonly live: number;
}

interface Voice {
  id: number;
  far: boolean;
  speed: number;
  next: number;
  count: number;
  out: GainNode;
  timer: unknown;
}

export function createChuff(env: ChuffEnv): ChuffApi {
  const { ctx } = env;
  const setI = env.setInterval ?? ((fn: () => void, ms: number) => setInterval(fn, ms));
  const clearI = env.clearInterval ?? ((h: unknown) => clearInterval(h as ReturnType<typeof setInterval>));
  const later = env.later ?? ((fn: () => void, ms: number) => void setTimeout(fn, ms));
  const voices = new Map<number, Voice>();
  let seq = 0;

  function puff(v: Voice, t: number, accent: boolean): void {
    const src = ctx.createBufferSource();
    src.buffer = env.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    const k = accent ? ACCENT_FREQ : 1;
    bp.frequency.setValueAtTime(BAND_HI * k, t);
    bp.frequency.exponentialRampToValueAtTime(BAND_LO * k, t + PUFF_SEC);
    const peak = (v.far ? FAR_PEAK : NEAR_PEAK) * (accent ? ACCENT_GAIN : 1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + PUFF_SEC);
    src.connect(bp).connect(g).connect(v.out);
    src.start(t, (v.count * 0.137) % 0.5);
    src.stop(t + PUFF_SEC + 0.02);
  }

  /** Look-ahead: every puff inside the next CHUFF_LOOKAHEAD seconds is scheduled on the audio clock. */
  function tick(v: Voice): void {
    const now = ctx.currentTime;
    if (v.next < now - 0.5) v.next = now + 0.05; // after a stall, restart instead of bursting
    while (v.next < now + CHUFF_LOOKAHEAD) {
      const rate = chuffRate(v.speed);
      if (rate === 0) {
        v.next = now + CHUFF_LOOKAHEAD;
        break;
      }
      const accent = v.count % 4 === 0;
      puff(v, v.next, accent);
      env.onPuff?.(v.next, accent, v.far);
      v.count++;
      v.next += 1 / rate;
    }
  }

  function liveVoices(): Voice[] {
    return [...voices.values()].sort((a, b) => a.id - b.id);
  }

  function silence(v: Voice): void {
    clearI(v.timer);
    voices.delete(v.id);
    const now = ctx.currentTime;
    v.out.gain.cancelScheduledValues(now);
    v.out.gain.setValueAtTime(1, now);
    v.out.gain.linearRampToValueAtTime(0, now + STOP_RAMP_SEC);
    later(() => {
      try {
        v.out.disconnect();
      } catch {
        /* already gone */
      }
    }, STOP_SILENCE_SEC * 1000);
    env.onVoice?.('stop', v.far);
  }

  return {
    start(o) {
      while (voices.size >= CHUFF_MAX_VOICES) {
        const oldest = liveVoices()[0];
        if (!oldest) break;
        silence(oldest);
      }
      const id = ++seq;
      const out = ctx.createGain();
      const far = !!o?.far;
      out.connect(far ? env.far : env.near);
      const v: Voice = { id, far, speed: 0, next: ctx.currentTime + 0.06, count: 0, out, timer: null };
      voices.set(id, v);
      v.timer = setI(() => tick(v), CHUFF_TICK_MS);
      env.onVoice?.('start', far);
      tick(v);
      return id;
    },
    setSpeed(id, speedFrac) {
      const v = voices.get(id);
      if (!v) return;
      v.speed = Number.isFinite(speedFrac) ? Math.min(1, Math.max(0, speedFrac)) : 0;
    },
    stop(id) {
      const v = voices.get(id);
      if (v) silence(v);
    },
    get live() {
      return voices.size;
    },
  };
}
