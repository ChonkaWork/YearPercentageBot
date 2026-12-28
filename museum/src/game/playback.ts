// What is shown between two views, and when (docs/PLAN.md 6). Pure: the timers and the flights live in src/ui/table.
//
// A step is one thing that happens (`Step.head`) with everything that follows from it (`Step.then`). While it plays, its
// entries are put onto the shown table one after another: a `Moment` starts a flight at `t` and changes the table at `land`.
import { applyEntry, entriesBetween, isDanger, stepsOf, type Shown, type Step } from '../engine/replay.ts';
import { other, type GameView, type LogEntry, type Seat } from '../shared/types.ts';

/** More entries than this waiting: jump to the last danger phase. */
export const MAX_WAITING = 40;
/** In the first two danger phases of a device everything takes longer. */
export const SLOW = 1.5;
export const SLOW_PHASES = 2;
/** After the intro the table comes first, then the museum moves. */
export const AFTER_INTRO_MS = 300;
/** Between two consequences of one step. */
const APART = 250;

const MS: Partial<Record<LogEntry['k'], number>> = {
  night: 0, turn: 500, dawn: 1600, late: 1600, event: 1900, act: 1400, walk: 1400, wake: 1000, aide: 1000, knack: 1000,
  play: 600, toss: 1100, calm: 600, buy: 800, end: 500, won: 1200, lost: 0,
};
/** My own moves are quick: I know what I did. */
const OWN_MS: Partial<Record<LogEntry['k'], number>> = { play: 175, calm: 175, buy: 225, knack: 150 };
/** How long the head of a step stands before its consequences begin. */
const LEAD: Partial<Record<LogEntry['k'], number>> = { event: 550, act: 450, walk: 550, dawn: 500, aide: 300, knack: 300, play: 200, toss: 400, calm: 330, end: 200, turn: 100, wake: 500 };
/** Entries that fly to their place before they count. */
const FLY: Partial<Record<LogEntry['k'], number>> = { mess: 320, pool: 320, calm: 280, gift: 320 };

export const BACK_MS = 1300;
export const DOZE_MS = 900;

/** Who does what the step shows: the seat on turn, or the partner who tosses a card. */
export function actorOf(s: Step): Seat { return s.head.k === 'toss' ? other(s.head.seat) : s.head.seat; }
/** What the caretakers do by themselves. The input is never blocked by it. */
export function isMove(s: Step): boolean {
  const { k } = s.head;
  return k === 'play' || k === 'toss' || k === 'buy' || k === 'calm' || (k === 'knack' && s.head.who !== 'hnat');
}
/** Shown big, on the stage: the museum, and what works by itself at the start of a turn (docs/PLAN.md 2.3 A, B). */
export function onStage(s: Step): boolean {
  const e = s.head;
  return isDanger(s) || e.k === 'aide' || e.k === 'lost' || (e.k === 'knack' && e.who === 'hnat') || (e.k === 'turn' && (e.coins !== 0 || e.str !== 0));
}

export interface Moment { t: number; land: number; e: LogEntry }
export interface Pace { own: boolean; slow: boolean; still: boolean }

/** The entries of a step in time, and how long the step takes. */
export function timeline(s: Step, p: Pace): { ms: number; moments: Moment[] } {
  const back = s.then.some((e) => e.k === 'back');
  const quick = p.own && isMove(s) && !back;
  const f = (quick ? 0.5 : 1) * (p.slow && !isMove(s) ? SLOW : 1);
  const fly = (e: LogEntry): number => (p.still ? 0 : (FLY[e.k] ?? 0) * f);
  const gift = s.head.k === 'turn' && onStage(s);
  const moments: Moment[] = [{ t: 0, land: fly(s.head), e: s.head }];
  let t = (LEAD[s.head.k] ?? 100) * f;
  let doze = 0;
  for (const e of s.then) {
    if (e.k === 'doze') { t += 350 * f; doze += DOZE_MS * f; }
    if (e.k === 'back') t += 80;
    if (e.k === 'mess' && e.by.k === 'back') t += 350;           // the dome first, then the dust
    moments.push({ t, land: t + fly(e), e });
    t += APART * f;
  }
  const base = gift ? 1300 : quick ? OWN_MS[s.head.k] ?? 175 : (MS[s.head.k] ?? 350) * (p.slow && !isMove(s) ? SLOW : 1);
  const last = moments.reduce((n, m) => Math.max(n, m.land), 0);
  const rest = quick ? 0 : isMove(s) || s.head.k === 'end' ? 150 : 350 * f;
  return { ms: Math.round(Math.max(base + doze, back ? BACK_MS : 0, last + rest)), moments };
}

export const shownOf = (v: GameView): Shown => ({ setup: v.setup, turn: v.turn, turnNo: v.turnNo, halls: v.halls, roam: v.roam, players: v.players, pool: v.pool, tossed: v.tossed, knack: v.knack, store: v.store, events: v.events, order: v.order });
export const entriesOf = (s: Step): LogEntry[] => [s.head, ...s.then];
export function applySteps(t: Shown, steps: readonly Step[]): Shown { return steps.flatMap(entriesOf).reduce(applyEntry, t); }

/** The steps from the view that was shown last to the next one. Null: show the new view at once. */
export function playbackOf(prev: GameView | null, next: GameView): Step[] | null {
  const entries = entriesBetween(prev, next);
  if (!entries) return null;
  return stepsOf(entries).filter((s) => s.head.k !== 'night');
}

const waiting = (q: readonly Step[]): number => q.reduce((n, s) => n + 1 + s.then.length, 0);

/** Too much is waiting (a phone was asleep): what lies before the last turn is put on the table at once. */
export function catchUp(shown: Shown, queue: Step[]): { shown: Shown; queue: Step[] } {
  if (waiting(queue) <= MAX_WAITING) return { shown, queue };
  let from = queue.length - 1;
  while (from > 0 && queue[from].head.k !== 'turn') from -= 1;
  const cut = from > 0 ? from : queue.length - 1;
  return { shown: applySteps(shown, queue.slice(0, cut)), queue: queue.slice(cut) };
}

/** «Далі»: everything that is left is put on the table, but a lost night still waits for its own tap. The step before the loss
 *  (its reason) stays with it. */
export function skipAll(shown: Shown, queue: Step[]): { shown: Shown; queue: Step[] } {
  const last = queue.length - 1;
  if (last < 0 || queue[last].head.k !== 'lost') return { shown: applySteps(shown, queue), queue: [] };
  return { shown: applySteps(shown, queue.slice(0, last)), queue: queue.slice(last) };
}
