// The end of a round as a script (docs/PLAN.md 6). Pure: two consecutive views in, a list of steps out; the overlay plays it.
// The script is a function of (the last draft view, the newest view): in the free stove it grows as the players choose columns,
// so the overlay remembers which steps it has played by their `key`, not by their position.
import { RULES } from '../content/rules';
import { KIND_UK, UK, fmt } from '../content/uk';
import type { Board, FloorItem, GameView, LogEntry, PlaceRequest, Seat } from '../shared/types';

type TileEntry = Extract<LogEntry, { k: 'tile' }>;
type DumpEntry = Extract<LogEntry, { k: 'dump' }>;
type FloorEntry = Extract<LogEntry, { k: 'floor' }>;
type PickEntry = Extract<LogEntry, { k: 'pick' }>;

export type TilingStep =
  | { k: 'board'; seat: Seat }                                                                  // switch to this seat's board (zero time)
  | { k: 'tile'; seat: Seat; entry: TileEntry; before: number }                                  // score before the tile
  | { k: 'dump'; seat: Seat; entry: DumpEntry }
  | { k: 'none'; seat: Seat }                                                                    // no full shelf: tilingNothing
  | { k: 'floor'; seat: Seat; entry: FloorEntry | null; slots: FloorItem[]; before: number; rowDone: boolean; stays: boolean }   // null = no shards
  | { k: 'choose'; seat: Seat; req: PlaceRequest }                                               // free stove: wait for the seat (5.3)
  | { k: 'next'; round: number; first: Seat };                                                   // tilingNextRound / tilingNextRoundYou

/** How long each step is shown (docs/PLAN.md 6). `choose` has no timer. */
export const STEP_MS = { tile: 900, none: 700, dump: 900, floor: 1200, next: 900 } as const;
/** The overlay opens this long after the view of the last pick, so that the pick's tiles can land first. */
export const OPEN_DELAY_MS = 300;

export function stepMs(s: TilingStep): number {
  switch (s.k) {
    case 'board': case 'choose': return 0;
    default: return STEP_MS[s.k];
  }
}

/** A stable name of a step: the same step gets the same key when the script grows (the overlay's "already played" list). */
export function stepKey(s: TilingStep): string {
  switch (s.k) {
    case 'board': return `board:${s.seat}`;
    case 'tile': return `tile:${s.entry.seq}`;
    case 'dump': return `dump:${s.entry.seq}`;
    case 'none': return `none:${s.seat}`;
    case 'floor': return `floor:${s.seat}`;
    case 'choose': return `choose:${s.seat}:${s.req.row}`;
    case 'next': return `next:${s.round}`;
  }
}

const cloneBoard = (b: Board): Board => ({
  shelves: b.shelves.map((x) => ({ color: x.color, n: x.n })), wall: b.wall.map((r) => r.slice()), floor: b.floor.slice(),
  score: b.score, gained: b.gained, lost: b.lost,
});

/** The log entries written after `prev` was sent. */
function fresh(prev: GameView, next: GameView): LogEntry[] { return next.log.filter((e) => e.seq > prev.seq); }

function lastPick(prev: GameView, next: GameView): PickEntry | null {
  let found: PickEntry | null = null;
  for (const e of fresh(prev, next)) if (e.k === 'pick') found = e;
  return found;
}

/** `prev`'s boards with the last pick of `next.log` applied: the boards as they stood when the draft ended. */
export function boardsAfterDraft(prev: GameView, next: GameView): [Board, Board] {
  const boards: [Board, Board] = [cloneBoard(prev.players[0]), cloneBoard(prev.players[1])];
  const e = lastPick(prev, next);
  if (!e) return boards;
  const b = boards[e.seat];
  if (e.rooster && b.floor.length < RULES.floor.length) b.floor.push('rooster');
  if (e.to !== 'floor') { b.shelves[e.to].color = e.color; b.shelves[e.to].n += e.placed; }
  for (let i = 0; i < e.broke; i++) b.floor.push(e.color);
  return boards;
}

/** The board after one step. */
export function applyStep(board: Board, step: TilingStep): Board {
  const b = cloneBoard(board);
  switch (step.k) {
    case 'tile': {
      const e = step.entry;
      b.wall[e.row][e.col] = e.color;
      b.shelves[e.row] = { color: null, n: 0 };
      b.score = e.score; b.gained += e.points;
      break;
    }
    case 'dump': {
      const e = step.entry;
      b.shelves[e.row] = { color: null, n: 0 };
      for (let i = 0; i < e.broke; i++) b.floor.push(e.color);
      break;
    }
    case 'floor':
      if (step.entry) { b.floor = []; b.score = step.entry.score; b.lost += step.entry.lost; }
      break;
    default: break;
  }
  return b;
}

/** The two boards before step number `upto` of the script (what the overlay shows while that step starts). */
export function boardsBefore(start: [Board, Board], script: readonly TilingStep[], upto: number): [Board, Board] {
  const boards: [Board, Board] = [start[0], start[1]];
  for (let i = 0; i < upto && i < script.length; i++) {
    const s = script[i];
    if (s.k === 'board' || s.k === 'next') continue;
    boards[s.seat] = applyStep(boards[s.seat], s);
  }
  return boards;
}

/**
 * The script for the end of the round that `next` shows, given the last draft view `prev` (the view before the pick that ended the draft).
 * `order`: whose board plays first (default: mine, then the opponent's; hot seat passes the round's opener first).
 * Returns [] when `next` does not follow `prev` by exactly one pick.
 */
export function tilingScript(prev: GameView, next: GameView, order?: [Seat, Seat]): TilingStep[] {
  if (prev.phase !== 'draft' || prev.game !== next.game) return [];
  const pick = lastPick(prev, next);
  if (!pick || pick.seq !== prev.seq + 1) return [];
  const seats: [Seat, Seat] = order ?? [next.you, next.you === 0 ? 1 : 0];
  const entries = fresh(prev, next);
  const boards = boardsAfterDraft(prev, next);
  const complete = next.phase !== 'wall';
  const steps: TilingStep[] = [];
  for (const seat of seats) {
    steps.push({ k: 'board', seat });
    let before = boards[seat].score;
    let any = false;
    for (const e of entries) {
      if (e.seat !== seat) continue;
      if (e.k === 'tile') { const s: TilingStep = { k: 'tile', seat, entry: e, before }; steps.push(s); before = e.score; boards[seat] = applyStep(boards[seat], s); any = true; }
      else if (e.k === 'dump') { const s: TilingStep = { k: 'dump', seat, entry: e }; steps.push(s); boards[seat] = applyStep(boards[seat], s); any = true; }
    }
    const pending = next.toPlace[seat];
    if (pending) { steps.push({ k: 'choose', seat, req: pending }); continue; }
    if (!any) steps.push({ k: 'none', seat });
    if (complete) {
      const entry = entries.find((e): e is FloorEntry => e.k === 'floor' && e.seat === seat) ?? null;
      const rowDone = entries.some((e) => e.k === 'last' && e.seat === seat);
      const step: TilingStep = {
        k: 'floor', seat, entry, slots: boards[seat].floor.slice(), before: boards[seat].score, rowDone,
        stays: next.phase === 'draft' && boards[seat].shelves.some((s) => s.n > 0),
      };
      steps.push(step);
      boards[seat] = applyStep(boards[seat], step);
    }
  }
  if (complete && next.phase === 'draft') steps.push({ k: 'next', round: next.round, first: next.first });
  return steps;
}

/** The steps that only wait for a choice, for a view with no draft view before it (a reload in the wall phase). */
export function chooseOnlyScript(view: GameView, seats: readonly Seat[]): TilingStep[] {
  const out: TilingStep[] = [];
  for (const seat of seats) {
    const req = view.toPlace[seat];
    if (req) out.push({ k: 'board', seat }, { k: 'choose', seat, req });
  }
  return out;
}

// ---------- the words ----------

export interface CaptionCtx { names: readonly [string | null, string | null]; viewer: Seat; shared: boolean }   // shared = hot seat

export function boardTitle(seat: Seat, ctx: CaptionCtx): string {
  return !ctx.shared && seat === ctx.viewer ? UK.tilingBoardYours : fmt(UK.tilingBoardTheirs, { name: ctx.names[seat] ?? '' });
}

/** The arithmetic of one tile in plain words (log entry → string). */
export function tileSum(e: Pick<TileEntry, 'h' | 'v' | 'points'>): string {
  if (e.h > 1 && e.v > 1) return fmt(UK.tilingBoth, { h: e.h, v: e.v, n: e.points });
  if (e.h > 1) return fmt(UK.tilingRow, { h: e.h });
  if (e.v > 1) return fmt(UK.tilingCol, { v: e.v });
  return UK.tilingAlone;
}

/** «1 + 1 + 2», the rooster's slot marked with its word. */
export function floorSum(slots: readonly FloorItem[]): string {
  return slots.map((it, i) => `${RULES.floor[i]}${it === 'rooster' ? ` (${UK.tilingRoosterWord})` : ''}`).join(' + ');
}

export interface Caption { lines: string[]; gold: string | null }

/** The caption of a step: up to three lines, then an optional gold line. */
export function captionOf(step: TilingStep, ctx: CaptionCtx): Caption {
  switch (step.k) {
    case 'tile':
      return { lines: [fmt(UK.tilingShelf, { n: step.entry.row + 1, kind: KIND_UK[step.entry.color].name }), tileSum(step.entry)], gold: null };
    case 'none': return { lines: [UK.tilingNothing], gold: null };
    case 'dump': return { lines: [fmt(UK.tilingDump, { n: step.entry.row + 1, kind: KIND_UK[step.entry.color].name })], gold: null };
    case 'floor': {
      const lines: string[] = [];
      const e = step.entry;
      if (!e || step.slots.length === 0) lines.push(UK.tilingFloorNone);
      else {
        const sum = floorSum(step.slots);
        lines.push(fmt(e.lost < e.penalty ? UK.tilingFloorClamp : UK.tilingFloor, { sum, n: e.penalty, lost: e.lost }));
      }
      if (step.stays) lines.push(UK.tilingStays);
      return { lines, gold: step.rowDone ? UK.tilingRowDone : null };
    }
    case 'choose': {
      const mine = ctx.shared || step.seat === ctx.viewer;
      return { lines: [mine ? fmt(UK.hintPlace, { row: step.req.row + 1, kind: KIND_UK[step.req.color].name }) : fmt(UK.hintPlaceWait, { name: ctx.names[step.seat] ?? '' })], gold: null };
    }
    case 'next':
      return { lines: [step.first === ctx.viewer && !ctx.shared ? fmt(UK.tilingNextRoundYou, { n: step.round }) : fmt(UK.tilingNextRound, { n: step.round, name: ctx.names[step.first] ?? '' })], gold: null };
    case 'board': return { lines: [], gold: null };
  }
}

/** The score line of a step: «12 → 16» where something changed, else just the number. */
export function scoreText(before: number, after: number): string {
  return before === after ? String(after) : fmt(UK.tilingScore, { before, after });
}
