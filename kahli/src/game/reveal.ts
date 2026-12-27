// The staged reveal at the end of the game (docs/PLAN.md 12). Pure: `revealScript(view, ctx)` lists what happens when;
// `revealFrame(script, t)` is the picture at time t. `Reveal.tsx` only drives a clock and draws the frame.
import { RULES } from '../content/rules';
import { UK, fmt } from '../content/uk';
import { COLORS, type Color, type GameView, type Seat } from '../shared/types';

export interface RevealCtx { names: readonly [string | null, string | null]; viewer: Seat; shared: boolean }

export interface RevealSeat {
  name: string;
  wall: (Color | null)[][];
  before: number;                // score before the bonuses
  total: number;
  rows: number[];                // indices of the full rows
  cols: number[];                // indices of the full columns
  colors: Color[];               // kinds with all five tiles on the stove
  bonus: number;
}

export type RevealEvent = { at: number } & (
  | { k: 'close' }
  | { k: 'row'; seat: Seat; row: number; n: number; points: number }            // cumulative count and points of rows
  | { k: 'col'; seat: Seat; col: number; n: number; points: number }
  | { k: 'colors'; seat: Seat; n: number; points: number }
  | { k: 'nobonus'; seat: Seat }
  | { k: 'total' }
  | { k: 'table' }
);

export interface RevealScript {
  seats: [RevealSeat, RevealSeat];
  events: RevealEvent[];
  ms: number;                    // when the table appears
  stuck: boolean;
  winner: Seat | null;
  headline: string;
  sub: string[];                 // the tie-break line, the loser's line
}

export const REVEAL_MS = { rows: 1200, per: 300, hold: 500, colors: 800, total: 800, table: 800 } as const;

function seatData(v: GameView, seat: Seat, ctx: RevealCtx): RevealSeat {
  const r = v.result!.scores[seat];
  const wall = v.players[seat].wall;
  const rows = wall.map((row, i) => (row.every((t) => t !== null) ? i : -1)).filter((i) => i >= 0);
  const cols = [0, 1, 2, 3, 4].filter((c) => wall.every((row) => row[c] !== null));
  const colors = COLORS.filter((k) => wall.flat().filter((t) => t === k).length === 5);
  return { name: ctx.names[seat] ?? '', wall, before: r.score - r.bonus.points, total: r.score, rows, cols, colors, bonus: r.bonus.points };
}

export function revealScript(v: GameView, ctx: RevealCtx): RevealScript {
  const res = v.result!;
  const seats: [RevealSeat, RevealSeat] = [seatData(v, 0, ctx), seatData(v, 1, ctx)];
  const events: RevealEvent[] = [{ at: 0, k: 'close' }];
  let t = REVEAL_MS.rows;
  for (const kind of ['row', 'col'] as const) {
    const lists = kind === 'row' ? [seats[0].rows, seats[1].rows] : [seats[0].cols, seats[1].cols];
    const most = Math.max(lists[0].length, lists[1].length);
    if (most === 0) continue;
    for (const seat of [0, 1] as Seat[]) {
      lists[seat].forEach((idx, i) => {
        const n = i + 1;
        const points = n * (kind === 'row' ? RULES.bonusRow : RULES.bonusCol);
        events.push(kind === 'row' ? { at: t + i * REVEAL_MS.per, k: 'row', seat, row: idx, n, points } : { at: t + i * REVEAL_MS.per, k: 'col', seat, col: idx, n, points });
      });
    }
    t += most * REVEAL_MS.per + REVEAL_MS.hold;
  }
  const anyColors = seats.some((s) => s.colors.length > 0);
  const nobonus = ([0, 1] as Seat[]).filter((s) => seats[s].bonus === 0);
  if (anyColors || nobonus.length > 0) {
    for (const seat of [0, 1] as Seat[]) {
      const n = seats[seat].colors.length;
      if (n > 0) events.push({ at: t, k: 'colors', seat, n, points: n * RULES.bonusColor });
    }
    for (const seat of nobonus) events.push({ at: t, k: 'nobonus', seat });
    t += REVEAL_MS.colors;
  }
  events.push({ at: t, k: 'total' });
  t += REVEAL_MS.total;
  events.push({ at: t, k: 'table' });
  events.sort((a, b) => a.at - b.at);      // stable: the order of seats within one moment stays

  const winner = res.winner;
  const sub: string[] = [];
  let headline: string;
  if (winner === null) headline = UK.revealDraw;
  else {
    headline = !ctx.shared && winner === ctx.viewer ? UK.revealWinnerYou : fmt(UK.revealWinner, { name: ctx.names[winner] ?? '' });
    if (res.decidedBy === 'rows') sub.push(fmt(UK.revealTieRows, { name: ctx.names[winner] ?? '' }));
    if (!ctx.shared && winner !== ctx.viewer) sub.push(UK.revealLoserYou);
  }
  const stuck = v.log.some((e) => e.k === 'stuck');
  return { seats, events, ms: t, stuck, winner, headline, sub };
}

export interface RevealFrame {
  stage: 'close' | 'rows' | 'cols' | 'colors' | 'total' | 'table';
  score: [number, number];                 // the number shown for each seat
  rows: [number[], number[]];              // outlined rows
  cols: [number[], number[]];              // outlined columns
  colorsLit: [boolean, boolean];           // the sweep over the complete kinds has happened
  text: [string | null, string | null];    // the line under each stove
  total: boolean;                          // totals popped, the winner shown
}

export function revealFrame(sc: RevealScript, t: number): RevealFrame {
  const f: RevealFrame = { stage: 'close', score: [sc.seats[0].before, sc.seats[1].before], rows: [[], []], cols: [[], []], colorsLit: [false, false], text: [null, null], total: false };
  const gained: [number, number] = [0, 0];
  const rowPts: [number, number] = [0, 0];
  const colPts: [number, number] = [0, 0];
  const colorPts: [number, number] = [0, 0];
  for (const e of sc.events) {
    if (e.at > t) break;
    switch (e.k) {
      case 'row': f.stage = 'rows'; f.rows[e.seat].push(e.row); rowPts[e.seat] = e.points; f.text[e.seat] = fmt(UK.revealRows, { n: e.n, points: e.points }); break;
      case 'col': f.stage = 'cols'; f.cols[e.seat].push(e.col); colPts[e.seat] = e.points; f.text[e.seat] = fmt(UK.revealCols, { n: e.n, points: e.points }); break;
      case 'colors': f.stage = 'colors'; f.colorsLit[e.seat] = true; colorPts[e.seat] = e.points; f.text[e.seat] = fmt(UK.revealColors, { n: e.n, points: e.points }); break;
      case 'nobonus': f.stage = 'colors'; f.text[e.seat] = UK.revealNoBonus; break;
      case 'total': f.stage = 'total'; f.total = true; break;
      case 'table': f.stage = 'table'; break;
      default: break;
    }
  }
  for (const s of [0, 1] as const) { gained[s] = rowPts[s] + colPts[s] + colorPts[s]; f.score[s] = sc.seats[s].before + gained[s]; }
  if (f.total) { f.score = [sc.seats[0].total, sc.seats[1].total]; f.text = [null, null]; }
  return f;
}
