// Bots (docs/PLAN.md 7). `chooseIntent` is the only entry point: it returns one legal intent for the seat to move.
// greedy: best immediate value, snug placement. strong: the same placement plus hole avoidance, and a short look-ahead
// over the open circle (the game has no hidden information and no dice after the shuffle).
import type { Content } from '../engine/engine.ts';
import { orientations, type Orient } from '../engine/geometry.ts';
import type { BotLevel, GameState, Intent, Seat } from '../shared/types.ts';

export interface BotParams {
  depth: number;        // actions looked ahead (strong)
  tv: number;           // worth of one step of time still to spend
  wq: number;           // weight of the ragged-quilt penalty
  wc: number;           // weight of the progress towards the cat's square
  topK: number;         // placements re-ranked by the hole penalty
  greedyTv: number;     // greedy: price of a step
  rollout: number;      // 1: a leaf is scored by playing the game out with the greedy rule; 0: by the static estimate
  noPass: number;       // 1: never passes while a patch can be bought (sim baseline only)
}
export const BOT_PARAMS: BotParams = { depth: 4, tv: 2.5, wq: 1, wc: 0.5, topK: 6, greedyTv: 1, rollout: 1, noPass: 0 };

interface Prep {
  o: Orient;
  halo: number[];       // flat [dx, dy] pairs: one entry per outer edge of the patch
}
interface PiecePrep { id: string; cost: number; time: number; spiders: number; area: number; orients: Prep[] }
interface Place { o: Orient; x: number; y: number; rows: number[] }

const prepCache = new WeakMap<Content, { list: PiecePrep[]; index: Map<string, number> }>();

function prep(c: Content): { list: PiecePrep[]; index: Map<string, number> } {
  const hit = prepCache.get(c);
  if (hit) return hit;
  const list = c.pieces.map((p) => ({
    id: p.id, cost: p.cost, time: p.time, spiders: p.spiders, area: p.cells.length,
    orients: orientations(p).map((o) => {
      const own = new Set(o.cells.map(([x, y]) => x + ',' + y));
      const halo: number[] = [];
      for (const [x, y] of o.cells) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!own.has((x + dx) + ',' + (y + dy))) halo.push(x + dx, y + dy);
        }
      }
      return { o, halo };
    }),
  }));
  const out = { list, index: new Map(list.map((p, i) => [p.id, i])) };
  prepCache.set(c, out);
  return out;
}

function filledAt(rows: readonly number[], x: number, y: number, grid: number): boolean {
  return x < 0 || y < 0 || x >= grid || y >= grid || ((rows[y] >> x) & 1) === 1;
}

/** Penalty for small sealed pockets: they can only be closed by a bonus patch or a tiny piece. */
export function raggedness(rows: readonly number[], grid: number): number {
  const seen = new Array<number>(grid).fill(0);
  let pen = 0;
  const stack: number[] = [];
  for (let y0 = 0; y0 < grid; y0++) {
    for (let x0 = 0; x0 < grid; x0++) {
      if (((rows[y0] | seen[y0]) >> x0) & 1) continue;
      let size = 0;
      stack.push(x0, y0);
      seen[y0] |= 1 << x0;
      while (stack.length) {
        const y = stack.pop()!;
        const x = stack.pop()!;
        size++;
        if (x > 0 && !(((rows[y] | seen[y]) >> (x - 1)) & 1)) { seen[y] |= 1 << (x - 1); stack.push(x - 1, y); }
        if (x < grid - 1 && !(((rows[y] | seen[y]) >> (x + 1)) & 1)) { seen[y] |= 1 << (x + 1); stack.push(x + 1, y); }
        if (y > 0 && !(((rows[y - 1] | seen[y - 1]) >> x) & 1)) { seen[y - 1] |= 1 << x; stack.push(x, y - 1); }
        if (y < grid - 1 && !(((rows[y + 1] | seen[y + 1]) >> x) & 1)) { seen[y + 1] |= 1 << x; stack.push(x, y + 1); }
      }
      if (size === 1) pen += 2.5;
      else if (size === 2) pen += 1.5;
      else if (size === 3) pen += 1;
      else if (size === 4) pen += 0.5;
    }
  }
  return pen;
}

/** Cells covered in the best catSize x catSize window. */
function bestWindow(rows: readonly number[], size: number, grid: number): number {
  const mask = (1 << size) - 1;
  let best = 0;
  for (let y = 0; y + size <= grid; y++) {
    for (let x = 0; x + size <= grid; x++) {
      let n = 0;
      for (let r = 0; r < size; r++) { let v = (rows[y + r] >> x) & mask; while (v) { v &= v - 1; n++; } }
      if (n > best) best = n;
    }
  }
  return best;
}

class Brain {
  readonly grid: number;
  readonly pieces: PiecePrep[];
  readonly index: Map<string, number>;
  private placeCache = new Map<string, Place | null>();
  private ragCache = new Map<string, number>();
  constructor(readonly c: Content, readonly P: BotParams, readonly smart: boolean) {
    const pr = prep(c);
    this.grid = c.rules.grid; this.pieces = pr.list; this.index = pr.index;
  }

  size(): number { return this.placeCache.size + this.ragCache.size; }

  rag(rows: readonly number[]): number {
    const key = rows.join(',');
    let v = this.ragCache.get(key);
    if (v === undefined) { v = raggedness(rows, this.grid); this.ragCache.set(key, v); }
    return v;
  }

  /** Best spot for a patch: most edges touching the quilt border or other patches; the strong bot also avoids sealing pockets. */
  place(rows: readonly number[], pi: number): Place | null {
    const key = pi + '|' + rows.join(',');
    const hit = this.placeCache.get(key);
    if (hit !== undefined) return hit;
    const g = this.grid;
    const cands: { o: Orient; x: number; y: number; contact: number }[] = [];
    for (const { o, halo } of this.pieces[pi].orients) {
      for (let y = 0; y + o.h <= g; y++) {
        for (let x = 0; x + o.w <= g; x++) {
          let ok = true;
          for (let r = 0; r < o.h; r++) if (rows[y + r] & (o.rows[r] << x)) { ok = false; break; }
          if (!ok) continue;
          let contact = 0;
          for (let i = 0; i < halo.length; i += 2) if (filledAt(rows, x + halo[i], y + halo[i + 1], g)) contact++;
          cands.push({ o, x, y, contact });
        }
      }
    }
    let best: Place | null = null;
    if (cands.length > 0) {
      cands.sort((a, b) => b.contact - a.contact);
      const stampOf = (k: { o: Orient; x: number; y: number }): number[] => {
        const out = rows.slice();
        for (let r = 0; r < k.o.h; r++) out[k.y + r] |= k.o.rows[r] << k.x;
        return out;
      };
      if (!this.smart) {
        best = { o: cands[0].o, x: cands[0].x, y: cands[0].y, rows: stampOf(cands[0]) };
      } else {
        let bestScore = -Infinity;
        const catOpen = this.P.wc > 0;
        for (const k of cands.slice(0, this.P.topK)) {
          const after = stampOf(k);
          let score = k.contact - 2 * this.P.wq * this.rag(after);
          if (catOpen) score += 0.15 * bestWindow(after, this.c.rules.catSize, g);
          if (score > bestScore) { bestScore = score; best = { o: k.o, x: k.x, y: k.y, rows: after }; }
        }
      }
    }
    this.placeCache.set(key, best);
    return best;
  }

  /** Best cell for a bonus patch: the emptiest pocket (most covered neighbours). */
  latka(rows: readonly number[]): { x: number; y: number } | null {
    const g = this.grid;
    let best: { x: number; y: number } | null = null;
    let bestN = -1;
    for (let y = 0; y < g; y++) {
      for (let x = 0; x < g; x++) {
        if ((rows[y] >> x) & 1) continue;
        let n = 0;
        if (filledAt(rows, x + 1, y, g)) n++;
        if (filledAt(rows, x - 1, y, g)) n++;
        if (filledAt(rows, x, y + 1, g)) n++;
        if (filledAt(rows, x, y - 1, g)) n++;
        if (n > bestN) { bestN = n; best = { x, y }; }
      }
    }
    return best;
  }
}

const brains = new Map<string, { c: Content; b: Brain }>();
const BRAIN_CACHE_MAX = 150000;

/** Brains are kept between calls so that their placement caches survive; they are dropped when they grow too big. */
function brainFor(c: Content, P: BotParams, smart: boolean): Brain {
  const key = JSON.stringify(P) + smart;
  const hit = brains.get(key);
  if (hit && hit.c === c && hit.b.size() < BRAIN_CACHE_MAX) return hit.b;
  const b = new Brain(c, P, smart);
  brains.set(key, { c, b });
  return b;
}

// ---------- fast state for the look-ahead ----------

interface Fast {
  pos: [number, number]; thr: [number, number]; spi: [number, number];
  rows: [number[], number[]]; filled: [number, number];
  circle: number[]; latky: number[]; cat: number; turn: number; done: boolean; first: number;
}

function toFast(b: Brain, s: GameState): Fast {
  const count = (rows: number[]): number => { let n = 0; for (let v of rows) while (v) { v &= v - 1; n++; } return n; };
  return {
    pos: [s.players[0].pos, s.players[1].pos], thr: [s.players[0].thread, s.players[1].thread],
    spi: [s.players[0].spiders, s.players[1].spiders],
    rows: [s.players[0].rows.slice(), s.players[1].rows.slice()],
    filled: [count(s.players[0].rows), count(s.players[1].rows)],
    circle: s.circle.map((id) => b.index.get(id)!), latky: s.latky.slice(), cat: s.cat === null ? -1 : s.cat,
    turn: s.turn, done: s.phase === 'done', first: s.first,
  };
}

function bellsBetween(b: Brain, from: number, to: number): number {
  let n = 0;
  for (const x of b.c.rules.bells) if (from < x && x <= to) n++;
  return n;
}

function squareDone(rows: readonly number[], size: number, grid: number): boolean {
  return bestWindow(rows, size, grid) === size * size;
}

/** Applies a move for f.turn on a copy. `pl` is null for a pass. Bonus patches are sewn at once. */
function step(b: Brain, f: Fast, idx: number, pl: Place | null): Fast {
  const R = b.c.rules;
  const me = f.turn;
  const op = 1 - me;
  const n: Fast = {
    pos: [f.pos[0], f.pos[1]], thr: [f.thr[0], f.thr[1]], spi: [f.spi[0], f.spi[1]],
    rows: [f.rows[0], f.rows[1]], filled: [f.filled[0], f.filled[1]],
    circle: f.circle, latky: f.latky, cat: f.cat, turn: me, done: false, first: f.first,
  };
  let to: number;
  if (pl === null) {
    to = Math.min(R.end, f.pos[op] + 1);
    n.thr[me] += to - f.pos[me];
  } else {
    const p = b.pieces[f.circle[idx]];
    n.thr[me] -= p.cost;
    n.spi[me] += p.spiders;
    n.rows[me] = pl.rows;
    n.filled[me] += p.area;
    n.circle = f.circle.slice(idx + 1).concat(f.circle.slice(0, idx));
    to = Math.min(R.end, f.pos[me] + p.time);
  }
  const from = f.pos[me];
  n.pos[me] = to;
  n.thr[me] += bellsBetween(b, from, to) * (R.bellBase + n.spi[me]);
  let got = 0;
  for (const x of f.latky) if (from < x && x <= to) got++;
  if (got > 0) {
    n.latky = f.latky.filter((x) => !(from < x && x <= to));
    for (let i = 0; i < got; i++) {
      const cell = b.latka(n.rows[me]);
      if (!cell) break;
      const rows = n.rows[me].slice();
      rows[cell.y] |= 1 << cell.x;
      n.rows[me] = rows;
      n.filled[me]++;
    }
  }
  if (n.cat < 0 && (pl !== null || got > 0) && squareDone(n.rows[me], R.catSize, R.grid)) n.cat = me;
  if (n.pos[0] >= R.end && n.pos[1] >= R.end) n.done = true;
  else n.turn = n.pos[me] <= n.pos[op] ? me : op;
  return n;
}

function evalSeat(b: Brain, f: Fast, i: number): number {
  const R = b.c.rules;
  const left = R.end - f.pos[i];
  let e = f.thr[i] + R.holePenalty * f.filled[i] + (R.bellBase + f.spi[i]) * bellsBetween(b, f.pos[i], R.end) + b.P.tv * left;
  if (f.cat === i) e += R.catBonus;
  if (left > 0) {
    const frac = left / R.end;
    e -= b.P.wq * b.rag(f.rows[i]) * frac;
    if (f.cat < 0 && b.P.wc > 0) {
      const w = bestWindow(f.rows[i], R.catSize, R.grid) / (R.catSize * R.catSize);
      e += b.P.wc * R.catBonus * w * w * w;
    }
  }
  return e;
}

/** Value of a move for the greedy rule: cells and future income against the price and the time. */
function greedyValue(b: Brain, f: Fast, idx: number): number {
  const R = b.c.rules;
  const me = f.turn;
  if (idx < 0) {
    const steps = Math.min(R.end, f.pos[1 - me] + 1) - f.pos[me];
    return steps - b.P.greedyTv * steps;
  }
  const p = b.pieces[f.circle[idx]];
  const to = Math.min(R.end, f.pos[me] + p.time);
  return R.holePenalty * p.area + p.spiders * bellsBetween(b, f.pos[me], R.end) - p.cost - b.P.greedyTv * (to - f.pos[me]);
}

function greedyStep(b: Brain, f: Fast): Fast {
  const W = Math.min(b.c.rules.window, f.circle.length);
  let bestV = greedyValue(b, f, -1);
  let bestI = -1;
  let bestPl: Place | null = null;
  for (let i = 0; i < W; i++) {
    const p = b.pieces[f.circle[i]];
    if (p.cost > f.thr[f.turn]) continue;
    const v = greedyValue(b, f, i);
    if (v <= bestV) continue;
    const pl = b.place(f.rows[f.turn], f.circle[i]);
    if (!pl) continue;
    bestV = v; bestI = i; bestPl = pl;
  }
  return step(b, f, bestI, bestPl);
}

/** Final score difference after both sides finish the game with the greedy rule. */
function playout(b: Brain, f: Fast, me: number): number {
  let cur = f;
  let guard = 0;
  while (!cur.done && guard++ < 300) cur = greedyStep(b, cur);
  const R = b.c.rules;
  const total = (i: number): number => cur.thr[i] + (cur.cat === i ? R.catBonus : 0) - R.holePenalty * (R.grid * R.grid - cur.filled[i]);
  const diff = total(me) - total(1 - me);
  if (diff !== 0) return diff;
  const tieWinner = R.tieTo === 'second' ? 1 - cur.first : cur.first;
  return tieWinner === me ? 0.5 : -0.5;
}

function search(b: Brain, f: Fast, depth: number, me: number, alpha: number, beta: number): number {
  if (f.done || depth === 0) return b.P.rollout && !f.done ? playout(b, f, me) : evalSeat(b, f, me) - evalSeat(b, f, 1 - me);
  const maxing = f.turn === me;
  let best = maxing ? -Infinity : Infinity;
  const W = Math.min(b.c.rules.window, f.circle.length);
  for (let i = W; i >= 0; i--) {   // i === W is the pass
    let child: Fast;
    if (i === W) child = step(b, f, -1, null);
    else {
      const p = b.pieces[f.circle[i]];
      if (p.cost > f.thr[f.turn]) continue;
      const pl = b.place(f.rows[f.turn], f.circle[i]);
      if (!pl) continue;
      child = step(b, f, i, pl);
    }
    const v = search(b, child, depth - 1, me, alpha, beta);
    if (maxing) { if (v > best) best = v; if (best > alpha) alpha = best; }
    else { if (v < best) best = v; if (best < beta) beta = best; }
    if (alpha >= beta) break;
  }
  return best;
}

/** One legal intent for `seat`, who must be the player to move in phase 'play'. Deterministic. */
export function chooseIntent(c: Content, s: GameState, seat: Seat, level: BotLevel, params: Partial<BotParams> = {}): Intent {
  const P = { ...BOT_PARAMS, ...params };
  const b = brainFor(c, P, level === 'strong');
  const R = c.rules;
  const me = s.players[seat];
  if (s.pending > 0) {
    const cell = b.latka(me.rows);
    return { t: 'patch', x: cell ? cell.x : 0, y: cell ? cell.y : 0 };
  }
  const f = toFast(b, s);
  const W = Math.min(R.window, f.circle.length);
  let bestV = -Infinity;
  let bestIntent: Intent = { t: 'pass' };
  for (let i = W; i >= 0; i--) {
    let v: number;
    let intent: Intent;
    if (i === W) {
      intent = { t: 'pass' };
      if (level === 'greedy') {
        const steps = Math.min(R.end, f.pos[1 - seat] + 1) - f.pos[seat];
        v = steps - P.greedyTv * steps;
      } else v = search(b, step(b, f, -1, null), P.depth - 1, seat, -Infinity, Infinity);
    } else {
      const p = b.pieces[f.circle[i]];
      if (p.cost > me.thread) continue;
      const pl = b.place(me.rows, f.circle[i]);
      if (!pl) continue;
      intent = { t: 'buy', piece: p.id, rot: pl.o.rot, flip: pl.o.flip, x: pl.x, y: pl.y };
      if (level === 'greedy') {
        const to = Math.min(R.end, me.pos + p.time);
        v = R.holePenalty * p.area + p.spiders * bellsBetween(b, me.pos, R.end) - p.cost - P.greedyTv * (to - me.pos);
      } else v = search(b, step(b, f, i, pl), P.depth - 1, seat, -Infinity, Infinity);
    }
    if (v > bestV || (P.noPass === 1 && bestIntent.t === 'pass')) { bestV = v; bestIntent = intent; }
  }
  return bestIntent;
}

/** A uniformly random legal intent (sim baseline only). */
export function randomIntent(c: Content, s: GameState, seat: Seat, rnd: () => number): Intent {
  const b = new Brain(c, BOT_PARAMS, false);
  const me = s.players[seat];
  if (s.pending > 0) {
    const cell = b.latka(me.rows);
    return { t: 'patch', x: cell ? cell.x : 0, y: cell ? cell.y : 0 };
  }
  const options: Intent[] = [{ t: 'pass' }];
  for (const id of s.circle.slice(0, c.rules.window)) {
    const pi = b.index.get(id)!;
    const p = b.pieces[pi];
    if (p.cost > me.thread) continue;
    const pl = b.place(me.rows, pi);
    if (pl) options.push({ t: 'buy', piece: id, rot: pl.o.rot, flip: pl.o.flip, x: pl.x, y: pl.y });
  }
  return options[Math.floor(rnd() * options.length)];
}
