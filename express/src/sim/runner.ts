// Plays complete bot-vs-bot games and records what the balance report needs (PLAN 4.3).
import { applyIntent, newGame, usedDice } from '../engine';
import { PIECE_KINDS } from '../engine/pieces';
import { botRound } from '../ai';
import type { BotLevel, Weights } from '../ai';
import type { GameState, Intent, MapPair, OrderId, Seat } from '../shared/types';

/** Experiment switch (Node only): CHUH_SAMEMAP=1 plays both seats on the pair's A map (B when swapped), as the shipped default does. */
const SAME_MAP = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.CHUH_SAMEMAP === '1';

/** Optional wall clock in ms (set by the scripts, which may use timers; the sim itself stays pure). Without it botMs stays 0. */
let clock: (() => number) | null = null;
export const setClock = (f: (() => number) | null): void => { clock = f; };

export interface BotSpec { level: BotLevel; w?: Weights; beam?: number }

export const FACES = ['straight', 'curve', 'switch', 'halt', 'cross', 'dcurve', 'bridge', 'tunnel', 'wand', 'owl', 'floo', 'willow'] as const;
export type FaceName = typeof FACES[number];

export interface GameResult {
  seed: number;
  pairId: string;
  /** false: seat 0 played map A. */
  swap: boolean;
  winner: Seat | 'tie';
  scores: [number, number];
  looseEnds: [number, number];
  skipped: [number, number];
  colours: [number, number];
  deliveryPts: [number, number];
  haltPts: [number, number];
  orderPts: [number, number];
  firstDelivery: [number, number];   // 0 when the seat never delivered
  orders: OrderId[];
  ordersDone: [number[], number[]];  // per seat, round of fulfilment in `orders` order (0 = never)
  faceRolled: number[];              // indexed by FACES, both seats
  faceSkipped: number[];
  wand: number[];                    // placements by PIECE_KINDS index
  /** Round in which the seat first had all four colours delivering (0 = never). */
  allFour: [number, number];
  /** Pieces on the board at the end (Floo stations and willows not counted). */
  pieces: [number, number];
  /** Wall time spent inside botRound per seat, and the number of botRound calls (one per seat per round). */
  botMs: [number, number];
  botCalls: [number, number];
}

const faceOf = (g: GameState, die: number): FaceName => (die < 3 ? g.dice.track[die] : g.dice.magic);

function must(g: GameState, seat: Seat, i: Intent): GameState {
  const r = applyIntent(g, seat, i);
  if (!r.ok) throw new Error(`bot intent rejected (${r.error}): ${JSON.stringify(i)} in round ${g.round}, seed ${g.seed}`);
  return r.state;
}

/** botA plays seat 0, botB seat 1. swap=true gives seat 0 the pair's map B. */
export function playGame(seed: number, pair: MapPair, swap: boolean, botA: BotSpec, botB: BotSpec): GameResult {
  let g = newGame({ seed, pair, swap, sameMap: SAME_MAP });
  const bots = [botA, botB];
  const faceRolled = new Array(FACES.length).fill(0), faceSkipped = new Array(FACES.length).fill(0);
  const wand = new Array(PIECE_KINDS.length).fill(0);
  const skipped: [number, number] = [0, 0];
  const botMs: [number, number] = [0, 0], botCalls: [number, number] = [0, 0];
  for (let guard = 0; guard < 200 && g.phase !== 'over'; guard++) {
    if (g.phase === 'willow') {
      for (const seat of [0, 1] as Seat[]) {
        for (const i of botRound(g, seat, bots[seat].level, bots[seat].w, bots[seat].beam)) g = must(g, seat, i);
      }
      continue;
    }
    const round = g.round;
    for (let d = 0; d < 4; d++) faceRolled[FACES.indexOf(faceOf(g, d))] += 2;
    for (const seat of [0, 1] as Seat[]) {
      const b = bots[seat];
      const t0 = clock ? clock() : 0;
      const plan = botRound(g, seat, b.level, b.w, b.beam);
      if (clock) botMs[seat] += clock() - t0;
      botCalls[seat]++;
      for (const i of plan) {
        if (i.t === 'done') {
          const used = usedDice(g.players[seat], g.dice);
          for (let d = 0; d < 4; d++) if (!used[d]) { faceSkipped[FACES.indexOf(faceOf(g, d))]++; skipped[seat]++; }
        } else if (i.t === 'act' && i.action.t === 'piece' && i.action.die === 3 && g.dice.magic === 'wand') {
          wand[PIECE_KINDS.indexOf(i.action.kind)]++;
        }
        g = must(g, seat, i);
      }
    }
    if (g.round === round && g.phase !== 'over') throw new Error('round did not advance');
  }
  if (g.phase !== 'over' || !g.final) throw new Error('game did not finish');
  const per = <T,>(f: (s: Seat) => T): [T, T] => [f(0), f(1)];
  const sum = (s: Seat, key: 'deliveries' | 'halts'): number => g.players[s].rounds.reduce((t, r) => t + r[key], 0);
  const f = g.final;
  return {
    seed, pairId: pair.id, swap, winner: g.winner as Seat | 'tie',
    scores: per((s) => f[s].total),
    looseEnds: per((s) => f[s].looseEnds),
    skipped,
    colours: per((s) => g.players[s].rounds[g.players[s].rounds.length - 1].colours.length),
    deliveryPts: per((s) => sum(s, 'deliveries')),
    haltPts: per((s) => sum(s, 'halts')),
    orderPts: per((s) => g.players[s].rounds.reduce((t, r) => t + r.orders.reduce((u, o) => u + o.points, 0), 0)),
    firstDelivery: per((s) => (g.players[s].rounds.find((r) => r.deliveries > 0)?.round ?? 0)),
    orders: g.orders.slice(),
    ordersDone: per((s) => g.orders.map((id) => g.players[s].ordersDone[id] ?? 0)),
    faceRolled, faceSkipped, wand,
    allFour: per((s) => g.players[s].rounds.find((r) => r.colours.length >= 4)?.round ?? 0),
    pieces: per((s) => g.players[s].board.pieces.length),
    botMs, botCalls,
  };
}

export interface BatchSpec {
  pairs: MapPair[];
  games: number;
  seedBase: number;
  botA: BotSpec;
  botB: BotSpec;
  /** Game i: pair i % pairs, swapped on every second lap through the pairs. */
  startIndex?: number;
}

export function runBatch(spec: BatchSpec): GameResult[] {
  const out: GameResult[] = [];
  const P = spec.pairs.length;
  for (let n = 0; n < spec.games; n++) {
    const i = (spec.startIndex ?? 0) + n;
    out.push(playGame(spec.seedBase + i, spec.pairs[i % P], Math.floor(i / P) % 2 === 1, spec.botA, spec.botB));
  }
  return out;
}

/** One paired game per seed for the fairness filter: seat roles alternate so that seat effects cancel; dice are identical by construction. */
export function playPaired(seed: number, pair: MapPair, bot: BotSpec): { a: number; res: GameResult } {
  const swap = seed % 2 === 1;
  const res = playGame(seed, pair, swap, bot, bot);
  const seatA: Seat = swap ? 1 : 0;
  const a = res.winner === 'tie' ? 0.5 : res.winner === seatA ? 1 : 0;
  return { a, res };
}
