// Plays complete bot-vs-bot games of «Нічний рейс» and records what the balance report needs (PLAN-V2 5.3). Pure.
import { botRound2, DEFAULT_WEIGHTS2, SIM_NOISE } from '../ai2';
import type { BotLevel2, Weights2 } from '../ai2';
import { applyIntent2, newGame2, usedDice2 } from '../engine2';
import type { Seat } from '../shared/types';
import type { Game2State, Intent2, QuestId, SpecialKind } from '../shared/types2';

/** `noise` defaults to the sim noise of PLAN-V2 5.2; `w` overrides the standard weights (variants). */
export interface BotSpec2 { level: BotLevel2; w?: Weights2; beam?: number; noise?: number }

/** Dice faces in report order: key `die:face`. */
export const FACE_KEYS = ['rail:railS', 'rail:railC', 'rail:railT', 'road:roadS', 'road:roadC', 'road:roadT', 'free:S', 'free:C', 'free:T',
  'magic:stS', 'magic:stC', 'magic:via', 'magic:owl', 'magic:wand'] as const;
export const STAGES = ['castle', 'networks', 'road', 'rail', 'ribbons', 'quests', 'loose'] as const;
export type StageName = typeof STAGES[number];

export interface SeatRec {
  total: number;
  net: number; rail: number; road: number; railRibbon: number; roadRibbon: number; castle: number; quests: number; loose: number;
  /** Cumulative total after each stage of the reveal, in `STAGES` order. */
  stages: number[];
  specials: { kind: SpecialKind; round: number }[];
  skipped: number;
  questRounds: (number | null)[];
  pieces: number;
  empty: number;
  largestExits: number;
  scoringNets: number;
  railLen: number; roadLen: number;
  lit: number;
}

export interface GameResult2 {
  seed: number;
  winner: Seat | 'tie';
  seats: [SeatRec, SeatRec];
  quests: QuestId[];
  /** Rolled counts by FACE_KEYS (both seats count), and skips. */
  faceRolled: number[];
  faceSkipped: number[];
  /** Free-die picks (rail, road), owl picks and wand picks by kind. */
  freePicks: [number, number];
  owlPicks: Record<string, number>;
  wandPicks: Record<string, number>;
  wandRounds: number;
  owlRounds: number;
  botMs: [number, number];
}

let clock: (() => number) | null = null;
/** Optional wall clock in ms (scripts only; the sim itself stays pure). */
export const setClock = (f: (() => number) | null): void => { clock = f; };

const faceKey = (die: number, g: Game2State): number => {
  const d = g.dice;
  const k = die === 0 ? `rail:${d.rail}` : die === 1 ? `road:${d.road}` : die === 2 ? `free:${d.free}` : `magic:${d.magic}`;
  return (FACE_KEYS as readonly string[]).indexOf(k);
};

function must(g: Game2State, seat: Seat, i: Intent2): Game2State {
  const r = applyIntent2(g, seat, i);
  if (!r.ok) throw new Error(`bot intent rejected (${r.error}): ${JSON.stringify(i)} in round ${g.round}, seed ${g.seed}`);
  return r.state;
}

const weightsOf = (b: BotSpec2): Weights2 => ({ ...(b.w ?? DEFAULT_WEIGHTS2), loose: (b.w ?? DEFAULT_WEIGHTS2).loose.slice(), noise: b.noise ?? SIM_NOISE });

/** botA plays seat 0, botB seat 1. */
export function playGame2(seed: number, botA: BotSpec2, botB: BotSpec2): GameResult2 {
  let g = newGame2({ seed });
  const bots = [botA, botB];
  const ws = [weightsOf(botA), weightsOf(botB)];
  const faceRolled = new Array(FACE_KEYS.length).fill(0), faceSkipped = new Array(FACE_KEYS.length).fill(0);
  const freePicks: [number, number] = [0, 0];
  const owlPicks: Record<string, number> = {}, wandPicks: Record<string, number> = {};
  const specials: { kind: SpecialKind; round: number }[][] = [[], []];
  const skipped: [number, number] = [0, 0], botMs: [number, number] = [0, 0];
  let wandRounds = 0, owlRounds = 0;
  for (let guard = 0; guard < 100 && g.phase !== 'over'; guard++) {
    if (g.phase === 'sealed') {
      for (const seat of [0, 1] as Seat[]) for (const i of botRound2(g, seat, bots[seat].level, ws[seat], bots[seat].beam)) g = must(g, seat, i);
      continue;
    }
    const round = g.round;
    for (let d = 0; d < 4; d++) faceRolled[faceKey(d, g)] += 2;
    if (g.dice.magic === 'wand') wandRounds++;
    if (g.dice.magic === 'owl') owlRounds++;
    const dice = g.dice;
    for (const seat of [0, 1] as Seat[]) {
      const b = bots[seat];
      const t0 = clock ? clock() : 0;
      const plan = botRound2(g, seat, b.level, ws[seat], b.beam);
      if (clock) botMs[seat] += clock() - t0;
      for (const i of plan) {
        if (i.t === 'done') {
          const used = usedDice2(g.players[seat]);
          for (let d = 0; d < 4; d++) if (!used[d]) { faceSkipped[faceKey(d, g)]++; skipped[seat]++; }
        } else if (i.t === 'act') {
          const a = i.action;
          if (a.t === 'special') specials[seat].push({ kind: a.kind, round });
          else if (a.die === 2) freePicks[a.kind.startsWith('rail') ? 0 : 1]++;
          else if (a.die === 3 && dice.magic === 'owl') owlPicks[a.kind] = (owlPicks[a.kind] ?? 0) + 1;
          else if (a.die === 3 && dice.magic === 'wand') wandPicks[a.kind] = (wandPicks[a.kind] ?? 0) + 1;
        }
        g = must(g, seat, i);
      }
    }
    if (g.round === round && g.phase === 'place') throw new Error('round did not advance');
  }
  if (g.phase !== 'over' || !g.final) throw new Error('game did not finish');
  const f = g.final;
  const rec = (s: Seat): SeatRec => {
    const x = f[s], rib = x.railRibbon + x.roadRibbon;
    const net = x.netPoints, cas = x.castle.points;
    const stages: number[] = [];
    let acc = 0;
    for (const v of [cas, net, x.road.points, x.rail.points, rib, x.questPoints, -x.loose.length]) { acc += v; stages.push(acc); }
    const p = g.players[s];
    return {
      total: x.total, net, rail: x.rail.points, road: x.road.points, railRibbon: x.railRibbon, roadRibbon: x.roadRibbon,
      castle: cas, quests: x.questPoints, loose: x.loose.length, stages, specials: specials[s], skipped: skipped[s],
      questRounds: x.quests.map((q) => q.round), pieces: p.pieces.length, empty: 49 - p.pieces.length,
      largestExits: x.networks[0]?.exits.length ?? 0, scoringNets: x.networks.length,
      railLen: x.rail.cells.length, roadLen: x.road.cells.length, lit: x.castle.cells.length,
    };
  };
  return {
    seed, winner: g.winner as Seat | 'tie', seats: [rec(0), rec(1)], quests: g.quests.slice(), faceRolled, faceSkipped, freePicks,
    owlPicks, wandPicks, wandRounds, owlRounds, botMs,
  };
}

/** Game i of a match: seed `seedBase + floor(i / 2)`, the subject sits in seat `i % 2` (the same seed with the seats swapped). */
export function matchGame2(i: number, seedBase: number, subject: BotSpec2, other: BotSpec2): { res: GameResult2; subject: Seat } {
  const subjectSeat = (i % 2) as Seat;
  const seed = seedBase + Math.floor(i / 2);
  return { res: subjectSeat === 0 ? playGame2(seed, subject, other) : playGame2(seed, other, subject), subject: subjectSeat };
}

export interface MatchResult2 { res: GameResult2; subject: Seat }

export function runBatch2(from: number, to: number, seedBase: number, a: BotSpec2, b: BotSpec2): GameResult2[] {
  const out: GameResult2[] = [];
  for (let i = from; i < to; i++) out.push(playGame2(seedBase + i, a, b));
  return out;
}
