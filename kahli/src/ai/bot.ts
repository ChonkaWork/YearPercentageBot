// The two bots of «Кахлі» (docs/PLAN.md 8). They decide from the VIEW, so they know exactly what a player knows
// (everything but the order of the bag). Deterministic: the same view gives the same intent.
//   greedy: looks one pick ahead at its own board only.
//   strong: scores both boards (stove points, shards, the end bonuses in sight, who gets the rooster), looks at the
//           opponent's best answer, and plays the end of a round out exactly.
import { legalIntents } from '../engine/engine.ts';
import { COLORS, type BotLevel, type Board, type GameView, type Intent, type Rules, type Seat } from '../shared/types.ts';

export interface BotParams {
  partialNow: number;      // worth of a started shelf while its kind can still be finished this round (x points of its cell x fill)
  partialLater: number;    // ... when it will have to wait for another round
  col: number;             // weight of the column bonus in sight
  color: number;           // weight of the five-of-a-kind bonus in sight
  row: number;             // weight of the row bonus in sight
  adj: number;             // worth of open cells next to tiles (future neighbours)
  rooster: number;         // worth of moving first next round
  nodes: number;           // budget of evaluations for one pick: the search deepens until it is spent
  deny: number;            // weight of the opponent's board in the evaluation (1 = zero-sum)
}
export const BOT_PARAMS: BotParams = { partialNow: 0.55, partialLater: 0.4, col: 1, color: 1, row: 1, adj: 0.15, rooster: 1.2, nodes: 8000, deny: 1 };

// ---- a compact position ----
interface BB { lc: number[]; ln: number[]; wall: number[]; floor: number; score: number }   // wall[r * 5 + c] = kind index or -1
interface Pos { trays: number[][]; center: number[]; inCenter: boolean; holder: number; b: [BB, BB]; turn: Seat }
interface Move { src: number; color: number; to: number }                                    // src 5 = the middle, to 5 = the shards
interface Ctx { rules: Rules; free: boolean; col: number[][]; p: BotParams; evals: number; limit: number }

function toBB(b: Board): BB {
  return { lc: b.shelves.map((s) => (s.color === null ? -1 : COLORS.indexOf(s.color))), ln: b.shelves.map((s) => s.n),
    wall: b.wall.flat().map((t) => (t === null ? -1 : COLORS.indexOf(t))), floor: b.floor.length, score: b.score };
}
function toPos(view: GameView): Pos {
  return {
    trays: view.trays.map((t) => COLORS.map((k) => t.filter((x) => x === k).length)),
    center: COLORS.map((k) => view.center[k]),
    inCenter: view.rooster === 'center', holder: view.rooster === 'center' ? -1 : view.rooster,
    b: [toBB(view.players[0]), toBB(view.players[1])], turn: view.turn,
  };
}
function cloneBB(b: BB): BB { return { lc: b.lc.slice(), ln: b.ln.slice(), wall: b.wall, floor: b.floor, score: b.score }; }   // the wall never changes while drafting

function rowHasKind(wall: number[], row: number, k: number): boolean {
  for (let c = 0; c < 5; c++) if (wall[row * 5 + c] === k) return true;
  return false;
}
function movesOf(ctx: Ctx, pos: Pos): Move[] {
  const out: Move[] = [];
  const b = pos.b[pos.turn];
  const caps = ctx.rules.shelves;
  for (let src = 0; src <= pos.trays.length; src++) {
    const counts = src === pos.trays.length ? pos.center : pos.trays[src];
    for (let k = 0; k < 5; k++) {
      if (counts[k] === 0) continue;
      for (let i = 0; i < 5; i++) {
        if (b.ln[i] >= caps[i]) continue;
        if (b.lc[i] !== -1 && b.lc[i] !== k) continue;
        if (rowHasKind(b.wall, i, k)) continue;
        out.push({ src: src === pos.trays.length ? 5 : src, color: k, to: i });
      }
      out.push({ src: src === pos.trays.length ? 5 : src, color: k, to: 5 });
    }
  }
  return out;
}
function groupsLeft(pos: Pos): number {
  let g = 0;
  for (const t of pos.trays) for (let k = 0; k < 5; k++) if (t[k] > 0) g += 1;
  for (let k = 0; k < 5; k++) if (pos.center[k] > 0) g += 1;
  return g;
}
function play(ctx: Ctx, pos: Pos, m: Move): Pos {
  const seat = pos.turn;
  const trays = pos.trays.slice();
  let center = pos.center;
  let inCenter = pos.inCenter; let holder = pos.holder;
  const b = cloneBB(pos.b[seat]);
  const slots = ctx.rules.floor.length;
  let n: number;
  if (m.src === 5) {
    n = center[m.color];
    center = center.slice(); center[m.color] = 0;
    if (inCenter) { inCenter = false; holder = seat; if (b.floor < slots) b.floor += 1; }
  } else {
    const t = trays[m.src];
    n = t[m.color];
    center = center.slice();
    for (let k = 0; k < 5; k++) if (k !== m.color) center[k] += t[k];
    trays[m.src] = [0, 0, 0, 0, 0];
  }
  let placed = 0;
  if (m.to !== 5) {
    placed = Math.min(n, ctx.rules.shelves[m.to] - b.ln[m.to]);
    b.lc[m.to] = m.color; b.ln[m.to] += placed;
  }
  b.floor = Math.min(slots, b.floor + n - placed);
  const boards: [BB, BB] = seat === 0 ? [b, pos.b[1]] : [pos.b[0], b];
  return { trays, center, inCenter, holder, b: boards, turn: seat === 0 ? 1 : 0 };
}

// ---- evaluation ----
function ptsAt(wall: number[], row: number, col: number): number {
  let h = 1;
  for (let c = col - 1; c >= 0 && wall[row * 5 + c] !== -1; c--) h += 1;
  for (let c = col + 1; c < 5 && wall[row * 5 + c] !== -1; c++) h += 1;
  let v = 1;
  for (let r = row - 1; r >= 0 && wall[r * 5 + col] !== -1; r--) v += 1;
  for (let r = row + 1; r < 5 && wall[r * 5 + col] !== -1; r++) v += 1;
  return h === 1 && v === 1 ? 1 : (h > 1 ? h : 0) + (v > 1 ? v : 0);
}
/** The column a kind would take in a row: the painted one, or the best legal one in the free variant (-1 = none). */
function colFor(ctx: Ctx, wall: number[], row: number, k: number): number {
  if (!ctx.free) return ctx.col[row][k];
  let best = -1; let bestV = -1;
  for (let c = 0; c < 5; c++) {
    if (wall[row * 5 + c] !== -1) continue;
    let clash = false; let inCol = 0;
    for (let r = 0; r < 5; r++) { const t = wall[r * 5 + c]; if (t === k) clash = true; if (t !== -1) inCol += 1; }
    if (clash) continue;
    const v = ptsAt(wall, row, c) + 0.6 * inCol;
    if (v > bestV) { bestV = v; best = c; }
  }
  return best;
}
function floorPen(rules: Rules, n: number): number { let p = 0; for (let i = 0; i < n && i < rules.floor.length; i++) p += rules.floor[i]; return p; }

const SIGHT = [0, 0.03, 0.1, 0.25, 0.52, 1];       // how much of a bonus counts when k of its 5 tiles are set

interface Tiled { wall: number[]; score: number; rowDone: boolean }
function tile(ctx: Ctx, b: BB): Tiled {
  const caps = ctx.rules.shelves;
  let wall = b.wall; let score = b.score; let floor = b.floor; let copied = false;
  for (let i = 0; i < 5; i++) {
    if (b.ln[i] !== caps[i]) continue;
    const c = colFor(ctx, wall, i, b.lc[i]);
    if (c < 0) { floor = Math.min(ctx.rules.floor.length, floor + caps[i]); continue; }
    if (!copied) { wall = wall.slice(); copied = true; }
    wall[i * 5 + c] = b.lc[i];
    score += ptsAt(wall, i, c);
  }
  score = Math.max(0, score - floorPen(ctx.rules, floor));
  let rowDone = false;
  for (let r = 0; r < 5 && !rowDone; r++) {
    let full = true;
    for (let c = 0; c < 5; c++) if (wall[r * 5 + c] === -1) { full = false; break; }
    rowDone = full;
  }
  return { wall, score, rowDone };
}
function exactBonus(rules: Rules, wall: number[]): number {
  let pts = 0;
  const kinds = [0, 0, 0, 0, 0];
  for (let r = 0; r < 5; r++) { let n = 0; for (let c = 0; c < 5; c++) { const t = wall[r * 5 + c]; if (t !== -1) { n += 1; kinds[t] += 1; } } if (n === 5) pts += rules.bonusRow; }
  for (let c = 0; c < 5; c++) { let n = 0; for (let r = 0; r < 5; r++) if (wall[r * 5 + c] !== -1) n += 1; if (n === 5) pts += rules.bonusCol; }
  for (let k = 0; k < 5; k++) if (kinds[k] === 5) pts += rules.bonusColor;
  return pts;
}
function sight(ctx: Ctx, wall: number[]): number {
  const { rules, p } = ctx;
  let v = 0;
  const kinds = [0, 0, 0, 0, 0];
  for (let r = 0; r < 5; r++) { let n = 0; for (let c = 0; c < 5; c++) { const t = wall[r * 5 + c]; if (t !== -1) { n += 1; kinds[t] += 1; } } v += p.row * rules.bonusRow * SIGHT[n]; }
  for (let c = 0; c < 5; c++) { let n = 0; for (let r = 0; r < 5; r++) if (wall[r * 5 + c] !== -1) n += 1; v += p.col * rules.bonusCol * SIGHT[n]; }
  for (let k = 0; k < 5; k++) v += p.color * rules.bonusColor * SIGHT[kinds[k]];
  if (p.adj > 0) for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if (wall[r * 5 + c] === -1) v += p.adj * (ptsAt(wall, r, c) - 1);
  return v;
}
/** The value of the position for `me`: my expected final score minus the opponent's. */
function evaluate(ctx: Ctx, pos: Pos, me: Seat): number {
  ctx.evals += 1;
  const t0 = tile(ctx, pos.b[0]); const t1 = tile(ctx, pos.b[1]);
  let v0: number; let v1: number;
  if (t0.rowDone || t1.rowDone) {
    v0 = t0.score + exactBonus(ctx.rules, t0.wall);
    v1 = t1.score + exactBonus(ctx.rules, t1.wall);
    // a game that ends now is decided: make the sign of the difference matter more than its size
    const d = me === 0 ? v0 - v1 : v1 - v0;
    return d + (d > 0 ? 20 : d < 0 ? -20 : 0);
  }
  const avail = pos.center.slice();
  for (const t of pos.trays) for (let k = 0; k < 5; k++) avail[k] += t[k];
  const caps = ctx.rules.shelves;
  const side = (b: BB, t: Tiled, seat: number): number => {
    let v = t.score + sight(ctx, t.wall);
    for (let i = 0; i < 5; i++) {
      const n = b.ln[i];
      if (n === 0 || n === caps[i]) continue;
      const c = colFor(ctx, t.wall, i, b.lc[i]);
      if (c < 0) { v -= n * 0.8; continue; }
      const w = avail[b.lc[i]] >= caps[i] - n ? ctx.p.partialNow : ctx.p.partialLater;
      v += w * (ptsAt(t.wall, i, c) + 1) * (n / caps[i]);
    }
    if (pos.holder === seat) v += ctx.p.rooster;
    return v;
  };
  v0 = side(pos.b[0], t0, 0); v1 = side(pos.b[1], t1, 1);
  return me === 0 ? v0 - ctx.p.deny * v1 : v1 - ctx.p.deny * v0;
}
/** The greedy bot's view of a board: the points it would bank now, a little for started shelves; nothing else. */
function simple(ctx: Ctx, b: BB): number {
  const t = tile(ctx, b);
  // tile() never goes below 0, so shards are also counted on their own: the bot dislikes them even with no points to lose
  let v = t.score - b.score - 0.5 * floorPen(ctx.rules, b.floor);
  for (let i = 0; i < 5; i++) if (b.ln[i] > 0 && b.ln[i] < ctx.rules.shelves[i]) v += 0.5 * (b.ln[i] / ctx.rules.shelves[i]);
  return v;
}

function isOver(pos: Pos): boolean {
  for (const t of pos.trays) for (let k = 0; k < 5; k++) if (t[k] > 0) return false;
  for (let k = 0; k < 5; k++) if (pos.center[k] > 0) return false;
  return true;
}
class OutOfBudget extends Error {}
/**
 * Alpha-beta to `depth` picks or to the end of the round, whichever comes first. Returns the value for `me`.
 * Inner nodes with two or more picks to go try the picks in the order of their static value, which is what makes the cut-offs work.
 */
function search(ctx: Ctx, pos: Pos, me: Seat, depth: number, alpha: number, beta: number): number {
  if (depth === 0 || isOver(pos)) return evaluate(ctx, pos, me);
  if (ctx.evals > ctx.limit) throw new OutOfBudget();
  const max = pos.turn === me;
  let kids = orderedMoves(ctx, pos).map((m) => play(ctx, pos, m));
  if (depth >= 2) {
    const scored = kids.map((k) => ({ k, v: evaluate(ctx, k, me) }));
    scored.sort((x, y) => (max ? y.v - x.v : x.v - y.v));
    kids = scored.map((x) => x.k);
  }
  let best = max ? -Infinity : Infinity;
  for (const k of kids) {
    const v = search(ctx, k, me, depth - 1, alpha, beta);
    if (max) { if (v > best) best = v; if (best > alpha) alpha = best; } else { if (v < best) best = v; if (best < beta) beta = best; }
    if (alpha >= beta) break;
  }
  return best;
}
/** Moves without the plainly wasteful ones: the shards are offered only when no shelf takes the kind without loss. */
function orderedMoves(ctx: Ctx, pos: Pos): Move[] {
  const all = movesOf(ctx, pos);
  const b = pos.b[pos.turn];
  const caps = ctx.rules.shelves;
  const fits = new Set<number>();
  for (const m of all) {
    if (m.to === 5) continue;
    const n = m.src === 5 ? pos.center[m.color] : pos.trays[m.src][m.color];
    if (n <= caps[m.to] - b.ln[m.to]) fits.add(m.src * 8 + m.color);
  }
  return all.filter((m) => m.to !== 5 || !fits.has(m.src * 8 + m.color));
}

function toIntent(m: Move): Intent {
  return { t: 'pick', from: m.src === 5 ? 'center' : m.src, color: COLORS[m.color], to: m.to === 5 ? 'floor' : m.to };
}

export function chooseIntent(rules: Rules, view: GameView, level: BotLevel, params: Partial<BotParams> = {}): Intent {
  const me = view.you;
  const ctx: Ctx = { rules, free: view.free, col: rules.layout.map((row) => COLORS.map((k) => row.indexOf(k))), p: { ...BOT_PARAMS, ...params }, evals: 0, limit: Infinity };
  if (view.phase === 'wall') {
    const req = view.toPlace[me];
    if (!req) throw new Error('bot: nothing to place');
    const wall = toBB(view.players[me]).wall;
    let best = req.cols[0]; let bestV = -Infinity;
    for (const c of req.cols) {
      let v = ptsAt(wall, req.row, c);
      if (level === 'strong') {
        const w = wall.slice(); w[req.row * 5 + c] = COLORS.indexOf(req.color);
        v += sight(ctx, w);
        // keep the other started shelves placeable
        const b = toBB(view.players[me]);
        for (let i = 0; i < 5; i++) if (i !== req.row && b.ln[i] > 0 && colFor(ctx, w, i, b.lc[i]) < 0) v -= 3;
      }
      if (v > bestV) { bestV = v; best = c; }
    }
    return { t: 'place', row: req.row, col: best };
  }
  if (view.phase !== 'draft' || view.turn !== me) throw new Error('bot: not my move');
  const pos = toPos(view);
  if (level === 'greedy') {
    let best: Move | null = null; let bestV = -Infinity;
    for (const m of movesOf(ctx, pos)) {
      const v = simple(ctx, play(ctx, pos, m).b[me]);
      if (v > bestV) { bestV = v; best = m; }
    }
    return toIntent(best as Move);
  }
  // Iterative deepening: one pick deeper each time, until the round is played out or the budget of evaluations is spent.
  // The budget counts evaluations, not milliseconds, so the answer does not depend on the machine.
  let order = orderedMoves(ctx, pos).map((m) => ({ m, next: play(ctx, pos, m), v: 0 }));
  for (const o of order) o.v = evaluate(ctx, o.next, me);
  order.sort((a, b) => b.v - a.v);
  let best = order[0].m;
  const maxDepth = groupsLeft(pos);
  ctx.limit = ctx.p.nodes * 4;
  for (let depth = 2; depth <= maxDepth && ctx.evals < ctx.p.nodes; depth++) {
    try {
      let alpha = -Infinity;
      for (const o of order) {
        o.v = search(ctx, o.next, me, depth - 1, alpha, Infinity);
        if (o.v > alpha) alpha = o.v; else o.v = Math.min(o.v, alpha - 1e-6);     // a cut-off value is only a bound
      }
      const sorted = order.slice().sort((a, b) => b.v - a.v);
      order = sorted;
      best = order[0].m;
    } catch (e) {
      if (!(e instanceof OutOfBudget)) throw e;
      break;
    }
  }
  return toIntent(best);
}

/** A uniformly random legal intent (sims and tests). */
export function randomIntent(rules: Rules, view: GameView, rnd: () => number): Intent {
  const legal = legalIntents(rules, view, view.you);
  return legal[Math.floor(rnd() * legal.length)];
}
