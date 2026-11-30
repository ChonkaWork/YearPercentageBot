// Position evaluation and alpha-beta search on the core position (docs/PLAN.md 8). Pure and deterministic.
import { CELLS, FAR, genTurns, NB, NBD, play, PUMPKIN, PW, RULE_PARAMS, undo, WIN, type Pos, type RuleParams } from '../engine/core.ts';
import type { Seat } from '../shared/types.ts';

export const MATE = 100000;

export interface EvalWeights { height: readonly number[]; mobility: number; stuck: number; climb: number; threat: number; centre: number; tempo: number; charge: number }
export const WEIGHTS: EvalWeights = { height: [0, 40, 110, 110], mobility: 5, stuck: 150, climb: 8, threat: 70, centre: 3, tempo: 15, charge: 25 };

const CENTRE: number[] = [];
for (let c = 0; c < CELLS; c++) CENTRE.push(2 - Math.max(Math.abs((c % 5) - 2), Math.abs(Math.floor(c / 5) - 2)));

function side(p: Pos, seat: Seat, W: EvalWeights): number {
  let v = 0;
  const up = 1;
  v += W.charge * Math.min(p.ch[seat], 3);
  for (let i = 0; i < 2; i++) {
    const c = p.w[seat * 2 + i];
    const h = p.b[c];
    v += W.height[h] + W.centre * CENTRE[c];
    let mob = 0;
    for (const n of NB[c]) {
      if (p.o[n] >= 0 || p.b[n] >= PUMPKIN) continue;
      const d = p.b[n] - h;
      if (d > up) continue;
      mob++;
      if (d === 1) v += p.b[n] === 3 ? W.threat : W.climb * (h + 1);
    }
    v += mob === 0 ? -W.stuck : W.mobility * mob;
  }
  return v;
}

/** Can `seat`, to move, step up onto a third floor right now. Covers the plain climb and the Broom's jump. */
export function canClimbNow(p: Pos, seat: Seat, rp: RuleParams = RULE_PARAMS): boolean {
  const web = p.web[1 - seat];   // a third floor under a web is always a step up from a second floor
  for (let i = 0; i < 2; i++) {
    const c = p.w[seat * 2 + i];
    if (p.b[c] !== 2) continue;
    for (let d = 0; d < 8; d++) {
      const n = NBD[c][d];
      if (n < 0) continue;
      if (p.o[n] < 0) { if (p.b[n] === 3 && n !== web) return true; }
      else if (p.pw[seat] === PW.mitla && p.ch[seat] > 0) { const l = FAR[c][d]; if (l >= 0 && p.o[l] < 0 && p.b[l] === 3 && l !== web && rp.mitlaUp >= 1 && (rp.mitlaAny || (p.o[n] >> 1) === seat)) return true; }
    }
  }
  return false;
}

/** Static value of the position for `seat`, who is to move. */
export function evaluate(p: Pos, seat: Seat, W: EvalWeights = WEIGHTS, rp: RuleParams = RULE_PARAMS): number {
  if (canClimbNow(p, seat, rp)) return MATE / 2;
  return side(p, seat, W) - side(p, (1 - seat) as Seat, W) + W.tempo;
}

export interface SearchParams {
  depth: number;        // plies (one ply = one whole turn of one player)
  nodes: number;        // budget: the deepening stops once this many positions were visited
  noise: number;        // root only: turns within `noise` points of the best are all candidates, picked by rnd
  rules?: RuleParams;
  weights?: EvalWeights;
}
export interface SearchResult { turn: number; score: number; depth: number; nodes: number }

/**
 * Iterative-deepening negamax with alpha-beta. Returns a legal turn for `seat` (0 when there is none).
 * The same position, parameters and rnd sequence always give the same turn.
 */
export function search(p: Pos, seat: Seat, sp: SearchParams, rnd: () => number = () => 0): SearchResult {
  const rp = sp.rules ?? RULE_PARAMS;
  const W = sp.weights ?? WEIGHTS;
  let nodes = 0;
  let aborted = false;
  const bufs: number[][] = [];

  const ordered = (s: Seat, ply: number): number[] => {
    const buf = bufs[ply] ?? (bufs[ply] = []);
    buf.length = 0;
    return genTurns(p, s, buf, rp);
  };

  const negamax = (s: Seat, depth: number, alpha: number, beta: number, ply: number): number => {
    nodes++;
    if (nodes > sp.nodes) { aborted = true; return 0; }
    const turns = ordered(s, ply);
    if (turns.length === 0) return -MATE + ply;
    for (let k = 0; k < turns.length; k++) if (turns[k] & WIN) return MATE - ply;
    const foe = (1 - s) as Seat;
    if (depth <= 1) {
      // last ply: every child is a leaf, no ordering needed
      let best = -MATE;
      for (let k = 0; k < turns.length; k++) {
        const t = turns[k];
        play(p, s, t);
        const v = -evaluate(p, foe, W, rp);
        undo(p, s, t);
        if (v > best) { best = v; if (v >= beta) break; }
      }
      nodes += turns.length;
      return best;
    }
    // order by the static value after the turn
    const keyed: { t: number; v: number }[] = [];
    for (let k = 0; k < turns.length; k++) {
      const t = turns[k];
      play(p, s, t);
      keyed.push({ t, v: -evaluate(p, foe, W, rp) });
      undo(p, s, t);
    }
    keyed.sort((a, b) => b.v - a.v);
    let best = -MATE;
    for (const { t } of keyed) {
      play(p, s, t);
      const v = -negamax(foe, depth - 1, -beta, -alpha, ply + 1);
      undo(p, s, t);
      if (aborted) return 0;
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  };

  const rootTurns = genTurns(p, seat, [], rp);
  if (rootTurns.length === 0) return { turn: 0, score: -MATE, depth: 0, nodes: 0 };
  const wins = rootTurns.filter((t) => t & WIN);
  if (wins.length) return { turn: wins[0], score: MATE, depth: 0, nodes: 1 };
  const foe = (1 - seat) as Seat;
  let scored = rootTurns.map((t) => { play(p, seat, t); const v = -evaluate(p, foe, W, rp); undo(p, seat, t); return { t, v }; });
  scored.sort((a, b) => b.v - a.v);
  let done = 0;
  for (let depth = 2; depth <= sp.depth; depth++) {
    const next: { t: number; v: number }[] = [];
    let alpha = -MATE - 1;
    for (const { t } of scored) {
      play(p, seat, t);
      // a window widened by the noise, so that every candidate within the noise has an exact value
      const v = -negamax(foe, depth - 1, -MATE - 1, -(alpha - sp.noise - 1), 1);
      undo(p, seat, t);
      if (aborted) break;
      next.push({ t, v });
      if (v > alpha) alpha = v;
    }
    if (aborted) break;
    next.sort((a, b) => b.v - a.v);
    scored = next;
    done = depth;
    if (scored[0].v >= MATE - 100 || scored[0].v <= -MATE + 100) break;
  }
  const top = scored[0].v;
  const cands = scored.filter((x) => x.v >= top - sp.noise);
  const pickAt = cands.length > 1 ? Math.min(cands.length - 1, Math.floor(rnd() * cands.length)) : 0;
  return { turn: cands[pickAt].t, score: top, depth: Math.max(1, done), nodes };
}
