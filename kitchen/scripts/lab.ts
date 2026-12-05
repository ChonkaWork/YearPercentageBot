// Shared sim harness: plays whole games between two policies and collects numbers.
import { chooseIntent, type BotTable } from '../src/ai/bots.ts';
import { applyIntent, buyProblem, newGame, worthOf } from '../src/engine/engine.ts';
import type { BotLevel, CardId, Content, GameState, Intent, LandmarkId, Seat } from '../src/shared/types.ts';

export type Policy = (c: Content, t: BotTable, seat: Seat) => Intent;
export const bot = (level: BotLevel, params?: Record<string, number>): Policy => (c, t, seat) => chooseIntent(c, t, seat, level, params);

/** Follows `base`, but never buys `card`. */
export const banned = (base: Policy, card: CardId): Policy => (c, t, seat) => {
  if (t.step !== 'buy') return base(c, t, seat);
  const supply = { ...t.supply, [card]: 0 };
  return base(c, { ...t, supply }, seat);
};
/** Follows `base`, but buys `card` whenever it can, up to `max` copies. */
export const keen = (base: Policy, card: CardId, max: number): Policy => (c, t, seat) => {
  if (t.step === 'buy' && (t.cards[seat][card] ?? 0) < max && !buyProblem(c, t, seat, card)) {
    const pick = base(c, t, seat);
    if (pick.t !== 'build') return { t: 'buy', card };
  }
  return base(c, t, seat);
};

export interface GameLog {
  winner: Seat; draw: boolean; chance: boolean; first: Seat; turns: number; rounds: number;
  marks: [number, number]; worth: [number, number]; loserNeed: number;
  bought: [Record<CardId, number>, Record<CardId, number>];
  order: [LandmarkId[], LandmarkId[]];
  leadChanges: number; leaderAt: (Seat | null)[];      // leader by worth after turn 10, 20, 30
  tips: [number, number]; taken: [number, number]; extra: [number, number]; passes: [number, number];
  twoDice: [number, number]; throwsBy: [number, number];
  final: GameState;
}

export function play(c: Content, a: Policy, b: Policy, seed: number, first?: Seat): GameLog {
  let s = newGame(c, seed, { first });
  const pol = [a, b];
  const bought: GameLog['bought'] = [{}, {}];
  const passes: [number, number] = [0, 0], twoDice: [number, number] = [0, 0], throwsBy: [number, number] = [0, 0];
  let leadChanges = 0; let leader: Seat | null = null; const leaderAt: (Seat | null)[] = [];
  let lastTurnNo = 1;
  for (let guard = 0; guard < 5000 && s.phase === 'play'; guard++) {
    const seat = s.turn;
    const intent = pol[seat](c, s, seat);
    const out = applyIntent(c, s, seat, intent, 0);
    if (!out.ok) throw new Error(`illegal ${JSON.stringify(intent)}: ${out.error}`);
    if (intent.t === 'buy') bought[seat][intent.card] = (bought[seat][intent.card] ?? 0) + 1;
    if (intent.t === 'pass') passes[seat] += 1;
    if (intent.t === 'roll') { throwsBy[seat] += 1; if (intent.dice === 2) twoDice[seat] += 1; }
    s = out.state;
    if (s.turnNo !== lastTurnNo) {
      lastTurnNo = s.turnNo;
      const w0 = worthOf(c, s, 0), w1 = worthOf(c, s, 1);
      const now: Seat | null = w0 === w1 ? leader : w0 > w1 ? 0 : 1;
      if (leader !== null && now !== leader) leadChanges += 1;
      leader = now;
      if (s.turnNo === 11 || s.turnNo === 21 || s.turnNo === 31) leaderAt.push(leader);
    }
  }
  if (s.phase !== 'done') throw new Error('game did not end');
  const draw = s.winner === null;
  const winner: Seat = s.winner ?? (seed % 2 as Seat);       // a draw counts as half a win for each over many seeds
  const loser: Seat = winner === 0 ? 1 : 0;
  let loserNeed = -s.coins[loser];
  for (const m of c.landmarks) if (!s.marks[loser].includes(m.id)) loserNeed += m.cost;
  return {
    winner, draw, chance: s.lastChance, first: s.first, turns: s.turnNo, rounds: Math.ceil(s.turnNo / 2),
    marks: [s.marks[0].length, s.marks[1].length], worth: [worthOf(c, s, 0), worthOf(c, s, 1)], loserNeed: Math.max(0, loserNeed),
    bought, order: [s.marks[0], s.marks[1]], leadChanges, leaderAt,
    tips: [s.stats[0].tips, s.stats[1].tips], taken: [s.stats[0].fromThem, s.stats[1].fromThem],
    extra: [s.stats[0].extraTurns, s.stats[1].extraTurns], passes, twoDice, throwsBy, final: s,
  };
}

export interface Series { games: number; aWins: number; firstWins: number; logs: GameLog[] }
/** `games` games, policy `a` on seat 0; the first turn alternates, the seeds are fixed. */
export function series(c: Content, a: Policy, b: Policy, games: number, seed0 = 1000): Series {
  const logs: GameLog[] = [];
  let aWins = 0, firstWins = 0;
  for (let i = 0; i < games; i++) {
    const g = play(c, a, b, seed0 + i * 7919, (i % 2) as Seat);
    logs.push(g);
    if (g.winner === 0) aWins += 1;
    if (g.winner === g.first) firstWins += 1;
  }
  return { games, aWins, firstWins, logs };
}

export const pct = (x: number, n: number): string => (100 * x / n).toFixed(1) + '%';
export function quantile(xs: number[], q: number): number {
  const a = xs.slice().sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.floor(q * a.length))];
}
export const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

/** Follows `base`, but never buys any of `cards`. */
export const without = (base: Policy, cards: CardId[]): Policy => cards.reduce((p, id) => banned(p, id), base);
export const LOW_CARDS = (c: Content): CardId[] => c.cards.filter((d) => Math.max(...d.nums) <= 6).map((d) => d.id);
export const HIGH_CARDS = (c: Content): CardId[] => c.cards.filter((d) => Math.min(...d.nums) >= 7).map((d) => d.id);
