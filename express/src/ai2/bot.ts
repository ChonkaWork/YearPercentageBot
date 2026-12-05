// Bots of «Нічний рейс» (classic rules): random, greedy and a beam-search `strong` bot over the dice of one round plus at
// most one special piece. The bot sees my board and the opponent's redacted board only (no peeking at this round's pieces).
import type { Seat } from '../shared/types';
import type { Action2, DieIndex, Game2State, Intent2 } from '../shared/types2';
import { kindsForDie2, randomRound2, specialsLeft, usedDice2, KINDS2 } from '../engine2';
import { evalCtx, evalWork } from './eval';
import type { EvalCtx } from './eval';
import {
  FREEK, KIDX, ORIENT_SI, Work, Z1ARR, Z2ARR, emptyCells, fastLayout, flipOfSi, frontier, okAt, rotOfSi, zobristAt,
} from './fast';
import { BEAM2, DEFAULT_WEIGHTS2 } from './weights';
import type { Weights2 } from './weights';

export type BotLevel2 = 'random' | 'greedy' | 'strong';

/** One placement: `die` 0..7 (4..7 are the optional expansion dice), or -1 for a special. */
interface Step { die: number; ki: number; si: number; cell: number }
interface Node { w: Work; used: number; sp: boolean; acts: Step[]; score: number }

interface Turn {
  g: Game2State;
  seat: Seat;
  ctx: EvalCtx;
  w: Weights2;
  fl: ReturnType<typeof fastLayout>;
  dieKinds: number[][];
  spKinds: number[];
  spAllowedRoot: boolean;
}

const FR = new Uint8Array(49), EM = new Uint8Array(49);

function turnOf(g: Game2State, seat: Seat, w: Weights2): Turn {
  const p = g.players[seat];
  const dieKinds = ([0, 1, 2, 3, 4, 5, 6, 7] as const).map((d) => kindsForDie2(g.dice, d).map((k) => KIDX[k]));
  const sl = specialsLeft(p);
  return {
    g, seat, ctx: evalCtx(g, seat, w), w, fl: fastLayout(g.layout), dieKinds,
    spKinds: sl.kinds.filter((k) => !w.specialKinds || w.specialKinds.includes(k)).map((k) => KIDX[k]), spAllowedRoot: sl.thisRound && w.noSpecials !== true,
  };
}

function rootNode(T: Turn): Node {
  const p = T.g.players[T.seat];
  const work = Work.from(T.fl, p.pieces);
  const used = usedDice2(p).reduce((m, u, i) => (u ? m | (1 << i) : m), 0);
  const sp = p.pending.some((a) => a.t === 'special');
  return { w: work, used, sp, acts: [], score: evalWork(work, T.ctx, sp ? 1 : 0) };
}

/** Calls `fn` for every legal placement of the unused dice in `mask` (distinct orientations). */
function forEachDie(T: Turn, work: Work, mask: number, fn: (die: number, ki: number, si: number, cell: number) => void): void {
  const nf = frontier(work, FR);
  let ne = -1;
  for (let die = 0; die < 8; die++) {
    if (!((mask >> die) & 1)) continue;
    for (const ki of T.dieKinds[die]) {
      for (const si of ORIENT_SI[ki]) {
        if (FREEK[si]) {                       // a river or lake shape can go on any empty cell
          if (ne < 0) ne = emptyCells(work, EM);
          for (let i = 0; i < ne; i++) fn(die, ki, si, EM[i]);
        } else {
          for (let i = 0; i < nf; i++) if (okAt(work, si, FR[i])) fn(die, ki, si, FR[i]);
        }
      }
    }
  }
}

function forEachSpecial(T: Turn, work: Work, fn: (ki: number, si: number, cell: number) => void): void {
  const nf = frontier(work, FR);
  for (const ki of T.spKinds) {
    for (const si of ORIENT_SI[ki]) {
      for (let i = 0; i < nf; i++) if (okAt(work, si, FR[i])) fn(ki, si, FR[i]);
    }
  }
}

function toAction(s: Step): Action2 {
  const rot = rotOfSi(s.si) as 0 | 1 | 2 | 3, flip = flipOfSi(s.si) === 1;
  return s.die >= 0
    ? { t: 'die', die: s.die as DieIndex, kind: KINDS2[s.ki] as never, cell: s.cell, rot, flip }
    : { t: 'special', kind: KINDS2[s.ki] as never, cell: s.cell, rot, flip };
}

const child = (n: Node, s: Step, score: number): Node => {
  const w = n.w.clone();
  w.push(s.cell, s.si);
  return { w, used: s.die >= 0 ? n.used | (1 << s.die) : n.used, sp: n.sp || s.die < 0, acts: [...n.acts, s], score };
};

const CLS: number[] = [];
for (let i = 0; i < 32; i++) CLS.push(Math.imul(i + 1, 0x9e3779b1) | 0);

interface Cand extends Step { score: number; parent: Node; sp: boolean; k1: number; k2: number }

function insert(list: Cand[], c: Cand, width: number): void {
  if (list.length >= width && c.score <= list[list.length - 1].score) return;
  let i = list.length;
  while (i > 0 && list[i - 1].score < c.score) i--;
  list.splice(i, 0, c);
  if (list.length > width) list.pop();
}

/** Best `width` children over all nodes' actions (specials only at the root); nodes without a legal die action are finals. */
function expandBeam(T: Turn, nodes: Node[], width: number, finals: Node[], rootLevel: boolean): Node[] {
  const top: Cand[] = [], topSp: Cand[] = [];
  const seen = new Set<number>();
  const spWidth = rootLevel ? 12 : 6;
  for (const node of nodes) {
    let any = false;
    const w = node.w;
    forEachDie(T, w, ~node.used & 15, (die, ki, si, cell) => {
      any = true;
      const zi = zobristAt(cell, si);
      const cls = CLS[((node.used | (1 << die)) & 15) + (node.sp ? 16 : 0)];
      const k1 = node.w.h1 ^ Z1ARR[zi], k2 = node.w.h2 ^ Z2ARR[zi];
      const key = ((k2 ^ cls) & 0x1fffff) * 4294967296 + ((k1 ^ cls) >>> 0);
      if (seen.has(key)) return;
      seen.add(key);
      w.push(cell, si);
      const score = evalWork(w, T.ctx, node.sp ? 1 : 0);
      w.pop();
      insert(node.sp ? topSp : top, { die, ki, si, cell, score, parent: node, sp: node.sp, k1, k2 }, node.sp ? spWidth : width);
    });
    if (rootLevel && !node.sp && T.spAllowedRoot) {
      forEachSpecial(T, w, (ki, si, cell) => {
        w.push(cell, si);
        const score = evalWork(w, T.ctx, 1);
        w.pop();
        insert(topSp, { die: -1, ki, si, cell, score, parent: node, sp: true, k1: 0, k2: 0 }, spWidth);
      });
    }
    if (!any) finals.push(node);
  }
  return [...top, ...topSp].map((c) => child(c.parent, c, c.score));
}

/** Places the remaining dice greedily (best evaluation per die) until nothing more can be placed. */
function completeGreedy(T: Turn, start: Node): Node {
  let node = start;
  for (let progress = true; progress;) {
    progress = false;
    for (let die = 0; die < 4; die++) {
      if ((node.used >> die) & 1) continue;
      let bestScore = -Infinity, bs: Step | null = null;
      const w = node.w;
      forEachDie(T, w, 1 << die, (d, ki, si, cell) => {
        w.push(cell, si);
        const score = evalWork(w, T.ctx, node.sp ? 1 : 0);
        w.pop();
        if (score > bestScore) { bestScore = score; bs = { die: d, ki, si, cell }; }
      });
      if (bs) { node = child(node, bs, bestScore); progress = true; }
    }
  }
  return node;
}

/**
 * Draws the optional expansion dice: repeatedly the single best placement of an unused expansion die, as long as it improves the
 * evaluation by more than `expMin`; a die that cannot improve the board is skipped.
 */
function completeExp(T: Turn, start: Node): Node {
  let node = start;
  if (!T.g.expansions.rivers && !T.g.expansions.lakes) return node;
  for (;;) {
    let bestScore = node.score + T.w.expMin, bs: Step | null = null;
    const w = node.w;
    forEachDie(T, w, ~node.used & 0xf0, (d, ki, si, cell) => {
      w.push(cell, si);
      const score = evalWork(w, T.ctx, node.sp ? 1 : 0);
      w.pop();
      if (score > bestScore) { bestScore = score; bs = { die: d, ki, si, cell }; }
    });
    if (!bs) return node;
    node = child(node, bs, bestScore);
  }
}

/**
 * Route dice, then the expansion dice, and again the route dice while a placed expansion piece (a bridge or a pier brings a new route end)
 * has made a route die placeable that was not before: `done` is refused while a route die can still be drawn.
 */
function finishRound(T: Turn, start: Node): Node {
  let node = start;
  for (let pass = 0; pass < 8; pass++) {
    const next = completeGreedy(T, completeExp(T, node));
    if (next.acts.length === node.acts.length) return next;
    node = next;
  }
  return node;
}

/** The best special on a finished node, or null. */
function bestSpecial(T: Turn, node: Node): { step: Step; score: number } | null {
  let best: { step: Step; score: number } | null = null;
  const w = node.w;
  forEachSpecial(T, w, (ki, si, cell) => {
    w.push(cell, si);
    const score = evalWork(w, T.ctx, 1);
    w.pop();
    if (!best || score > best.score) best = { step: { die: -1, ki, si, cell }, score };
  });
  return best;
}

function strongSteps(T: Turn, beam: number): Step[] {
  const root = rootNode(T);
  const finals: Node[] = [];
  let cur = [root];
  for (let depth = 0; cur.length; depth++) cur = expandBeam(T, cur, beam, finals, depth === 0);
  finals.sort((a, b) => b.score - a.score);
  let best = finals[0];
  if (T.spAllowedRoot) {
    let tried = 0;
    for (const f of finals) {
      if (f.sp) continue;
      if (tried++ >= 4) break;
      const sp = bestSpecial(T, f);
      if (!sp || sp.score <= f.score) continue;
      const done = completeGreedy(T, child(f, sp.step, sp.score));
      if (done.score > best.score) best = done;
    }
  }
  if (T.g.expansions.rivers || T.g.expansions.lakes) {
    // the expansion dice come last: try them on the best few finished boards and keep the best result
    const pool = [best, ...finals.filter((f) => f !== best).slice(0, 2)];
    let top = finishRound(T, best);
    for (const f of pool.slice(1)) { const r = finishRound(T, f); if (r.score > top.score) top = r; }
    best = top;
  }
  return best.acts;
}

function greedySteps(T: Turn): Step[] {
  let node = completeGreedy(T, rootNode(T));
  if (T.spAllowedRoot && !node.sp) {
    const sp = bestSpecial(T, node);
    if (sp && sp.score > node.score + T.w.specialMin) node = completeGreedy(T, child(node, sp.step, sp.score));
  }
  return finishRound(T, node).acts;
}

/** Every legal placement of one die (or of the specials with `die = -1`) on the seat's board; tests cross-check the engine. */
export function fastLegalActions(g: Game2State, seat: Seat, die: -1 | DieIndex, w: Weights2 = DEFAULT_WEIGHTS2): Action2[] {
  const T = turnOf(g, seat, { ...w, noSpecials: false });
  const p = g.players[seat];
  if (g.phase !== 'place' || p.done) return [];
  const node = rootNode(T);
  const out: Step[] = [];
  if (die < 0) {
    if (specialsLeft(p).thisRound) forEachSpecial(T, node.w, (ki, si, cell) => { out.push({ die: -1, ki, si, cell }); });
  } else if (!((node.used >> die) & 1)) forEachDie(T, node.w, 1 << die, (d, ki, si, cell) => { out.push({ die: d, ki, si, cell }); });
  return out.map(toAction);
}

/** All intents for the current phase: actions then `done` in `place`; `ready` in `sealed`; nothing in `over`. */
export function botRound2(g: Game2State, seat: Seat, level: BotLevel2, w: Weights2 = DEFAULT_WEIGHTS2, beam: number = BEAM2): Intent2[] {
  if (g.phase === 'sealed') return g.players[seat].ready ? [] : [{ t: 'ready' }];
  if (g.phase !== 'place' || g.players[seat].done) return [];
  if (level === 'random') return randomRound2(g, seat);
  const T = turnOf(g, seat, w);
  const steps = level === 'strong' ? strongSteps(T, beam) : greedySteps(T);
  const out: Intent2[] = steps.map((s) => ({ t: 'act', action: toAction(s) }));
  out.push({ t: 'done' });
  return out;
}
