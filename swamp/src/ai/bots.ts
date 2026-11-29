// The two bots (docs/PLAN.md 7). Pure: a bot gets a `Sight` (public information only) and returns a move.
// «Кума Жаба» (toad) is greedy: the most points right now. «Стара Мокрина» (crone) values what a land may still become,
// what her slot is worth in the next round, and what the tile is worth to the other player.
import type { BotKind, Intent, Placement, Seat, TileDef } from '../shared/types';
import { boxOf, type Grid, idx, legalPlacements, putTile, regionsOf, scoreGrid, takeTile } from '../engine/land';

export interface Sight {
  size: number;
  bonusCosy: number;                               // 0 when bonuses are off
  bonusFrugal: number;
  me: Seat;
  grids: [Grid, Grid];
  drowned: [number, number];                       // how many tiles each seat has drowned
  row: { tile: TileDef; by: Seat | null }[];
  nextRow: TileDef[];                              // empty in the last round
  order: Seat[];
  pick: number;
}
export type Move = Extract<Intent, { t: 'place' } | { t: 'drown' }>;

/** Tuned in scripts/balance.ts; see docs/BALANCE.md. */
export const CRONE = {
  grow: 0.45,         // per wisp of a region, per open cell next to it (up to `growCap`)
  growCap: 3,
  seed: 0.3,          // a wispless region: per cell, times the odds that a wisp of this terrain still comes
  hole: 1.2,          // an empty cell that no tile can ever fill
  cosy: 0.5,          // per filled cell around the hut, as a share of the bonus / 8
  order: 0.5,         // weight of the next-round pick position
  deny: 0.6,          // weight of what the tile is worth to the other player
} as const;
/** Rough share of cells with a wisp, per terrain code 1..6 (from the tile set). */
const WISP_ODDS = [0, 0.15, 0.22, 0.27, 0.31, 0.75, 0.83];

type Eval = (g: Grid) => number;

function deadHoles(g: Grid, size: number): number {
  const x0 = g.maxX - size + 1, x1 = g.minX + size - 1, y0 = g.maxY - size + 1, y1 = g.minY + size - 1;
  const free = (x: number, y: number): boolean => x >= x0 && x <= x1 && y >= y0 && y <= y1 && g.t[idx(x, y)] === 0;
  let n = 0;
  for (let y = g.minY; y <= g.maxY; y++) {
    for (let x = g.minX; x <= g.maxX; x++) {
      if (g.t[idx(x, y)] !== 0) continue;
      if (!free(x + 1, y) && !free(x - 1, y) && !free(x, y + 1) && !free(x, y - 1)) n++;
    }
  }
  return n;
}

export function croneEval(g: Grid, size: number, bonusCosy: number): number {
  let v = 0;
  for (const r of regionsOf(g, size)) {
    v += r.size * r.wisps;
    if (r.wisps > 0) v += CRONE.grow * r.wisps * Math.min(r.open, CRONE.growCap);
    else v += CRONE.seed * r.size * WISP_ODDS[r.code] * Math.min(r.open, 2) / 2;
  }
  v -= CRONE.hole * deadHoles(g, size);
  if (bonusCosy > 0) {
    let around = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (g.t[idx(dx, dy)] !== 0) around++;
    v += CRONE.cosy * (bonusCosy / 8) * (around - 1);
  }
  return v;
}

interface Best { gain: number; spot: Placement | null }

/** The best spot of one tile by `ev`; spot null = the tile cannot be placed (gain = drownGain). */
function bestSpot(g: Grid, tile: TileDef, size: number, ev: Eval, base: number, drownGain: number, rnd: () => number): Best {
  const spots = legalPlacements(g, tile, size);
  if (spots.length === 0) return { gain: drownGain, spot: null };
  let best: Best = { gain: -Infinity, spot: null };
  const box = boxOf(g);
  for (const p of spots) {
    putTile(g, tile, p);
    const gain = ev(g) - base + rnd() * 1e-3;
    takeTile(g, p, box);
    if (gain > best.gain) best = { gain, spot: p };
  }
  return best;
}

function toMove(tile: TileDef, spot: Placement | null): Move {
  return spot ? { t: 'place', tile: tile.id, x: spot.x, y: spot.y, dir: spot.dir } : { t: 'drown', tile: tile.id };
}

function toad(s: Sight, rnd: () => number): Move {
  const g = s.grids[s.me];
  const base = scoreGrid(g);
  let pick: { v: number; move: Move } | null = null;
  for (const slot of s.row) {
    if (slot.by !== null) continue;
    const b = bestSpot(g, slot.tile, s.size, scoreGrid, base, -1, rnd);
    const v = b.gain + 0.05 * (slot.tile.a.w + slot.tile.b.w);
    if (!pick || v > pick.v) pick = { v, move: toMove(slot.tile, b.spot) };
  }
  return pick!.move;
}

function crone(s: Sight, rnd: () => number): Move {
  const me = s.me, opp = (1 - me) as Seat;
  const g = s.grids[me], og = s.grids[opp];
  const ev: Eval = (x) => croneEval(x, s.size, s.bonusCosy);
  const base = ev(g);
  const drownGain = (seat: Seat): number => -(s.drowned[seat] === 0 ? s.bonusFrugal : 0) - 1.5;

  // What each slot is worth as a pick position in the next round: my k-th best tile of the visible next row.
  const nextGains = s.nextRow.map((t) => bestSpot(g, t, s.size, ev, base, drownGain(me), rnd).gain).sort((a, b) => b - a);
  // What each free tile is worth to the other player, if they still pick in this round.
  const oppPicksLater = s.order.slice(s.pick + 1).includes(opp);
  const oppBase = ev(og);
  const oppGain = s.row.map((slot) => (slot.by === null && oppPicksLater ? bestSpot(og, slot.tile, s.size, ev, oppBase, drownGain(opp), rnd).gain : -Infinity));

  let pick: { v: number; move: Move } | null = null;
  s.row.forEach((slot, i) => {
    if (slot.by !== null) return;
    const b = bestSpot(g, slot.tile, s.size, ev, base, drownGain(me), rnd);
    let v = b.gain;
    if (nextGains.length > i) v += CRONE.order * nextGains[i];
    if (oppPicksLater) {
      let other = -Infinity;
      oppGain.forEach((x, j) => { if (j !== i && x > other) other = x; });
      if (other > -Infinity) v += CRONE.deny * Math.max(0, oppGain[i] - other);
    }
    if (!pick || v > pick.v) pick = { v, move: toMove(slot.tile, b.spot) };
  });
  return pick!.move;
}

/** A uniformly random legal move; used by the sim as the bottom of the skill ladder. */
export function randomMove(s: Sight, rnd: () => number): Move {
  const free = s.row.filter((x) => x.by === null);
  const tile = free[Math.floor(rnd() * free.length)].tile;
  const spots = legalPlacements(s.grids[s.me], tile, s.size);
  return toMove(tile, spots.length ? spots[Math.floor(rnd() * spots.length)] : null);
}

export function chooseMove(kind: BotKind, s: Sight, rnd: () => number): Move {
  return kind === 'crone' ? crone(s, rnd) : toad(s, rnd);
}
