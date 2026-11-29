// Night-bus engine hum (PLAN-V2 7.6), the second speed-driven voice next to the chuff (chuff.ts is the model).
// A voice is a continuous sawtooth at 55 + 45 * speedFrac Hz through a 420 Hz low-pass with a 6 Hz tremolo, plus soft
// tyre noise (band-pass 900 Hz, gain rising with speed). Silent below speedFrac 0.03. Near gain 0.35, far 0.1.
// At most 2 voices; a third start steals the oldest. Same interface as the chuff voice.

export const HUM_MIN_SPEED = 0.03;
export const HUM_MAX_VOICES = 2;
const NEAR_PEAK = 0.35;
const FAR_PEAK = 0.1;
const TYRE_SHARE = 0.55;
const SMOOTH_SEC = 0.06;
const STOP_RAMP_SEC = 0.05;
const STOP_SILENCE_SEC = 0.15;
const LP_HZ = 420;
const TYRE_HZ = 900;
const TREMOLO_HZ = 6;

/** Fundamental in Hz for a speed fraction (0..1). */
export function humFreq(speedFrac: number): number {
  const s = Number.isFinite(speedFrac) ? Math.min(1, Math.max(0, speedFrac)) : 0;
  return 55 + 45 * s;
}

export interface HumEnv {
  ctx: AudioContext;
  noise: AudioBuffer;
  /** Bus for near voices. */
  near: AudioNode;
  /** Bus for far voices (already low-passed by the owner). */
  far: AudioNode;
  /** Runs `fn` after `ms`, used to disconnect a stopped voice. */
  later?: (fn: () => void, ms: number) => void;
  /** Called for every voice start and stop, so the owner can duck the music and log. */
  onVoice?: (phase: 'start' | 'stop', far: boolean) => void;
}

export interface HumApi {
  /** Starts a voice and returns its id. A third voice steals the oldest. */
  start(o?: { far?: boolean }): number;
  setSpeed(id: number, speedFrac: number): void;
  /** Silences the voice within 150 ms and forgets it. Unknown ids are ignored. */
  stop(id: number): void;
  /** Voices currently sounding. */
  readonly live: number;
}

interface Voice {
  id: number;
  far: boolean;
  speed: number;
  out: GainNode;
  body: GainNode;
  tyre: GainNode;
  osc: OscillatorNode;
  lfo: OscillatorNode;
  src: AudioBufferSourceNode;
}

export function createHum(env: HumEnv): HumApi {
  const { ctx } = env;
  const later = env.later ?? ((fn: () => void, ms: number) => void setTimeout(fn, ms));
  const voices = new Map<number, Voice>();
  let seq = 0;

  function apply(v: Voice): void {
    const now = ctx.currentTime;
    const on = v.speed >= HUM_MIN_SPEED;
    const peak = v.far ? FAR_PEAK : NEAR_PEAK;
    v.osc.frequency.setTargetAtTime(humFreq(v.speed), now, SMOOTH_SEC);
    v.body.gain.setTargetAtTime(on ? peak : 0, now, SMOOTH_SEC);
    v.tyre.gain.setTargetAtTime(on ? peak * TYRE_SHARE * v.speed : 0, now, SMOOTH_SEC);
  }

  function silence(v: Voice): void {
    voices.delete(v.id);
    const now = ctx.currentTime;
    v.out.gain.cancelScheduledValues(now);
    v.out.gain.setValueAtTime(1, now);
    v.out.gain.linearRampToValueAtTime(0, now + STOP_RAMP_SEC);
    const end = now + STOP_RAMP_SEC + 0.01;
    v.osc.stop(end);
    v.lfo.stop(end);
    v.src.stop(end);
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
      while (voices.size >= HUM_MAX_VOICES) {
        const oldest = [...voices.values()].sort((a, b) => a.id - b.id)[0];
        if (!oldest) break;
        silence(oldest);
      }
      const id = ++seq;
      const far = !!o?.far;
      const now = ctx.currentTime;
      const out = ctx.createGain();
      out.connect(far ? env.far : env.near);

      // engine: sawtooth -> low-pass -> tremolo -> body gain
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(humFreq(0), now);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = LP_HZ;
      lp.Q.value = 0.8;
      const trem = ctx.createGain();
      trem.gain.value = 0.8;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = TREMOLO_HZ;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0.2;
      lfo.connect(lfoDepth).connect(trem.gain);
      const body = ctx.createGain();
      body.gain.setValueAtTime(0, now);
      osc.connect(lp).connect(trem).connect(body).connect(out);

      // tyres: looped noise -> band-pass -> tyre gain
      const src = ctx.createBufferSource();
      src.buffer = env.noise;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = TYRE_HZ;
      bp.Q.value = 0.9;
      const tyre = ctx.createGain();
      tyre.gain.setValueAtTime(0, now);
      src.connect(bp).connect(tyre).connect(out);

      osc.start(now);
      lfo.start(now);
      src.start(now);
      const v: Voice = { id, far, speed: 0, out, body, tyre, osc, lfo, src };
      voices.set(id, v);
      env.onVoice?.('start', far);
      return id;
    },
    setSpeed(id, speedFrac) {
      const v = voices.get(id);
      if (!v) return;
      v.speed = Number.isFinite(speedFrac) ? Math.min(1, Math.max(0, speedFrac)) : 0;
      apply(v);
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
