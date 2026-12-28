// Runs the playback (docs/PLAN.md 6). The snapshot hook fills `shown` and `queue` in the same update as the new view, so that
// nothing of it is ever drawn before its steps; from then on this file moves the shown table on, entry by entry.
//
// Between two steps it waits while a tip, a sheet or the help is open, or while the phone changes hands. A lost night waits for
// a tap on «Далі». My own moves never block the input: a tap brings them to their end first (`settle`).
import { stepText, type Names } from '../../content/uk.ts';
import { applyEntry, type Shown, type Step } from '../../engine/replay.ts';
import { forecast } from '../../engine/preview.ts';
import { debugHooks } from '../../game/debugApi.ts';
import { actorOf, AFTER_INTRO_MS, applySteps, catchUp, isMove, playbackOf, shownOf, skipAll, SLOW_PHASES, timeline, type Moment } from '../../game/playback.ts';
import { currentSession, snapshotHooks } from '../../game/sessionHost.ts';
import { tipFor } from '../../game/tips.ts';
import { reducedMotion } from '../../platform/haptics.ts';
import type { Snapshot } from '../../shared/session.ts';
import { HALLS, type GameView, type Hall, type Seat } from '../../shared/types.ts';
import { useApp, type AppState } from '../../state/store.ts';
import { clearFlights, flightsOf, useFlights } from './flights.ts';

const st = (): AppState => useApp.getState();

/** The view the queue ends on. */
let target: GameView | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
/** The step that is running: what it still has to do, in order. */
let run: { step: Step; todo: { t: number; m: Moment; land: boolean }[]; ms: number; born: number; factor: number } | null = null;
/** Finished, but the next step may not begin yet. */
let resting = false;
let before: Step | null = null;
let beats = 0;
let says = 0;

// ---------- how many danger phases this phone has seen ----------

const PHASES = 'museum.phases';
let phases = ((): number => { try { return Number(localStorage.getItem(PHASES)) || 0; } catch { return 0; } })();
function countPhase(): void { phases += 1; try { localStorage.setItem(PHASES, String(phases)); } catch { /* blocked */ } }

// ---------- tips in one turn ----------

let given = { key: '', n: 0 };
const turnKey = (v: GameView): string => `${v.game}:${v.turnNo}`;
export const tipsGiven = (v: GameView): number => (given.key === turnKey(v) ? given.n : 0);
export function countTip(v: GameView): void { given = { key: turnKey(v), n: tipsGiven(v) + 1 }; }
export const tipsAllowed = (s: AppState): boolean => !s.hints.off && (!s.debug || s.hintsForced);

// ---------- the drawn table ----------

const drawnCache: { real: GameView | null; shown: Shown | null; mode: string; v: GameView | null } = { real: null, shown: null, mode: '', v: null };
/** The view as it is drawn: the newest one, with the shown table in it while something plays. */
export function drawnView(s: Pick<AppState, 'snap' | 'shown'>): GameView | null {
  const real = s.snap.view;
  if (!real || !s.shown) return real;
  const c = drawnCache;
  if (c.real === real && c.shown === s.shown && c.mode === s.snap.mode) return c.v;
  // on one phone the table is always seen from the seat on turn
  const you: Seat = s.snap.mode === 'hotseat' ? s.shown.turn : real.you;
  const v: GameView = { ...real, ...s.shown, phase: 'play', you, yourTurn: s.shown.turn === you };
  Object.assign(c, { real, shown: s.shown, mode: s.snap.mode, v });
  return v;
}

// ---------- running ----------

const stop = (): void => { if (timer) clearTimeout(timer); timer = null; };
const later = (ms: number, fn: () => void): void => { stop(); timer = setTimeout(() => { timer = null; fn(); }, ms); };
const paused = (s: AppState): boolean => s.tip !== null || s.sheet !== null || s.help || s.passTo !== null;
const CLEAR = { shown: null, queue: [] as Step[], beat: null, omen: null, lostWaits: false, passTo: null } satisfies Partial<AppState>;

function reset(): void { stop(); run = null; resting = false; before = null; target = null; clearFlights(); }

/** Begins the next step, if nothing holds the table. */
function next(): void {
  const s = st();
  const step = s.queue[0];
  if (!step || run || paused(s)) return;
  const v = drawnView(s);
  if (!v || !s.shown) return;
  const { head } = step;
  if (head.k === 'turn' && s.snap.mode === 'hotseat' && s.passTo === null && head.seq > passed) { useApp.setState({ passTo: head.seat, mateSays: null }); return; }
  const own = isMove(step) && actorOf(step) === v.you;
  let omen = s.omen;
  if (head.k === 'turn') {
    countPhase();
    const f = forecast(v);
    omen = Object.fromEntries(HALLS.map((h) => [h, Math.min(v.limit, v.halls[h].mess + Math.max(0, f.halls[h].max))])) as Record<Hall, number>;
  }
  if (isMove(step)) omen = null;
  const slow = phases <= SLOW_PHASES;
  const { ms, moments } = timeline(step, { own, slow, still: reducedMotion() });
  const todo = moments.flatMap((m) => (m.land > m.t ? [{ t: m.t, m, land: false }, { t: m.land, m, land: true }] : [{ t: m.t, m, land: true }]));
  todo.sort((a, b) => a.t - b.t || a.m.e.seq - b.m.e.seq);
  run = { step, todo, ms, born: performance.now(), factor: own ? 0.6 : 1 };
  const names: Names = [s.snap.names[0] ?? '', s.snap.names[1] ?? ''];
  const mateSays = isMove(step) && !own ? { n: ++says, text: stepText(step, names) } : isMove(step) ? s.mateSays : null;
  useApp.setState({ omen, mateSays, beat: { n: ++beats, step, entry: head, own, slow, before } });
  if (mateSays && !own) hush(mateSays.n);
  if (head.k === 'lost') {                          // the reason stays on the stage until «Далі» is tapped
    useApp.setState({ lostWaits: true, shown: applyEntry(s.shown, head) });
    run.todo = [];
    return;
  }
  tick();
}

/** The bubble of the partner goes after a while, unless they have said something new. */
let hushTimer: ReturnType<typeof setTimeout> | null = null;
function hush(n: number): void {
  if (hushTimer) clearTimeout(hushTimer);
  hushTimer = setTimeout(() => { if (st().mateSays?.n === n) useApp.setState({ mateSays: null }); }, 2600);
}

function tick(): void {
  const r = run;
  if (!r) return;
  const now = performance.now() - r.born;
  while (r.todo.length > 0 && r.todo[0].t <= now + 4) {
    const { m, land } = r.todo.shift()!;
    const s = st();
    if (!s.shown || !s.beat) return;
    const v = drawnView(s)!;
    // a flight begins, seen from the table as it was before
    if (!reducedMotion() && (!land || m.land === m.t)) {
      const list = flightsOf(m.e, { step: r.step, shown: s.shown, you: v.you, ms: m.land - m.t, factor: r.factor });
      if (list.length > 0) useFlights.setState((f) => ({ list: [...f.list, ...list] }));
    }
    useApp.setState({ ...(land ? { shown: applyEntry(s.shown, m.e) } : {}), beat: { ...s.beat, entry: m.e } });
  }
  if (r.todo.length > 0) later(Math.max(0, r.todo[0].t - (performance.now() - r.born)), tick);
  else later(Math.max(0, r.ms - (performance.now() - r.born)), stepDone);
}

/** The step has been seen: perhaps a tip about it, then the next one. */
function stepDone(): void {
  const r = run;
  if (!r) return;
  stop();
  run = null;
  const s = st();
  const v = drawnView(s);
  resting = true;
  if (v && tipsAllowed(s)) {
    const tip = tipFor({ at: 'step', view: v, step: r.step, given: tipsGiven(v) }, s.hints);
    if (tip) { countTip(v); useApp.setState({ tip }); return; }
  }
  forward();
}
function forward(): void {
  resting = false;
  const s = st();
  before = s.queue[0] ?? null;
  const queue = s.queue.slice(1);
  if (queue.length > 0) { useApp.setState({ queue }); next(); } else finish();
}
function finish(): void { reset(); useApp.setState({ ...CLEAR }); }

/** Puts a shorter queue on the table at once. */
function jump(p: { shown: Shown; queue: Step[] }): void {
  stop();
  run = null; resting = false;
  clearFlights();
  if (p.queue.length === 0) { finish(); return; }
  useApp.setState({ shown: p.shown, queue: p.queue });
  next();
}

/** The queue as it is, without what the running step has already put on the table. */
function rest(): { shown: Shown; queue: Step[] } | null {
  const s = st();
  if (!s.shown || s.queue.length === 0) return null;
  if (resting) return { shown: s.shown, queue: s.queue.slice(1) };
  if (!run) return { shown: s.shown, queue: s.queue };
  // what this step has not put on the table yet
  const left = run.todo.filter((x) => x.land).map((x) => x.m.e);
  return { shown: left.reduce(applyEntry, s.shown), queue: s.queue.slice(1) };
}

/** A tap on the stage: on to the next step. */
export function nextStep(): void {
  const s = st();
  if (s.lostWaits || paused(s)) return;
  const p = rest();
  if (!p) return;
  if (run || resting) before = s.queue[0];
  jump(p);
}
/** «Далі» in the action bar: all that is left. On one phone the cover still comes before the next turn. */
export function skip(through = false): void {
  const s = st();
  if (s.lostWaits) return;
  const p = rest();
  if (!p) return;
  if (s.snap.mode === 'hotseat' && !through) {
    const at = p.queue.findIndex((x) => x.head.k === 'turn' && x.head.seq > passed);
    if (at >= 0) { jump({ shown: applySteps(p.shown, p.queue.slice(0, at)), queue: p.queue.slice(at) }); return; }
  }
  const all = skipAll(p.shown, p.queue);
  useApp.setState({ mateSays: null });   // what the partner has done is skipped too: it must not lie over my storeroom
  if (all.queue.length > 0) before = p.queue[p.queue.length - 2] ?? (run || resting ? s.queue[0] : before);
  passed = Math.max(passed, target?.seq ?? 0);
  jump(all);
}
/** «Далі» under a lost night. */
export function seen(): void { if (st().lostWaits) finish(); }

/** Is the museum moving (or is the turn just ending)? Then a tap on the table only says «хвилинку». */
export function blocking(s: AppState): boolean { return s.queue.some((x) => !isMove(x)); }
/** Before a tap counts: what only shows my own moves is brought to its end. */
export function settle(): void { const s = st(); if (s.queue.length > 0 && !blocking(s)) skip(); }

/** One phone: whose hands it has been passed to (the `turn` entry). */
let passed = 0;
export function passDone(): void {
  const s = st();
  const head = s.queue[0]?.head;
  if (head?.k === 'turn') passed = head.seq;
  useApp.setState({ passTo: null });
}

// a tip, a sheet, the help or the cover has gone: on it goes
useApp.subscribe((s, p) => {
  if (s.queue.length === 0 || paused(s) || !paused(p)) return;
  setTimeout(() => { const now = st(); if (now.queue.length === 0 || paused(now)) return; if (resting) forward(); else if (!run) next(); }, 0);
});

// ---------- the hook ----------

function onSnapshot(prev: Snapshot, nextSnap: Snapshot): Partial<AppState> {
  const s = st();
  const v = nextSnap.view;
  const old = prev.view;
  const patch: Partial<AppState> = {};
  if (!v || !old || old.game !== v.game || v.phase === 'setup' || v.phase === 'intro') {
    reset();
    if (old?.game !== v?.game) passed = 0;
    return { ...CLEAR, chosen: null, warned: false, note: null, mateSays: null, ...(v && v.phase !== 'setup' && v.phase !== 'intro' ? {} : { sheet: null, tip: null }) };
  }
  if (old.turnNo !== v.turnNo || v.phase !== 'play') Object.assign(patch, { chosen: null, warned: false, note: null });
  if (v.seq === old.seq) return patch;                       // names, connections, a refused intent
  if (!s.motion) { reset(); return { ...patch, ...CLEAR }; }
  const steps = playbackOf(old, v);
  if (!steps) { reset(); return { ...patch, ...CLEAR }; }
  if (steps.length === 0) return patch;
  target = v;
  if (s.queue.length > 0 && s.shown) {
    // it goes on behind what is still playing
    const q = [...s.queue, ...steps];
    if (!run && !resting && !s.lostWaits) { const c = catchUp(s.shown, q); Object.assign(patch, c); setTimeout(next, 0); return patch; }
    const c = catchUp(rest()!.shown, q.slice(1));
    if (c.queue.length < q.length - 1) { stop(); run = null; resting = false; clearFlights(); setTimeout(next, 0); return { ...patch, ...c }; }
    return { ...patch, queue: q };
  }
  run = null; resting = false; before = null;
  const c = catchUp(shownOf(old), steps);
  later(old.phase === 'intro' ? AFTER_INTRO_MS : 0, next);
  return { ...patch, ...c, beat: null, omen: null };
}

snapshotHooks.push(onSnapshot);
// While I choose a card to toss, the partner on this phone waits: the turn must not end under my finger. (`busy` in the session
// host does not know about chosen cards; it runs first, this comes after it.)
useApp.subscribe((s) => { if (s.chosen !== null && s.snap.status === 'game' && s.snap.view?.yourTurn === false) currentSession()?.hold?.(true); });
// `play.skip()` of a script leaves nothing waiting, not even a lost night (a person has to tap «Далі» for that)
debugHooks.playSkip = () => { if (st().passTo !== null) passDone(); if (st().tip !== null) useApp.setState({ tip: null }); if (st().queue.length > 0) { passed = Math.max(passed, target?.seq ?? 0); finish(); } };

// ---------- the hint line answers ----------

let noteTimer: ReturnType<typeof setTimeout> | null = null;
export function sayWhy(text: string): void {
  const n = ++says;
  useApp.setState({ note: { n, text } });
  if (noteTimer) clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { if (st().note?.n === n) useApp.setState({ note: null }); }, 2600);
}
