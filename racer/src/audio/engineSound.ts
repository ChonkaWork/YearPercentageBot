import type { CarId } from '../shared/types';

export interface EngineEnv {
  ctx: AudioContext;
  noise: AudioBuffer;
  bus: AudioNode;
}

export interface EngineSound {
  start(car: CarId): void;
  update(speedFrac: number, throttle: number, boosting: boolean, offroad: boolean): void;
  stop(): void;
  readonly running: boolean;
}

/** Per-car timbre: oscillator detune (cents), filter Q, pitch multiplier, sub level. */
export const CAR_TIMBRE: Record<CarId, { detune: number; q: number; pitch: number; sub: number }> = {
  ember: { detune: 7, q: 2.0, pitch: 1.0, sub: 0.3 },
  tidewing: { detune: 4, q: 1.2, pitch: 1.06, sub: 0.25 },
  daydream: { detune: 10, q: 1.4, pitch: 0.88, sub: 0.4 },
  sundowner: { detune: 11, q: 2.4, pitch: 0.94, sub: 0.36 },
  bruin: { detune: 12, q: 2.6, pitch: 0.92, sub: 0.38 },
  ironbark: { detune: 14, q: 2.8, pitch: 0.86, sub: 0.42 },
  sable: { detune: 6, q: 3.0, pitch: 1.0, sub: 0.3 },
  voltaic: { detune: 3, q: 3.8, pitch: 1.12, sub: 0.2 },
  halcyon: { detune: 9, q: 2.2, pitch: 1.04, sub: 0.3 },
  skylance: { detune: 2, q: 4.2, pitch: 1.24, sub: 0.14 },
};

const GEARS = 5;
const TC = 0.06; // smoothing time constant, seconds
// Boost no longer bends the engine pitch: a sudden +3 semitones (and the drop after) sounded like revving.
const BOOST_RATIO = 1;

/** rpm 0.25..1 from speed fraction; `gear` is the current gear index 0..4. */
export function gearModel(speedFrac: number): { gear: number; rpm: number } {
  const f = Math.min(1, Math.max(0, speedFrac)) * GEARS;
  const gear = Math.min(GEARS - 1, Math.floor(f));
  const frac = Math.min(1, f - gear);
  return { gear, rpm: 0.25 + 0.75 * frac };
}

/** Engine pitch in Hz for a given rpm (55..220 before car pitch and boost). */
export function rpmToHz(rpm: number): number {
  return 55 * Math.pow(4, rpm);
}

interface Voice {
  osc1: OscillatorNode;
  osc2: OscillatorNode;
  sub: OscillatorNode;
  noiseBoost: AudioBufferSourceNode;
  noiseRoad: AudioBufferSourceNode;
  lp: BiquadFilterNode;
  out: GainNode;
  subGain: GainNode;
  boostGain: GainNode;
  bp: BiquadFilterNode;
  roadGain: GainNode;
}

export function createEngineSound(env: EngineEnv): EngineSound {
  const { ctx } = env;
  let voice: Voice | null = null;
  let timbre = CAR_TIMBRE.ember;
  let gear = 0;
  let dip = 0;
  let lastT = 0;

  function noiseSrc(): AudioBufferSourceNode {
    const s = ctx.createBufferSource();
    s.buffer = env.noise;
    s.loop = true;
    return s;
  }

  function stopVoice(v: Voice, at: number): void {
    for (const n of [v.osc1, v.osc2, v.sub, v.noiseBoost, v.noiseRoad]) {
      try {
        n.stop(at);
      } catch {
        /* already stopped */
      }
    }
    v.osc1.onended = () => {
      for (const n of [v.osc1, v.osc2, v.sub, v.noiseBoost, v.noiseRoad, v.lp, v.out, v.subGain, v.boostGain, v.bp, v.roadGain]) {
        try {
          n.disconnect();
        } catch {
          /* ignore */
        }
      }
    };
  }

  const self: EngineSound = {
    get running() {
      return voice !== null;
    },
    start(car) {
      const now = ctx.currentTime;
      if (voice) stopVoice(voice, now + 0.05);
      timbre = CAR_TIMBRE[car] ?? CAR_TIMBRE.ember;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const sub = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      sub.type = 'square';
      osc1.detune.value = -timbre.detune;
      osc2.detune.value = timbre.detune;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = timbre.q;
      lp.frequency.value = 500;
      const out = ctx.createGain();
      out.gain.value = 0;
      const subGain = ctx.createGain();
      subGain.gain.value = timbre.sub;
      const osc1g = ctx.createGain();
      osc1g.gain.value = 0.5;
      osc1.connect(osc1g).connect(lp);
      osc2.connect(osc1g);
      sub.connect(subGain).connect(lp);
      lp.connect(out).connect(env.bus);

      const noiseBoost = noiseSrc();
      const bp = ctx.createBiquadFilter();
      // a soft, low "wind" rather than a hiss: low-passed noise whose cutoff rises while boosting
      bp.type = 'lowpass';
      bp.frequency.value = 500;
      bp.Q.value = 0.5;
      const boostGain = ctx.createGain();
      boostGain.gain.value = 0;
      noiseBoost.connect(bp).connect(boostGain).connect(env.bus);

      const noiseRoad = noiseSrc();
      const rlp = ctx.createBiquadFilter();
      rlp.type = 'lowpass';
      rlp.frequency.value = 380;
      const roadGain = ctx.createGain();
      roadGain.gain.value = 0;
      noiseRoad.connect(rlp).connect(roadGain).connect(env.bus);

      for (const o of [osc1, osc2, sub]) o.frequency.value = 80;
      for (const n of [osc1, osc2, sub, noiseBoost, noiseRoad]) n.start(now);
      out.gain.setTargetAtTime(0.16, now, 0.15);
      voice = { osc1, osc2, sub, noiseBoost, noiseRoad, lp, out, subGain, boostGain, bp, roadGain };
      gear = 0;
      dip = 0;
      lastT = now;
    },
    update(speedFrac, throttle, boosting, offroad) {
      const v = voice;
      if (!v) return;
      const now = ctx.currentTime;
      const dt = Math.min(0.1, Math.max(0, now - lastT));
      lastT = now;
      const m = gearModel(speedFrac);
      if (m.gear > gear) dip = 0.16;
      gear = m.gear;
      dip = Math.max(0, dip - dt * 1.2);
      const rpm = Math.max(0.2, m.rpm - dip);
      const th = Math.min(1, Math.max(0, throttle));
      const hz = rpmToHz(rpm) * timbre.pitch * (boosting ? BOOST_RATIO : 1);
      v.osc1.frequency.setTargetAtTime(hz, now, TC);
      v.osc2.frequency.setTargetAtTime(hz, now, TC);
      v.sub.frequency.setTargetAtTime(Math.max(60, hz * 0.5), now, TC);
      const cutoff = 380 + 1500 * (0.25 * speedFrac + 0.55 * th * rpm + 0.2 * rpm);
      v.lp.frequency.setTargetAtTime(Math.min(2400, cutoff), now, TC);
      // the engine ducks a little under the boost wind, so the boost feels like a push, not a scream
      v.out.gain.setTargetAtTime((0.1 + 0.08 * th + 0.03 * speedFrac) * (boosting ? 0.7 : 1), now, boosting ? 0.15 : 0.3);
      v.boostGain.gain.setTargetAtTime(boosting ? 0.11 : 0, now, boosting ? 0.18 : 0.35);
      v.bp.frequency.setTargetAtTime(boosting ? 1100 : 500, now, boosting ? 0.6 : 0.3);
      v.roadGain.gain.setTargetAtTime(offroad ? 0.2 + 0.2 * speedFrac : 0, now, 0.08);
    },
    stop() {
      const v = voice;
      if (!v) return;
      voice = null;
      const now = ctx.currentTime;
      v.out.gain.setTargetAtTime(0, now, 0.06);
      v.boostGain.gain.setTargetAtTime(0, now, 0.06);
      v.roadGain.gain.setTargetAtTime(0, now, 0.06);
      stopVoice(v, now + 0.4);
    },
  };
  return self;
}
