// Plays the action queue of the street (docs/PLAN.md 4.1, 4.2): the UI shows what happened, one action after another.
// The purses on screen are display values that change as the events are played and end equal to the view.
import { create } from 'zustand';
import { fmt, MARK_TEXT, UK } from '../content/uk';
import type { Snapshot } from '../shared/session';
import type { Action, CardId, GameView, LandmarkId, Seat } from '../shared/types';
import { reducedMotion, vibrate } from '../platform';
import { useApp } from '../state/store';
import { actionLines, nameOf, throwLines, eventLines, turnLines, type Who } from './logLines';
import { scriptFor, tumbleFace, type Step } from './rollScript';
import { lastThrow, sumOf } from './helpers';

export interface Display {
  coins: [number, number];
  cards: [Record<CardId, number>, Record<CardId, number>];
  marks: [LandmarkId[], LandmarkId[]];
  supply: Record<CardId, number>;
}
export interface Flight { id: number; from: 'bank' | Seat; to: Seat; n: number }
export interface Floater { id: number; seat: Seat; delta: number }

interface Stage {
  display: Display | null;                 // null = the view itself is on screen
  dice: number[];
  tumbling: boolean;
  land: number;                            // bumps on every landing (CSS bounce)
  lit: number | null;                      // the column that lights up on both rails
  pulse: { seat: Seat; card: CardId | null; id: number } | null;
  drop: { seat: Seat; card: CardId | null; mark: LandmarkId | null; id: number } | null;
  flights: Flight[];
  floaters: Floater[];
  lines: { id: number; text: string }[];
  busy: boolean;
  persp: Seat | null;                      // whose kitchen is at the bottom while the queue plays (hot-seat flips the view early)
  finale: boolean;                         // the game just ended in front of us: play the reveal
}

const EMPTY: Stage = {
  display: null, dice: [], tumbling: false, land: 0, lit: null, pulse: null, drop: null, flights: [], floaters: [], lines: [],
  busy: false, persp: null, finale: false,
};
export const useStage = create<Stage>(() => ({ ...EMPTY }));
const stage = (p: Partial<Stage>): void => useStage.setState(p);

let ids = 0;
let queue: Action[] = [];
let knownSeq = 0;
let shownSeq = 0;
let lastGame: number | null = null;
let lastPhase: string | null = null;
let linkWasDown = false;
let lastYou: Seat | null = null;
let lastYourTurn = false;
let running = false;
let skipFn: (() => void) | null = null;
let timers: ReturnType<typeof setTimeout>[] = [];
let tumbleTimer: ReturnType<typeof setInterval> | null = null;
let waiters: (() => void)[] = [];
let snap: Snapshot | null = null;
let playedStar = false;
let generation = 0;

const urlFast = (): boolean => { try { return new URLSearchParams(location.search).has('fast'); } catch { return false; } };
export const isFast = (): boolean => urlFast() || reducedMotion();

const who = (): Who => ({ names: snap?.names ?? [null, null], you: snap && snap.mode !== 'hotseat' && snap.view ? snap.view.you : null });

export const anim = {
  skip(): void { skipFn?.(); },
  shownSeq: (): number => shownSeq,
  idle(): Promise<void> {
    if (!running && queue.length === 0) return Promise.resolve();
    return new Promise((r) => { waiters.push(r); });
  },
  busy: (): boolean => running || queue.length > 0,
};

function release(): void { const w = waiters; waiters = []; for (const r of w) r(); }

function clearAll(): void {
  for (const t of timers) clearTimeout(t);
  timers = [];
  if (tumbleTimer) { clearInterval(tumbleTimer); tumbleTimer = null; }
  skipFn = null;
}

const copyDisplay = (v: Pick<GameView, 'coins' | 'cards' | 'marks' | 'supply'>): Display => ({
  coins: [v.coins[0], v.coins[1]],
  cards: [{ ...v.cards[0] }, { ...v.cards[1] }],
  marks: [[...v.marks[0]], [...v.marks[1]]],
  supply: { ...v.supply },
});

/** The table as it was before `pending` was played: the view with those actions undone, newest first. */
export function baselineDisplay(v: GameView, pending: readonly Action[]): Display {
  const d = copyDisplay(v);
  for (let i = pending.length - 1; i >= 0; i--) {
    const a = pending[i];
    if (a.act === 'roll' || a.act === 'keep') {
      for (const e of a.events) { d.coins[e.to] -= e.amount; if (e.from !== null) d.coins[e.from] += e.amount; }
    } else if (a.act === 'buy') {
      d.coins[a.seat] += a.cost; d.cards[a.seat][a.card] = (d.cards[a.seat][a.card] ?? 1) - 1; d.supply[a.card] = (d.supply[a.card] ?? 0) + 1;
    } else if (a.act === 'build') {
      d.coins[a.seat] += a.cost; d.marks[a.seat] = d.marks[a.seat].filter((m) => m !== a.mark);
    }
  }
  return d;
}

function linesFromLog(v: GameView): { id: number; text: string }[] {
  const w = who();
  const all = v.log.slice(-3).flatMap((a) => actionLines(a, w));
  return all.slice(-3).map((text) => ({ id: ++ids, text }));
}

function jump(v: GameView): void {
  clearAll();
  generation++;
  queue = [];
  running = false;
  knownSeq = shownSeq = v.last?.seq ?? 0;
  playedStar = false;
  const t = lastThrow(v.log);
  const waiting = v.phase === 'play' && v.step === 'decide' && t !== null;
  useStage.setState({
    ...EMPTY, dice: t ? t.dice : [], lit: waiting && t ? sumOf(t.dice) : null, lines: linesFromLog(v),
    land: useStage.getState().land,
  });
  lastYou = v.you;
  lastYourTurn = v.yourTurn;
  release();
}

function pushLines(texts: string[]): void {
  if (texts.length === 0) return;
  stage({ lines: [...useStage.getState().lines, ...texts.map((text) => ({ id: ++ids, text }))].slice(-6) });
}

function floater(seat: Seat, delta: number): void {
  if (delta === 0) return;
  const f: Floater = { id: ++ids, seat, delta };
  stage({ floaters: [...useStage.getState().floaters, f] });
  setTimeout(() => stage({ floaters: useStage.getState().floaters.filter((x) => x.id !== f.id) }), 1300);
}

function mutateDisplay(fn: (d: Display) => void): void {
  const cur = useStage.getState().display;
  if (!cur) return;
  const d = copyDisplay(cur);
  fn(d);
  stage({ display: d });
}

function doStep(a: Action, s: Step, fast: boolean): void {
  const w = who();
  const hot = snap?.mode === 'hotseat';
  switch (s.kind) {
    case 'tumble': {
      if (a.act !== 'roll') return;
      let tick = 0;
      const faces = (): number[] => a.dice.map((_, d) => tumbleFace(a.seq, tick, d));
      stage({ tumbling: true, dice: faces(), lit: null });
      tumbleTimer = setInterval(() => { tick++; stage({ dice: faces() }); }, 80);
      break;
    }
    case 'land': {
      if (a.act !== 'roll' && a.act !== 'keep') return;
      if (tumbleTimer) { clearInterval(tumbleTimer); tumbleTimer = null; }
      stage({ tumbling: false, dice: a.dice, lit: sumOf(a.dice), land: useStage.getState().land + 1 });
      pushLines(throwLines(a, w));
      if (!hot && !fast && snap?.view && snap.view.you === a.seat) vibrate(20);
      break;
    }
    case 'event': {
      if (a.act !== 'roll' && a.act !== 'keep') return;
      const e = a.events[s.i];
      stage({ pulse: { seat: e.to, card: e.card, id: ++ids } });
      if (s.flights > 0) {
        const fl: Flight = { id: ++ids, from: e.from === null ? 'bank' : e.from, to: e.to, n: s.flights };
        stage({ flights: [...useStage.getState().flights, fl] });
        setTimeout(() => stage({ flights: useStage.getState().flights.filter((x) => x.id !== fl.id) }), 700);
      }
      pushLines(eventLines(e, w));
      break;
    }
    case 'coins': {
      if (a.act !== 'roll' && a.act !== 'keep') return;
      const e = a.events[s.i];
      mutateDisplay((d) => { d.coins[e.to] += e.amount; if (e.from !== null) d.coins[e.from] -= e.amount; });
      if (!fast && e.amount > 0) { floater(e.to, e.amount); if (e.from !== null) floater(e.from, -e.amount); }
      break;
    }
    case 'fade': {
      const keepLit = a.act === 'roll' && a.waits;
      if (!keepLit) stage({ lit: null });
      break;
    }
    case 'drop': {
      if (a.act === 'roll' || a.act === 'keep') return;
      pushLines(turnLines(a, w));
      if (a.act === 'buy') {
        stage({ drop: { seat: a.seat, card: a.card, mark: null, id: ++ids }, lit: null });
        mutateDisplay((d) => { d.cards[a.seat][a.card] = (d.cards[a.seat][a.card] ?? 0) + 1; d.supply[a.card] = Math.max(0, (d.supply[a.card] ?? 0) - 1); });
      } else if (a.act === 'build') {
        stage({ drop: { seat: a.seat, card: null, mark: a.mark, id: ++ids }, lit: null });
        mutateDisplay((d) => { if (!d.marks[a.seat].includes(a.mark)) d.marks[a.seat] = [...d.marks[a.seat], a.mark]; });
      } else stage({ lit: null });
      break;
    }
    case 'pay': {
      if (a.act !== 'buy' && a.act !== 'build') return;
      mutateDisplay((d) => { d.coins[a.seat] -= a.cost; });
      break;
    }
  }
}

function toastsAfter(a: Action): void {
  const v = snap?.view;
  if (!v || !snap) return;
  const ui = useApp.getState();
  const hot = snap.mode === 'hotseat';
  if (a.act === 'buy' || a.act === 'build' || a.act === 'pass') {
    if (a.extraTurn && (hot || a.seat === v.you)) { ui.pushToast(UK.toastExtraTurn); if (!hot) vibrate(30); }
    if (!hot && a.act === 'build' && a.seat !== v.you) {
      const name = nameOf(who(), a.seat);
      if (a.mark === 'star' && v.lastChance) ui.pushToast(fmt(UK.toastLastChance, { name }));
      else if (a.mark !== 'star') ui.pushToast(fmt(UK.toastTheyBuilt, { name, acc: MARK_TEXT[a.mark].acc }));
    }
  }
}

function playOne(a: Action, fast: boolean): Promise<void> {
  return new Promise((resolve) => {
    const script = scriptFor(a, fast ? 'instant' : 'normal');
    const done: boolean[] = script.steps.map(() => false);
    let finished = false;
    const finish = (): void => {
      if (finished) return;
      finished = true;
      for (const t of timers) clearTimeout(t);
      timers = [];
      if (tumbleTimer) { clearInterval(tumbleTimer); tumbleTimer = null; }
      skipFn = null;
      if (a.act === 'roll' || a.act === 'keep') {
        mutateDisplay((d) => { d.coins = [a.coins[0], a.coins[1]]; });
        stage({ tumbling: false, dice: a.dice, lit: a.act === 'roll' && a.waits ? sumOf(a.dice) : null, pulse: null });
      } else stage({ drop: null });
      toastsAfter(a);
      resolve();
    };
    const run = (i: number): void => { if (done[i]) return; done[i] = true; doStep(a, script.steps[i], fast); };
    skipFn = () => { for (let i = 0; i < script.steps.length; i++) run(i); finish(); };
    script.steps.forEach((s, i) => {
      if (s.at <= 0) run(i); else timers.push(setTimeout(() => run(i), s.at));
    });
    if (script.end <= 0) finish(); else timers.push(setTimeout(finish, script.end));
  });
}

async function drain(): Promise<void> {
  if (running) return;
  running = true;
  const gen = generation;
  const v0 = snap?.view;
  if (v0 && useStage.getState().display === null) stage({ display: baselineDisplay(v0, queue) });
  stage({ busy: true, persp: lastYou ?? v0?.you ?? null, finale: false });
  while (queue.length > 0 && gen === generation) {
    const a = queue.shift() as Action;
    await playOne(a, isFast());
    if (gen !== generation) return;
    shownSeq = a.seq;
    if (a.act === 'build' && a.mark === 'star') playedStar = true;
  }
  if (gen !== generation) return;
  running = false;
  const v = snap?.view ?? null;
  stage({ busy: false, display: null, persp: null, pulse: null, finale: !!v && v.phase === 'done' && playedStar });
  if (v) {
    if (snap && snap.mode !== 'hotseat' && v.yourTurn && !lastYourTurn && v.phase === 'play') { useApp.getState().pushToast(UK.toastYourTurn); vibrate(30); }
    lastYou = v.you;
    lastYourTurn = v.yourTurn;
  }
  release();
}

/** Called with every snapshot of the session. */
export function feed(next: Snapshot): void {
  snap = next;
  if (next.link === 'reconnecting' || next.link === 'offline') linkWasDown = true;
  const v = next.view;
  if (!v) {
    if (lastGame !== null || useStage.getState().lines.length > 0) { clearAll(); generation++; queue = []; running = false; knownSeq = shownSeq = 0; useStage.setState({ ...EMPTY }); release(); }
    lastGame = null; lastPhase = null; lastYou = null; lastYourTurn = false; linkWasDown = false;
    return;
  }
  const wasPlaying = lastPhase === 'play' && lastGame === v.game;
  lastPhase = v.phase;
  if (lastGame === null || v.game !== lastGame || (linkWasDown && next.link === 'online')) {
    lastGame = v.game;
    linkWasDown = false;
    jump(v);
    return;
  }
  const fresh = v.log.filter((a) => a.seq > knownSeq);
  if (fresh.length === 0) {
    if (!running && queue.length === 0) { lastYou = v.you; lastYourTurn = v.yourTurn; }
    return;
  }
  if (queue.length + fresh.length > 3) { jump(v); if (v.phase === 'done' && wasPlaying) stage({ finale: true }); return; }
  knownSeq = fresh[fresh.length - 1].seq;
  queue.push(...fresh);
  void drain();
}

export function resetPlayer(): void {
  clearAll(); generation++; queue = []; running = false; knownSeq = shownSeq = 0; lastGame = null; lastPhase = null; lastYou = null; snap = null;
  useStage.setState({ ...EMPTY });
  release();
}

export const displayTable = (v: GameView, d: Display | null): Pick<GameView, 'coins' | 'cards' | 'marks' | 'supply'> => d ?? v;
