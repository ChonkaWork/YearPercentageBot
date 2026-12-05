// Runs a reveal script on a clock (the reveal player). The caller owns the clock (`tick(dtMs)`), so tests use a fake one.
// Everything the stage shows is a pure function of `(step, t)` (`stageView`) plus the state of the vehicle that rides the
// longest line or network; sounds and ledger landings come from a per-step timeline. No DOM, no timers.
import type { SfxName } from '../audio';
import { advanceVehicleRun, cancelVehicleRun, createVehicleRun, type VehicleAudio, type VehicleRun } from '../ui2/vehicles/vehicleRun';
import { MS, type RevealCat, type RevealStep } from './revealScript';

export type RevealAudio = VehicleAudio & { playSfx(name: SfxName, o?: { far?: boolean }): void };
export type LedgerRow = { cat: RevealCat; value: [number | null, number | null] };

export interface RevealPlayer {
  state(): { step: number; total: number; done: boolean; ledger: LedgerRow[]; running: [number, number] };
  tick(dtMs: number): void;
  /** Finish the current step now (jump to its end state); a second tap in the end state moves on. */
  tap(): void;
  /** Jump to the end. */
  skip(): void;
  replay(): void;
  subscribe(fn: () => void): () => void;
  /** What the stage shows right now (a new object only when something visible changed). */
  view(): StageView;
  script(): RevealStep[];
}

// ---- the timeline of one step ----------------------------------------------------------------------------------------------

export interface Ev { at: number; sfx: SfxName }
export interface Timeline {
  ms: number;
  events: Ev[];
  /** The moment the counter lands: the ledger row and the totals update. */
  landAt: number;
  /** When the vehicle leaves (null: none), and how long its run takes. */
  rideAt: number | null;
  rideMs: number;
  waveMs: number;
}

export const CELL_TICK_MS = 120;
export const CENTRE_START = 300;
export const ERR_START = 400;
export const ERR_GAP = 150;
export const NET_RIDE_MS = 2400;
export const LINE_RIDE_MS = 2800;
/** The tail of a step that a tap jumps to: the end state stays visible for this long. */
export const SETTLE_MS = 350;
export const TOTAL_ROLL_MS = 1500;
export const TOTAL_VERDICT = 1700;

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

export function timelineOf(step: RevealStep, reduced: boolean): Timeline {
  const v = step.visual;
  const ev: Ev[] = [];
  const base = { ms: reduced ? MS.reduced : step.ms, rideAt: null as number | null, rideMs: 0, waveMs: 0 };
  const done = (landAt: number, events: Ev[]): Timeline => ({ ...base, events: events.sort((a, b) => a.at - b.at), landAt });
  switch (v.t) {
    case 'centre': case 'river': case 'lake': {
      if (reduced) return done(300, [{ at: 300, sfx: 'stamp' }]);
      v.cells.forEach((_, i) => ev.push({ at: CENTRE_START + CELL_TICK_MS * i, sfx: 'tick' }));
      const land = CENTRE_START + CELL_TICK_MS * v.cells.length + 300;
      ev.push({ at: land, sfx: 'stamp' });
      return done(land, ev);
    }
    case 'network': {
      if (reduced) return done(300, [{ at: 300, sfx: 'stamp' }]);
      const maxD = v.wave.reduce((m, w) => Math.max(m, w.d), 0);
      const waveMs = Math.min(900, Math.max(600, maxD * 12));
      base.waveMs = waveMs;
      const k = waveMs / Math.max(1, maxD);
      v.exitAt.forEach((d) => ev.push({ at: Math.round(d * k), sfx: 'bell' }));
      if (v.ride) { base.rideAt = waveMs + 150; base.rideMs = NET_RIDE_MS; }
      const land = base.rideAt !== null ? base.rideAt + NET_RIDE_MS + 100 : waveMs + 600;
      ev.push({ at: land, sfx: 'stamp' });
      return done(land, ev);
    }
    case 'networksRest':
      if (reduced) return done(300, [{ at: 300, sfx: v.count > 0 ? 'stamp' : 'tick' }]);
      return v.count > 0 ? done(1200, [{ at: 400, sfx: 'tick' }, { at: 1200, sfx: 'stamp' }]) : done(800, [{ at: 800, sfx: 'tick' }]);
    case 'line': {
      if (reduced) return done(300, [{ at: 300, sfx: 'stamp' }]);
      if (!v.ride) return done(700, [{ at: 700, sfx: 'stamp' }]);
      base.rideAt = 150;
      base.rideMs = LINE_RIDE_MS;
      return done(150 + LINE_RIDE_MS + 200, [{ at: 150 + LINE_RIDE_MS + 200, sfx: 'stamp' }]);
    }
    case 'errors': {
      const n = v.ends.length;
      if (reduced) return done(300, [{ at: 300, sfx: n > 0 ? 'minus' : 'chime' }]);
      v.ends.forEach((_, i) => ev.push({ at: ERR_START + ERR_GAP * i, sfx: 'minus' }));
      const land = ERR_START + ERR_GAP * n + 300;
      if (n === 0) ev.push({ at: 700, sfx: 'chime' });
      return done(n === 0 ? 700 : land, ev);
    }
    case 'total': {
      const sfx: SfxName = v.winner === 'tie' || v.winner === v.viewer ? 'win' : 'lose';
      if (reduced) return done(300, [{ at: 600, sfx }]);
      return done(TOTAL_ROLL_MS, [{ at: TOTAL_VERDICT, sfx }]);
    }
  }
}

// ---- what the stage shows ----------------------------------------------------------------------------------------------------

export interface StageView {
  /** Index of the step on stage (the last one when done). */
  idx: number;
  step: RevealStep | null;
  t: number;
  ms: number;
  reduced: boolean;
  /** The step's ledger row has landed. */
  landed: boolean;
  /** The step's end state is on screen (t >= ms, or done). */
  atEnd: boolean;
  done: boolean;
  /** Centre: cells counted so far (the first n of `visual.cells`). */
  centreLit: number;
  /** Network: slots whose signs are lit, and how many cells of `visual.wave` the glow has reached. */
  exitsLit: number[];
  flood: number;
  /** Lines: cells counted so far (the first n of `visual.cells`). */
  counted: number;
  /** Errors shown so far. */
  errors: number;
  /** Total step: the totals rolling up and whether the verdict is out. */
  roll: [number, number];
  verdict: boolean;
  /** The ledger's «Разом» while this step plays: the previous running totals, counting up to this step's after it lands. */
  running: [number, number];
  /** Id of the vehicle on stage (0: none), to key the layer. */
  vehicleId: number;
  vehicle: VehicleRun | null;
}

const lerp = (a: number, b: number, p: number): number => Math.round(a + (b - a) * p);
const ease = (p: number): number => 1 - (1 - p) * (1 - p);

/** Pure: what a step looks like `t` ms in. `rideCells` is the number of line cells the vehicle has passed (lines only). */
export function stageView(step: RevealStep, tl: Timeline, t: number, o: { reduced: boolean; rideCells: number; prevRunning: [number, number] }): StageView {
  const v = step.visual;
  const { reduced } = o;
  const atEnd = t >= tl.ms;
  const landed = t >= tl.landAt;
  const all = reduced ? true : landed;
  const sv: StageView = {
    idx: step.i, step, t, ms: tl.ms, reduced, landed, atEnd, done: false, centreLit: 0, exitsLit: [], flood: 0, counted: 0, errors: 0,
    roll: [0, 0], verdict: false, running: [o.prevRunning[0], o.prevRunning[1]], vehicleId: 0, vehicle: null,
  };
  const p = landed ? ease(clamp01((t - tl.landAt) / 500)) : 0;
  sv.running = [lerp(o.prevRunning[0], step.running[0], p), lerp(o.prevRunning[1], step.running[1], p)];
  if (reduced && landed) sv.running = [step.running[0], step.running[1]];
  switch (v.t) {
    case 'centre': case 'river': case 'lake': {
      const n = v.cells.length;
      sv.centreLit = reduced || landed ? n : Math.min(n, Math.max(0, Math.floor((t - CENTRE_START) / CELL_TICK_MS) + 1));
      break;
    }
    case 'network': {
      const maxD = v.wave.reduce((m, w) => Math.max(m, w.d), 0);
      const k = tl.waveMs / Math.max(1, maxD);
      const reach = all ? Infinity : t / k;
      sv.flood = reduced || landed ? v.wave.length : v.wave.filter((w) => w.d <= reach).length;
      sv.exitsLit = v.exits.filter((_, i) => all || v.exitAt[i] <= reach);
      break;
    }
    case 'line': sv.counted = all ? v.cells.length : Math.min(v.cells.length, o.rideCells); break;
    case 'errors': sv.errors = all ? v.ends.length : Math.min(v.ends.length, Math.max(0, Math.floor((t - ERR_START) / ERR_GAP) + 1)); break;
    case 'total': {
      const pr = reduced ? 1 : ease(clamp01(t / TOTAL_ROLL_MS));
      sv.roll = [Math.round(v.totals[0] * pr), Math.round(v.totals[1] * pr)];
      sv.verdict = reduced ? t >= 600 : t >= TOTAL_VERDICT;
      sv.running = [step.running[0], step.running[1]];
      break;
    }
    default: break;
  }
  return sv;
}

// ---- the player --------------------------------------------------------------------------------------------------------------

export function createRevealPlayer(
  script: RevealStep[],
  o: { audio: RevealAudio; fast(): boolean; reduced(): boolean; /** Start in the finished state without a sound (a reload on a finished game). */ startDone?: boolean },
): RevealPlayer {
  const audio = o.audio;
  const subs = new Set<() => void>();
  let idx = 0;
  let t = 0;
  let done = script.length === 0;
  let tl: Timeline | null = null;
  let reducedNow = false;
  let fired = 0;
  let landed = false;
  let runVeh: VehicleRun | null = null;
  let runId = 0;
  let rideCells = 0;
  let lastRideCell = -1;
  let finalFired = false;
  let rows = new Map<RevealCat, [number | null, number | null]>();
  let running: [number, number] = [0, 0];
  let anyLanded = false;
  let cached: StageView | null = null;
  let cachedKey = '';

  const notify = (): void => { for (const f of [...subs]) f(); };
  const prevRunning = (): [number, number] => (idx > 0 ? [script[idx - 1].running[0], script[idx - 1].running[1]] : [0, 0]);

  function enter(i: number): void {
    idx = i;
    t = 0;
    fired = 0;
    landed = false;
    rideCells = 0;
    runVeh = null;
    reducedNow = o.reduced();
    const step = script[i];
    tl = timelineOf(step, reducedNow);
    lastRideCell = -1;
    const ride = step.visual.t === 'line' || step.visual.t === 'network' ? step.visual.ride : null;
    if (ride && !reducedNow && !o.fast() && tl.rideAt !== null) {
      runVeh = createVehicleRun(++runId, ride, { far: false, mini: false, targetMs: tl.rideMs });
    }
  }

  function land(): void {
    if (landed) return;
    landed = true;
    anyLanded = true;
    const s = script[idx];
    rows.set(s.cat, [s.ledger.value[0], s.ledger.value[1]]);
    running = [s.running[0], s.running[1]];
  }

  function dropRun(): void {
    if (runVeh) { cancelVehicleRun(runVeh, audio); runVeh = null; }
  }

  const fireFinal = (): void => {
    if (finalFired) return;
    const last = script[script.length - 1];
    const f = timelineOf(last, reducedNow).events.find((e) => e.sfx === 'win' || e.sfx === 'lose');
    finalFired = true;
    if (f) audio.playSfx(f.sfx);
  };

  function finishAll(): void {
    dropRun();
    for (const s of script) { rows.set(s.cat, [s.ledger.value[0], s.ledger.value[1]]); }
    if (script.length > 0) {
      const last = script[script.length - 1];
      running = [last.running[0], last.running[1]];
      anyLanded = true;
      idx = script.length - 1;
      reducedNow = o.reduced();
      tl = timelineOf(last, reducedNow);
      t = tl.ms;
      landed = true;
      fireFinal();
    }
    done = true;
  }

  function leaveStep(): void {
    land();
    dropRun();
    if (idx >= script.length - 1) {
      t = tl ? tl.ms : 0;
      fireFinal();
      done = true;
    } else enter(idx + 1);
  }

  if (o.startDone) { finalFired = true; finishAll(); } else if (!done) enter(0);

  function advance(use: number): void {
    const step = script[idx];
    const timeline = tl as Timeline;
    const t0 = t;
    t += use;
    // the vehicle rides from `rideAt` on
    if (runVeh && timeline.rideAt !== null) {
      const dt = Math.min(use, Math.max(0, t - Math.max(t0, timeline.rideAt)));
      if (dt > 0) {
        const r = advanceVehicleRun(runVeh, dt, audio);
        if (step.visual.t === 'line' && r.cell >= 0 && r.cell !== lastRideCell) {
          // one count per cell passage: a cell the line passes again counts again
          lastRideCell = r.cell;
          if (rideCells < step.visual.cells.length) { rideCells++; audio.playSfx('tick'); }
        }
        if (r.arrived && step.visual.t === 'line') rideCells = step.visual.cells.length;
      }
    }
    while (fired < timeline.events.length && timeline.events[fired].at <= t) {
      const e = timeline.events[fired++];
      if (e.sfx === 'win' || e.sfx === 'lose') { if (!finalFired) { finalFired = true; audio.playSfx(e.sfx); } } else audio.playSfx(e.sfx);
    }
    if (!landed && t >= timeline.landAt) land();
  }

  const player: RevealPlayer = {
    state() {
      const ledger: LedgerRow[] = [...new Set(script.map((st) => st.cat))].map((cat) => {
        if (cat === 'total') return { cat, value: anyLanded ? ([running[0], running[1]] as [number, number]) : ([null, null] as [number | null, number | null]) };
        return { cat, value: rows.get(cat) ?? ([null, null] as [number | null, number | null]) };
      });
      return { step: done ? script.length : idx, total: script.length, done, ledger, running: [running[0], running[1]] };
    },
    tick(dtMs) {
      if (done) return;
      if (o.fast()) { finishAll(); notify(); return; }
      let left = Math.max(0, dtMs);
      let guard = 0;
      while (left > 0 && !done && guard++ < 1000) {
        const timeline = tl as Timeline;
        const use = Math.min(left, timeline.ms - t);
        left -= use;
        if (use > 0) advance(use);
        if (t >= timeline.ms - 1e-9) leaveStep();
      }
      notify();
    },
    tap() {
      if (done) return;
      const timeline = tl as Timeline;
      if (t < timeline.ms - SETTLE_MS) {
        // jump to the end state: the counter has landed, the ledger is as if the step had played out
        t = timeline.ms - SETTLE_MS;
        fired = timeline.events.length;
        land();
        dropRun();
        if (idx === script.length - 1) fireFinal();
      } else leaveStep();
      notify();
    },
    skip() {
      if (done) return;
      finishAll();
      notify();
    },
    replay() {
      dropRun();
      rows = new Map();
      running = [0, 0];
      anyLanded = false;
      finalFired = false;
      done = script.length === 0;
      if (!done) enter(0);
      notify();
    },
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    script: () => script,
    view() {
      if (script.length === 0 || !tl) {
        return stageView(script[0] ?? ({ i: 0, cat: 'total', seat: null, visual: { t: 'total', winner: 'tie', viewer: 0, totals: [0, 0] }, delta: [0, 0], ledger: { cat: 'total', value: [0, 0] }, running: [0, 0], ms: 0 } as RevealStep),
          { ms: 0, events: [], landAt: 0, rideAt: null, rideMs: 0, waveMs: 0 }, 0, { reduced: false, rideCells: 0, prevRunning: [0, 0] });
      }
      const sv = stageView(script[idx], tl, t, { reduced: reducedNow, rideCells, prevRunning: prevRunning() });
      sv.done = done;
      if (done) { sv.atEnd = true; sv.landed = true; }
      sv.vehicle = runVeh;
      sv.vehicleId = runVeh ? runId : 0;
      const key = [
        sv.idx, sv.done ? 1 : 0, sv.landed ? 1 : 0, sv.atEnd ? 1 : 0, sv.centreLit, sv.exitsLit.join('.'), sv.flood, sv.counted, sv.errors,
        sv.roll.join(), sv.verdict ? 1 : 0, sv.running.join(), sv.vehicleId, sv.reduced ? 1 : 0, replayKey(),
      ].join('|');
      if (cached && key === cachedKey) return cached;
      cachedKey = key;
      cached = sv;
      return sv;
    },
  };
  // a replay restarts at step 0 with the same numbers; the counter makes the cached view change anyway
  const replayKey = (): number => runId;
  return player;
}
