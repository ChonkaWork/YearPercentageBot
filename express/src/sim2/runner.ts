// Plays complete bot-vs-bot games of «Нічний рейс» and records what the balance report needs. Pure.
import { botRound2, DEFAULT_WEIGHTS2, SIM_NOISE } from '../ai2';
import type { BotLevel2, Weights2 } from '../ai2';
import { applyIntent2, newGame2, usedDice2 } from '../engine2';
import type { Seat } from '../shared/types';
import type { Expansions, Game2State, Intent2, SpecialKind } from '../shared/types2';

/** `noise` defaults to the sim noise; `w` overrides the standard weights (variants). */
export interface BotSpec2 { level: BotLevel2; w?: Weights2; beam?: number; noise?: number }

/** Dice faces in report order: the route dice (3 per roll) and the special die. */
export const FACE_KEYS = ['route:railS', 'route:railC', 'route:railT', 'route:roadS', 'route:roadC', 'route:roadT',
  'special:stS', 'special:stC', 'special:via'] as const;
/** Reveal order of the scoring stages. */
export const STAGES = ['networks', 'road', 'rail', 'centre', 'errors'] as const;
export type StageName = typeof STAGES[number];

export interface SeatRec {
  total: number;
  net: number; rail: number; road: number; centre: number; errors: number;
  /** Cumulative total after each stage of the reveal, in `STAGES` order. */
  stages: number[];
  specials: { kind: SpecialKind; round: number }[];
  skipped: number;
  pieces: number;
  empty: number;
  largestExits: number;
  scoringNets: number;
  railLen: number; roadLen: number;
  /** Expansions: points of the river and lake scores, and how many of the expansion dice this seat drew (of those rolled). */
  river: number; lake: number; expDrawn: number; expRolled: number;
}

export interface GameResult2 {
  seed: number;
  winner: Seat | 'tie';
  seats: [SeatRec, SeatRec];
  /** Rolled counts by FACE_KEYS (both seats count), and skips. */
  faceRolled: number[];
  faceSkipped: number[];
  botMs: [number, number];
}

let clock: (() => number) | null = null;
/** Optional wall clock in ms (scripts only; the sim itself stays pure). */
export const setClock = (f: (() => number) | null): void => { clock = f; };

const faceKeys = (g: Game2State, die: number): string => (die < 3 ? `route:${g.dice.routes[die]}` : `special:${g.dice.special}`);
const faceIndex = (g: Game2State, die: number): number => (FACE_KEYS as readonly string[]).indexOf(faceKeys(g, die));

function must(g: Game2State, seat: Seat, i: Intent2): Game2State {
  const r = applyIntent2(g, seat, i);
  if (!r.ok) throw new Error(`bot intent rejected (${r.error}): ${JSON.stringify(i)} in round ${g.round}, seed ${g.seed}`);
  return r.state;
}

const weightsOf = (b: BotSpec2): Weights2 => ({ ...(b.w ?? DEFAULT_WEIGHTS2), loose: (b.w ?? DEFAULT_WEIGHTS2).loose.slice(), noise: b.noise ?? SIM_NOISE });

/** botA plays seat 0, botB seat 1. */
export function playGame2(seed: number, botA: BotSpec2, botB: BotSpec2, expansions?: Expansions): GameResult2 {
  let g = newGame2({ seed, expansions });
  const bots = [botA, botB];
  const ws = [weightsOf(botA), weightsOf(botB)];
  const faceRolled = new Array(FACE_KEYS.length).fill(0), faceSkipped = new Array(FACE_KEYS.length).fill(0);
  const specials: { kind: SpecialKind; round: number }[][] = [[], []];
  const skipped: [number, number] = [0, 0], botMs: [number, number] = [0, 0];
  const expDrawn: [number, number] = [0, 0], expRolled: [number, number] = [0, 0];
  for (let guard = 0; guard < 100 && g.phase !== 'over'; guard++) {
    if (g.phase === 'sealed') {
      for (const seat of [0, 1] as Seat[]) for (const i of botRound2(g, seat, bots[seat].level, ws[seat], bots[seat].beam)) g = must(g, seat, i);
      continue;
    }
    const round = g.round;
    for (let d = 0; d < 4; d++) faceRolled[faceIndex(g, d)] += 2;
    for (const seat of [0, 1] as Seat[]) {
      const b = bots[seat];
      expRolled[seat] += (g.dice.rivers ? 2 : 0) + (g.dice.lakes ? 2 : 0);
      const t0 = clock ? clock() : 0;
      const plan = botRound2(g, seat, b.level, ws[seat], b.beam);
      if (clock) botMs[seat] += clock() - t0;
      for (const i of plan) {
        if (i.t === 'done') {
          const used = usedDice2(g.players[seat]);
          for (let d = 0; d < 4; d++) if (!used[d]) { faceSkipped[faceIndex(g, d)]++; skipped[seat]++; }
        } else if (i.t === 'act' && i.action.t === 'special') specials[seat].push({ kind: i.action.kind, round });
        else if (i.t === 'act' && i.action.t === 'die' && i.action.die >= 4) expDrawn[seat]++;
        g = must(g, seat, i);
      }
    }
    if (g.round === round && g.phase === 'place') throw new Error('round did not advance');
  }
  if (g.phase !== 'over' || !g.final) throw new Error('game did not finish');
  const f = g.final;
  const rec = (s: Seat): SeatRec => {
    const x = f[s];
    const stages: number[] = [];
    let acc = 0;
    for (const v of [x.netPoints, x.road.points, x.rail.points, x.centre.points, -x.errors.length]) { acc += v; stages.push(acc); }
    const p = g.players[s];
    return {
      total: x.total, net: x.netPoints, rail: x.rail.points, road: x.road.points, centre: x.centre.points, errors: x.errors.length,
      stages, specials: specials[s], skipped: skipped[s], pieces: p.pieces.length, empty: 49 - p.pieces.length,
      largestExits: x.networks[0]?.exits.length ?? 0, scoringNets: x.networks.length,
      railLen: x.rail.cells.length, roadLen: x.road.cells.length,
      river: x.river?.points ?? 0, lake: x.lake?.points ?? 0, expDrawn: expDrawn[s], expRolled: expRolled[s],
    };
  };
  return { seed, winner: g.winner as Seat | 'tie', seats: [rec(0), rec(1)], faceRolled, faceSkipped, botMs };
}

/** Game i of a match: seed `seedBase + floor(i / 2)`, the subject sits in seat `i % 2` (the same seed with the seats swapped). */
export function matchGame2(i: number, seedBase: number, subject: BotSpec2, other: BotSpec2, expansions?: Expansions): { res: GameResult2; subject: Seat } {
  const subjectSeat = (i % 2) as Seat;
  const seed = seedBase + Math.floor(i / 2);
  return { res: subjectSeat === 0 ? playGame2(seed, subject, other, expansions) : playGame2(seed, other, subject, expansions), subject: subjectSeat };
}

export interface MatchResult2 { res: GameResult2; subject: Seat }

export function runBatch2(from: number, to: number, seedBase: number, a: BotSpec2, b: BotSpec2, expansions?: Expansions): GameResult2[] {
  const out: GameResult2[] = [];
  for (let i = from; i < to; i++) out.push(playGame2(seedBase + i, a, b, expansions));
  return out;
}
