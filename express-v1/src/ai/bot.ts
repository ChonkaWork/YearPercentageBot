import { GRID } from '../shared/constants';
// Bots (PLAN 4.2): random, greedy, strong (beam search over the dice of one turn).
import { hash32, mulberry32 } from '../shared/rng';
import type { Action, GameState, Intent, PieceKind, Rot, Seat } from '../shared/types';
import { distinctRots, PIECE_KINDS } from '../engine/pieces';
import { kindsForDie, legalWillowCells, usedDice } from '../engine/legal';
import { CELLS, EXIT, KIND_IDX, Work, analyzeFast, computeNeed, computeOpen, fastMap, INF, newAnalysis, terrainOk } from './fast';
import { evalCtx, evalWork } from './eval';
import type { EvalCtx } from './eval';
import { BEAM, DEFAULT_WEIGHTS } from './weights';
import type { Weights } from './weights';

export type BotLevel = 'random' | 'greedy' | 'strong';

const NK = PIECE_KINDS.length;
const DR: number[][] = PIECE_KINDS.map((k) => distinctRots(k));
const K_BRIDGE = KIND_IDX.bridge, K_TS = KIND_IDX.tunnelS, K_TC = KIND_IDX.tunnelC;

// Zobrist keys for board de-duplication (two 32-bit halves are combined into one 53-bit number).
const Z1 = new Int32Array(CELLS * NK * 4), Z2 = new Int32Array(CELLS * NK * 4);
const ZF1 = new Int32Array(CELLS), ZF2 = new Int32Array(CELLS);
{
  const r = mulberry32(0x5eed1234);
  const next = (): number => Math.floor(r() * 4294967296) | 0;
  for (let i = 0; i < Z1.length; i++) { Z1[i] = next(); Z2[i] = next(); }
  for (let i = 0; i < CELLS; i++) { ZF1[i] = next(); ZF2[i] = next(); }
}

interface Step { die: number; k: number; rot: number; cell: number; floo: boolean }

interface Node {
  w: Work;
  used: number;
  acts: Step[];
  score: number;
  h1: number;
  h2: number;
}

interface TurnInfo {
  g: GameState;
  seat: Seat;
  ctx: EvalCtx;
  kinds: number[][];        // per die: kind indices
  wand: boolean;            // die 3 is a wand (prune dominated bridge/tunnel placements)
  floo: boolean;
  typeId: number[];         // per die: dice with equal ids are interchangeable
  classOf: number[];        // used-mask -> class of the multiset of remaining dice
  classHash: Int32Array;
}

const OPEN = new Uint8Array(CELLS);

function turnInfo(g: GameState, seat: Seat, w: Weights): TurnInfo {
  const dice = g.dice;
  const kinds: number[][] = [0, 1, 2, 3].map((d) => kindsForDie(dice, d as 0 | 1 | 2 | 3).map((k) => KIND_IDX[k]));
  const typeId: number[] = [0, 1, 2].map((d) => ['straight', 'curve', 'switch', 'halt', 'cross', 'dcurve'].indexOf(dice.track[d]));
  typeId.push(10 + ['bridge', 'tunnel', 'wand', 'owl', 'floo', 'willow'].indexOf(dice.magic));
  const classOf: number[] = [], seen = new Map<string, number>();
  for (let m = 0; m < 16; m++) {
    const rest: number[] = [];
    for (let d = 0; d < 4; d++) if (!(m & (1 << d))) rest.push(typeId[d]);
    const key = rest.sort((a, b) => a - b).join(',');
    if (!seen.has(key)) seen.set(key, seen.size + 1);
    classOf.push(seen.get(key)!);
  }
  const classHash = new Int32Array(32);
  for (let i = 0; i < 32; i++) classHash[i] = Math.imul(i + 1, 0x9e3779b1) ^ 0x1234abcd;
  return { g, seat, ctx: evalCtx(g, seat, w), kinds, wand: dice.magic === 'wand', floo: dice.magic === 'floo', typeId, classOf, classHash };
}

type ActionFn = (die: number, k: number, rot: number, cell: number, floo: boolean) => void;

/** Calls fn for every legal action of the dice in `dieMask` (bit per die), skipping interchangeable dice. */
function forEachAction(T: TurnInfo, node: Node, dieMask: number, prune: boolean, fn: ActionFn): void {
  const w = node.w;
  const fm = w.fm;
  computeOpen(w, OPEN);
  let done = 0;
  for (let die = 0; die < 4; die++) {
    if (!(dieMask & (1 << die)) || (node.used & (1 << die))) continue;
    if (prune) { // an unused die of the same type was expanded already: same children
      let dup = false;
      for (let e = 0; e < die; e++) if ((done & (1 << e)) && T.typeId[e] === T.typeId[die]) dup = true;
      if (dup) continue;
      done |= 1 << die;
    }
    if (die === 3 && T.floo) {
      for (const c of fm.stCells) if (!w.floo[c] && w.nf < 8) fn(3, -1, 0, c, true);
      continue;
    }
    const wandDie = die === 3 && T.wand && prune;
    for (const k of T.kinds[die]) {
      for (const rot of DR[k]) {
        const em = EXIT[k * 4 + rot];
        for (let c = 0; c < CELLS; c++) {
          if (!(OPEN[c] & em)) continue;
          if (!terrainOk(w, k, c)) continue;
          if (wandDie) { // a wand bridge/tunnel on plain ground equals a straight/curve, which the wand offers anyway
            const t = fm.terrain[c];
            if (k === K_BRIDGE && t !== 1) continue;
            if ((k === K_TS || k === K_TC) && t !== 2 && !w.willow[c]) continue;
          }
          fn(die, k, rot, c, false);
        }
      }
    }
  }
}

function apply(w: Work, k: number, rot: number, cell: number, floo: boolean): void {
  if (floo) w.pushFloo(cell); else w.push(cell, k, rot);
}
function undo(w: Work, floo: boolean): void {
  if (floo) w.popFloo(); else w.pop();
}

function toAction(s: Step): Action {
  return s.floo
    ? { t: 'floo', die: 3, cell: s.cell }
    : { t: 'piece', die: s.die as 0 | 1 | 2 | 3, kind: PIECE_KINDS[s.k] as PieceKind, cell: s.cell, rot: s.rot as Rot };
}

function rootNode(g: GameState, seat: Seat, T: TurnInfo): Node {
  const w = Work.from(fastMap(g.maps[seat]), g.players[seat].board);
  const used = usedDice(g.players[seat], g.dice).reduce((m, u, i) => (u ? m | (1 << i) : m), 0);
  return { w, used, acts: [], score: evalWork(w, T.ctx), h1: 0, h2: 0 };
}

interface Cand extends Step { score: number; parent: Node; key: number }

/** Best `width` children over all nodes' actions; `finals` receives nodes without any legal action. */
function expandBeam(T: TurnInfo, nodes: Node[], width: number, dieMask: number, finals: Node[]): Node[] {
  const top: Cand[] = [];
  const seen = new Set<number>();
  for (const node of nodes) {
    let any = false;
    const w = node.w;
    forEachAction(T, node, dieMask, true, (die, k, rot, cell, floo) => {
      any = true;
      let h1: number, h2: number;
      if (floo) { h1 = node.h1 ^ ZF1[cell]; h2 = node.h2 ^ ZF2[cell]; }
      else { const zi = (cell * NK + k) * 4 + rot; h1 = node.h1 ^ Z1[zi]; h2 = node.h2 ^ Z2[zi]; }
      const cls = T.classHash[T.classOf[node.used | (1 << die)]];
      const key = ((h2 ^ cls) & 0x1fffff) * 4294967296 + ((h1 ^ cls) >>> 0);
      if (seen.has(key)) return;
      seen.add(key);
      apply(w, k, rot, cell, floo);
      const score = evalWork(w, T.ctx);
      undo(w, floo);
      if (top.length >= width && score <= top[top.length - 1].score) return;
      const c: Cand = { die, k, rot, cell, floo, score, parent: node, key };
      let i = top.length;
      while (i > 0 && top[i - 1].score < score) i--;
      top.splice(i, 0, c);
      if (top.length > width) top.pop();
    });
    if (!any) finals.push(node);
  }
  return top.map((c) => {
    const p = c.parent;
    const w = p.w.clone();
    apply(w, c.k, c.rot, c.cell, c.floo);
    const zi = (c.cell * NK + c.k) * 4 + c.rot;
    return {
      w, used: p.used | (1 << c.die), acts: [...p.acts, c],
      score: c.score,
      h1: p.h1 ^ (c.floo ? ZF1[c.cell] : Z1[zi]), h2: p.h2 ^ (c.floo ? ZF2[c.cell] : Z2[zi]),
    };
  });
}

function strongActions(T: TurnInfo, seat: Seat, beam: number): Step[] {
  const root = rootNode(T.g, seat, T);
  const finals: Node[] = [];
  let cur = [root];
  while (cur.length) cur = expandBeam(T, cur, beam, 15, finals);
  let best = finals[0];
  for (const f of finals) if (f.score > best.score) best = f;
  return best.acts;
}

function greedyActions(T: TurnInfo, seat: Seat): Step[] {
  let node = rootNode(T.g, seat, T);
  // A die without a legal action may gain one after a later die was placed, so repeat until nothing more can be placed.
  for (let progress = true; progress;) {
    progress = false;
    for (let die = 0; die < 4; die++) {
      if (node.used & (1 << die)) continue;
      const finals: Node[] = [];
      const next = expandBeam(T, [node], 1, 1 << die, finals);
      if (next.length) { node = next[0]; progress = true; }
    }
  }
  return node.acts;
}

function randomActions(T: TurnInfo, seat: Seat): Step[] {
  const rng = mulberry32(hash32(T.g.seed, T.g.round, seat));
  let node = rootNode(T.g, seat, T);
  for (let progress = true; progress;) {
    progress = false;
    for (let die = 0; die < 4; die++) {
      if (node.used & (1 << die)) continue;
      const all: Step[] = [];
      forEachAction(T, node, 1 << die, false, (d, k, rot, cell, floo) => { all.push({ die: d, k, rot, cell, floo }); });
      if (!all.length) continue;
      const s = all[Math.floor(rng() * all.length)];
      const w = node.w.clone();
      apply(w, s.k, s.rot, s.cell, s.floo);
      node = { w, used: node.used | (1 << die), acts: [...node.acts, s], score: 0, h1: 0, h2: 0 };
      progress = true;
    }
  }
  return node.acts;
}

/** Every legal action of one die on the seat's current board (distinct rotations); used by tests to cross-check the engine. */
export function fastLegalActions(g: GameState, seat: Seat, die: 0 | 1 | 2 | 3): Action[] {
  const T = turnInfo(g, seat, DEFAULT_WEIGHTS);
  const node = rootNode(g, seat, T);
  const out: Step[] = [];
  forEachAction(T, node, 1 << die, false, (d, k, rot, cell, floo) => { out.push({ die: d, k, rot, cell, floo }); });
  return out.map(toAction);
}

/** Willow target on the opponent's map (PLAN 4.2). */
export function willowPick(g: GameState, seat: Seat, level: BotLevel): number | null {
  const target: Seat = seat === 0 ? 1 : 0;
  const cells = legalWillowCells(g, target);
  if (!cells.length) return null;
  if (level === 'random') return cells[Math.floor(mulberry32(hash32(g.seed, g.round, seat, 77))() * cells.length)];
  const work = Work.from(fastMap(g.maps[target]), g.players[target].board);
  const an = newAnalysis();
  analyzeFast(work, an);
  const loose: number[] = [];
  for (let c = 0; c < CELLS; c++) if (an.looseCell[c]) loose.push(c);
  const dist = (a: number): number => {
    let best = 99;
    for (const l of loose) best = Math.min(best, Math.abs((a % GRID) - (l % GRID)) + Math.abs(Math.floor(a / GRID) - Math.floor(l / GRID)));
    return loose.length ? best : 0;
  };
  let bestC = cells[0], bestNeed = -1, bestDist = 1e9;
  for (const c of cells) {
    work.willow[c] = 1;
    const need = computeNeed(work, an.cellN);
    let s = 0;
    for (const sc of work.fm.stCells) if (!an.cellN[sc]) s += need[sc] >= INF ? 50 : need[sc];
    work.willow[c] = 0;
    const d = dist(c);
    if (s > bestNeed || (s === bestNeed && d < bestDist)) { bestC = c; bestNeed = s; bestDist = d; }
  }
  return bestC;
}

/** All intents for the current phase, ending with `done` in phase `place`. Empty when the seat has nothing to do. */
export function botRound(g: GameState, seat: Seat, level: BotLevel, w: Weights = DEFAULT_WEIGHTS, beam: number = BEAM): Intent[] {
  if (g.phase === 'willow') {
    if (g.players[seat].willowPick !== null) return [];
    const cell = willowPick(g, seat, level);
    return cell === null ? [] : [{ t: 'willow', cell }];
  }
  if (g.phase !== 'place' || g.players[seat].done) return [];
  const T = turnInfo(g, seat, w);
  const steps = level === 'strong' ? strongActions(T, seat, beam) : level === 'greedy' ? greedyActions(T, seat) : randomActions(T, seat);
  const out: Intent[] = steps.map((s) => ({ t: 'act', action: toAction(s) }));
  out.push({ t: 'done' });
  return out;
}
