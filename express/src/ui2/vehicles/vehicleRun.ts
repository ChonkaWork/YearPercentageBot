// The vehicle run (PLAN-V2 6.2): v1's run state machine (`createRun`/`advanceRun`) wrapped around a `VehiclePath`. Pure, no DOM.
// The vehicle is the train on rail and the night bus on road. At each `switches` entry it stops for `SWAP_MS` (0 under `fast` or
// `mini`): the old sprite fades out, a puff, the new sprite fades in, and the net flips at the middle of the hold. The chuff voice
// follows the speed on rail, the hum voice on road; the arrival sound is a whistle (rail) or a horn (road), fired by the arrival
// event of the run, never by a timer.
import type { AudioManager } from '../../audio';
import type { VehiclePath } from '../../engine2';
import type { Net } from '../../shared/types2';
import { pointInto, travelTime, type PointOut } from '../../ui/train/motion';
import { advanceRun, cancelRun, CARRIAGE_GAP, createRun, DEPART_MINI_MS, DEPART_MS, newRunStep, type Run, type RunAudio } from '../../ui/train/run';

export const SWAP_MS = 450;
/** Longest slice fed to v1's `advanceRun` so a transfer stop is hit within a few units. */
const SLICE_MS = 16;

export interface VehicleAudio {
  chuff: AudioManager['chuff'];
  hum: AudioManager['hum'];
  playSfx(name: 'whistle' | 'bell' | 'horn' | 'chime', o?: { far?: boolean }): void;
}

export interface VehicleRun {
  run: Run;
  vp: VehiclePath;
  /** The current vehicle: `rail` is the train, `road` the bus. */
  net: Net;
  /** Milliseconds of transfer hold left; greater than 0 while a transfer plays. */
  swapMs: number;
  /** Length of the hold in progress (0 when none), for fades. */
  swapTotal: number;
  /** Index of the next entry of `vp.switches`. */
  swapIx: number;
  swapFlipped: boolean;
  fast: boolean;
  voice: { net: Net; id: number } | null;
}

export interface VehicleStep { started: boolean; swapped: Net | null; arrived: boolean; done: boolean; cell: number }

const tmp: PointOut = { x: 0, y: 0, angle: 0, hidden: false, cell: -1 };
const other = (n: Net): Net => (n === 'rail' ? 'road' : 'rail');

export function createVehicleRun(id: number, vp: VehiclePath, o: { far: boolean; mini: boolean; fast?: boolean; targetMs?: number }): VehicleRun {
  const run = createRun(id, vp.path, { far: o.far, mini: o.mini });
  const fast = !!o.fast || o.mini;
  let net = vp.startNet;
  let ix = 0;
  // switches the run starts after (a route that starts at the stop of a transfer) are already passed
  while (ix < vp.switches.length && vp.switches[ix].at < run.start - 1e-6) { net = vp.switches[ix].to; ix++; }
  const v: VehicleRun = { run, vp, net, swapMs: 0, swapTotal: 0, swapIx: ix, swapFlipped: false, fast, voice: null };
  if (o.targetMs !== undefined && o.targetMs > 0) {
    const endAbs = run.start + run.profile.length;
    const holds = fast ? 0 : vp.switches.slice(ix).filter((s) => s.at < endAbs - 1e-6).length * SWAP_MS;
    const ride = Math.max(250, o.targetMs - (o.mini ? DEPART_MINI_MS : DEPART_MS) - holds);
    // riding time is inversely proportional to the cruise speed: measure at a reference speed, then scale
    const REF = 300;
    run.cruise = (REF * travelTime(run.profile, REF)) / (ride / 1000);
  }
  return v;
}

function startVoice(v: VehicleRun, a: VehicleAudio, net: Net): void {
  v.voice = { net, id: net === 'rail' ? a.chuff.start({ far: v.run.far }) : a.hum.start({ far: v.run.far }) };
}
function stopVoice(v: VehicleRun, a: VehicleAudio): void {
  if (!v.voice) return;
  if (v.voice.net === 'rail') a.chuff.stop(v.voice.id); else a.hum.stop(v.voice.id);
  v.voice = null;
}

/** v1's `RunAudio` routed by the current net. */
function routed(v: VehicleRun, a: VehicleAudio): RunAudio {
  return {
    chuffStart() {
      startVoice(v, a, v.net);
      return 1;
    },
    chuffSpeed(_id, frac) {
      if (!v.voice) return;
      if (v.voice.net === 'rail') a.chuff.setSpeed(v.voice.id, frac); else a.hum.setSpeed(v.voice.id, frac);
    },
    chuffStop() {
      stopVoice(v, a);
    },
    sfx(name, far) {
      // v1 fires 'whistle' then 'bell' on arrival; here exactly one arrival sound of the right kind
      if (name === 'whistle') a.playSfx(v.net === 'rail' ? 'whistle' : 'horn', { far });
    },
  };
}

function beginHold(v: VehicleRun, a: VehicleAudio, out: VehicleStep): void {
  const sw = v.vp.switches[v.swapIx];
  stopVoice(v, a);
  if (v.fast) {
    v.net = sw.to;
    v.swapIx++;
    out.swapped = sw.to;
    startVoice(v, a, v.net);
    return;
  }
  v.swapMs = SWAP_MS;
  v.swapTotal = SWAP_MS;
  v.swapFlipped = false;
}

const rs = newRunStep();

/** Advances the run. Mutates `v`; the returned step is fresh. `done` is the end of the arrival pause. */
export function advanceVehicleRun(v: VehicleRun, dtMs: number, audio: VehicleAudio): VehicleStep {
  const out: VehicleStep = { started: false, swapped: null, arrived: false, done: false, cell: -1 };
  const ra = routed(v, audio);
  let dt = Math.max(0, dtMs);
  let guard = 0;
  while (dt > 0 && guard++ < 20000) {
    if (v.swapMs > 0) {
      const use = Math.min(dt, v.swapMs);
      v.swapMs -= use;
      dt -= use;
      if (!v.swapFlipped && v.swapMs <= v.swapTotal / 2) {
        v.swapFlipped = true;
        v.net = other(v.net);
        out.swapped = v.net;
      }
      if (v.swapMs <= 0) {
        v.swapMs = 0;
        v.swapTotal = 0;
        v.swapIx++;
        startVoice(v, audio, v.net);
        if (v.voice) { if (v.net === 'rail') audio.chuff.setSpeed(v.voice.id, 0.08); else audio.hum.setSpeed(v.voice.id, 0.08); }
      }
      continue;
    }
    const slice = Math.min(dt, SLICE_MS);
    dt -= slice;
    advanceRun(v.run, slice, ra, rs);
    if (rs.started) out.started = true;
    if (rs.arrived) out.arrived = true;
    if (rs.done) out.done = true;
    const run = v.run;
    const sw = v.vp.switches[v.swapIx];
    if (run.phase === 'run' && sw && run.dist >= sw.at - 1e-6 && sw.at <= run.start + run.profile.length - 0.5) {
      run.dist = sw.at;
      run.s = sw.at - run.start;
      run.v = 0;
      beginHold(v, audio, out);
    }
  }
  out.cell = pointInto(v.run.pp, v.run.dist, tmp).cell;
  return out;
}

/** Stops the sound at once (the layer fades the sprite out). */
export function cancelVehicleRun(v: VehicleRun, audio: VehicleAudio): void {
  stopVoice(v, audio);
  cancelRun(v.run, { chuffStart: () => 0, chuffSpeed: () => undefined, chuffStop: () => undefined, sfx: () => undefined });
  v.swapMs = 0;
}

/** Opacity of the sprite: 1, dipping to 0 at the middle of a transfer hold. */
export function vehicleFade(v: VehicleRun): number {
  if (v.swapMs <= 0 || v.swapTotal <= 0) return 1;
  const p = 1 - v.swapMs / v.swapTotal;
  return Math.abs(1 - 2 * p);
}

/** One drawable sprite of a vehicle (`VehicleLayer` writes its transforms every frame). Angles in degrees. */
export interface VehicleSprite {
  id: string;
  net: Net;
  x: number;
  y: number;
  angle: number;
  scale: number;
  /** Opacity 0..1. */
  fade: number;
  /** The train's carriage, trailing behind; null for the bus. */
  carriage: { x: number; y: number; angle: number } | null;
  pax: { kind: 'student' | 'owl' | 'cat'; x: number; y: number; fade: number }[];
}

export const newSprite = (id: string, net: Net): VehicleSprite => ({ id, net, x: 0, y: 0, angle: 0, scale: 1, fade: 1, carriage: null, pax: [] });

const tmp2: PointOut = { x: 0, y: 0, angle: 0, hidden: false, cell: -1 };

/** Writes the position of a run into a sprite (no allocation after the first call): the engine or bus, and the carriage on rail. */
export function fillSprite(v: VehicleRun, sp: VehicleSprite): VehicleSprite {
  const p = pointInto(v.run.pp, v.run.dist, tmp2);
  sp.net = v.net;
  sp.x = p.x;
  sp.y = p.y;
  sp.angle = (p.angle * 180) / Math.PI;
  sp.fade = vehicleFade(v);
  if (v.net === 'rail') {
    const c = pointInto(v.run.pp, Math.max(0, v.run.dist - CARRIAGE_GAP), tmp2);
    if (!sp.carriage) sp.carriage = { x: 0, y: 0, angle: 0 };
    sp.carriage.x = c.x;
    sp.carriage.y = c.y;
    sp.carriage.angle = (c.angle * 180) / Math.PI;
  } else {
    sp.carriage = null;
  }
  return sp;
}
