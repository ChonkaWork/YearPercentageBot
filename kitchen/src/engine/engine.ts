// The pure rules of «Кубик масла» (docs/PLAN.md 2 and 5). No I/O, no clock, no Math.random.
import { CONTENT } from '../content/cards.ts';
import { mix, rng } from '../shared/rng.ts';
import type {
  Action, CardDef, CardId, Content, GameState, Intent, IntentError, IntentOutcome, Kind, LandmarkId, PayEvent,
  Result, Seat, SeatStats,
} from '../shared/types.ts';

export { CONTENT };

/** The part of a table that decides what a throw pays. GameState and GameView both fit. */
export interface Table {
  coins: [number, number];
  cards: [Record<CardId, number>, Record<CardId, number>];
  marks: [LandmarkId[], LandmarkId[]];
}

const other = (s: Seat): Seat => (s === 0 ? 1 : 0);
const emptyStats = (): SeatStats => ({ turns: 0, fromBank: 0, fromThem: 0, tips: 0, best: 0, spent: 0, extraTurns: 0, rethrows: 0 });

export function countKind(c: Content, cards: Record<CardId, number>, kind: Kind): number {
  let n = 0;
  for (const d of c.cards) if (d.kind === kind) n += cards[d.id] ?? 0;
  return n;
}
export const hasMark = (t: Table, seat: Seat, mark: LandmarkId): boolean => t.marks[seat].includes(mark);

/** The n-th throw (1-based) of a game: `dice` values 1..6 from the seed. */
export function throwDice(seed: number, n: number, dice: 1 | 2): number[] {
  const r = rng(mix(seed, n));
  const out = [1 + Math.floor(r() * 6)];
  if (dice === 2) out.push(1 + Math.floor(r() * 6));
  return out;
}

export function newGame(c: Content, seed: number, opts: { first?: Seat; game?: number; now?: number } = {}): GameState {
  const first: Seat = opts.first ?? (rng(mix(seed, 0))() < 0.5 ? 0 : 1);
  const start = (): Record<CardId, number> => {
    const o: Record<CardId, number> = {};
    for (const id of c.rules.startCards) o[id] = (o[id] ?? 0) + 1;
    return o;
  };
  const supply: Record<CardId, number> = {};
  for (const d of c.cards) supply[d.id] = d.copies;
  const coins: [number, number] = [0, 0];
  coins[first] = c.rules.startCoins[0];
  coins[other(first)] = c.rules.startCoins[1];
  const stats: [SeatStats, SeatStats] = [emptyStats(), emptyStats()];
  stats[first].turns = 1;
  return {
    v: 1, setId: c.id, seed: seed >>> 0, game: opts.game ?? 1, phase: 'play', first, turn: first, step: 'roll',
    turnNo: 1, throws: 0, dice: [], rethrown: false, extra: false, lastChance: false, coins, cards: [start(), start()], marks: [[], []],
    supply, last: null, log: [], seq: 0, winner: null, again: [false, false], stats,
    startedAt: opts.now ?? 0, finishedAt: null,
  };
}

/**
 * What a throw of `sum` by `roller` pays, in order (PLAN 2.4):
 * 1 the other seat's lures (the thrower pays what it has), 2 suppliers of both and the thrower's stations,
 * 3 the thrower's special cards, 4 tips, 5 the terrace. Returns the events and the purses after them.
 */
export function payout(c: Content, t: Table, roller: Seat, sum: number): { events: PayEvent[]; coins: [number, number] } {
  const coins: [number, number] = [t.coins[0], t.coins[1]];
  const events: PayEvent[] = [];
  const opp = other(roller);
  const hits = (d: CardDef, seat: Seat): number => (d.nums.includes(sum) ? t.cards[seat][d.id] ?? 0 : 0);
  let fromCards = 0;                           // what the cards brought the thrower: decides the tip

  for (const d of c.cards) {
    if (d.kind !== 'lure' || d.effect.k !== 'take') continue;
    const count = hits(d, opp);
    if (!count) continue;
    const due = d.effect.n * count;
    const amount = Math.min(due, coins[roller]);
    coins[roller] -= amount; coins[opp] += amount;
    events.push({ k: 'take', to: opp, from: roller, card: d.id, count, amount, short: due - amount });
  }
  for (const seat of [roller, opp] as Seat[]) {
    for (const d of c.cards) {
      if (d.kind !== 'supplier' && !(d.kind === 'station' && seat === roller)) continue;
      const count = hits(d, seat);
      if (!count) continue;
      const amount = bankAmount(c, t, seat, d) * count;
      if (amount <= 0) continue;
      coins[seat] += amount;
      if (seat === roller) fromCards += amount;
      events.push({ k: 'bank', to: seat, from: null, card: d.id, count, amount, short: 0 });
    }
  }
  for (const d of c.cards) {
    if (d.kind !== 'special') continue;
    const count = hits(d, roller);
    if (!count) continue;
    if (d.effect.k === 'fine') {
      const due = d.effect.n + d.effect.perLure * countKind(c, t.cards[opp], 'lure');
      const amount = Math.min(due, coins[opp]);
      coins[opp] -= amount; coins[roller] += amount;
      fromCards += amount;
      events.push({ k: 'fine', to: roller, from: opp, card: d.id, count, amount, short: due - amount });
    } else {
      const amount = bankAmount(c, t, roller, d);
      if (amount <= 0) continue;
      coins[roller] += amount;
      fromCards += amount;
      events.push({ k: 'bank', to: roller, from: null, card: d.id, count, amount, short: 0 });
    }
  }
  if (fromCards === 0 && c.rules.tip > 0) {
    coins[roller] += c.rules.tip;
    events.push({ k: 'tip', to: roller, from: null, card: null, count: 1, amount: c.rules.tip, short: 0 });
  }
  if (hasMark(t, roller, 'terrace') && c.rules.terraceBonus > 0) {
    coins[roller] += c.rules.terraceBonus;
    events.push({ k: 'terrace', to: roller, from: null, card: null, count: 1, amount: c.rules.terraceBonus, short: 0 });
  }
  return { events, coins };
}

/** What `seat` pays for an upgrade now: less when the opponent has already built it. */
export function markPrice(c: Content, t: Pick<Table, 'marks'>, seat: Seat, id: LandmarkId): number {
  const d = c.landmarks.find((x) => x.id === id)!;
  return t.marks[other(seat)].includes(id) ? d.follow : d.cost;
}

/** Coins one copy of a bank-paid card brings its owner. */
function bankAmount(c: Content, t: Table, seat: Seat, d: CardDef): number {
  const e = d.effect;
  if (e.k === 'bank') return e.n;
  if (e.k === 'bankPer') return e.n * countKind(c, t.cards[seat], e.per);
  if (e.k === 'bankPerMark') return e.n * t.marks[seat].length;
  return 0;
}

/** Why `seat` cannot buy this card now, or null. Does not look at whose turn it is. */
export function buyProblem(c: Content, s: Pick<GameState, 'coins' | 'cards' | 'supply'>, seat: Seat, id: CardId): IntentError | null {
  const d = c.cards.find((x) => x.id === id);
  if (!d) return 'no_card';
  if ((s.supply[id] ?? 0) <= 0) return 'sold_out';
  if (d.kind === 'special' && (s.cards[seat][id] ?? 0) > 0) return 'one_only';
  if (s.coins[seat] < d.cost) return 'no_coins';
  return null;
}
export function buildProblem(c: Content, s: Pick<GameState, 'coins' | 'marks'>, seat: Seat, id: LandmarkId): IntentError | null {
  const d = c.landmarks.find((x) => x.id === id);
  if (!d) return 'no_card';
  if (s.marks[seat].includes(id)) return 'built';
  if (id === 'star' && s.marks[seat].length < c.landmarks.length - 1) return 'star_last';
  if (s.coins[seat] < markPrice(c, s, seat, id)) return 'no_coins';
  return null;
}

function clone(s: GameState): GameState {
  return {
    ...s, dice: s.dice.slice(), coins: [s.coins[0], s.coins[1]], cards: [{ ...s.cards[0] }, { ...s.cards[1] }],
    marks: [s.marks[0].slice(), s.marks[1].slice()], supply: { ...s.supply }, log: s.log.slice(),
    again: [s.again[0], s.again[1]], stats: [{ ...s.stats[0] }, { ...s.stats[1] }],
  };
}

function record(c: Content, n: GameState, a: Action): void {
  n.last = a;
  n.log.push(a);
  if (n.log.length > c.rules.logMax) n.log.splice(0, n.log.length - c.rules.logMax);
}

function settle(c: Content, n: GameState, seat: Seat): PayEvent[] {
  const sum = n.dice.reduce((a, b) => a + b, 0);
  const before: [number, number] = [n.coins[0], n.coins[1]];
  const { events, coins } = payout(c, n, seat, sum);
  n.coins = coins;
  for (const e of events) {
    const st = n.stats[e.to];
    if (e.from === null) st.fromBank += e.amount; else st.fromThem += e.amount;
    if (e.k === 'tip') st.tips += e.amount;
  }
  for (const p of [0, 1] as Seat[]) n.stats[p].best = Math.max(n.stats[p].best, coins[p] - before[p]);
  n.step = 'buy';
  return events;
}

/** The game is over. Two stars: the fuller purse wins, equal purses are a draw. */
function finish(n: GameState, now: number): void {
  const star = [n.marks[0].includes('star'), n.marks[1].includes('star')];
  n.winner = star[0] && star[1] ? (n.coins[0] === n.coins[1] ? null : n.coins[0] > n.coins[1] ? 0 : 1) : star[0] ? 0 : 1;
  n.phase = 'done'; n.finishedAt = now; n.step = 'roll'; n.dice = [];
}

/**
 * Ends the buy step. Returns true when the same seat goes again: a double with «Столик шефа», never two in a row.
 * The last-chance turn ends the game instead.
 */
function endTurn(n: GameState, seat: Seat, now: number): boolean {
  if (n.lastChance) { finish(n, now); return false; }
  const double = n.dice.length === 2 && n.dice[0] === n.dice[1];
  const extraTurn = double && n.marks[seat].includes('table') && !n.extra;
  n.turn = extraTurn ? seat : other(seat);
  n.extra = extraTurn;
  n.step = 'roll'; n.dice = []; n.rethrown = false;
  n.turnNo += 1;
  n.stats[n.turn].turns += 1;
  if (extraTurn) n.stats[seat].extraTurns += 1;
  return extraTurn;
}

export function applyIntent(c: Content, s: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome {
  const fail = (error: IntentError): IntentOutcome => ({ ok: false, error });
  if (intent.t === 'again') {
    if (s.phase !== 'done') return fail('bad_phase');
    const n = clone(s);
    n.again[seat] = intent.on; n.seq += 1;
    if (n.again[0] && n.again[1]) {
      const loser = s.winner === null ? other(s.first) : other(s.winner);       // a draw: the other seat starts
      return { ok: true, state: newGame(c, mix(s.seed, 0x51ed + s.game), { first: loser, game: s.game + 1, now }) };
    }
    return { ok: true, state: n };
  }
  if (s.phase !== 'play') return fail('bad_phase');
  if (s.turn !== seat) return fail('not_your_turn');
  const n = clone(s);
  n.seq += 1;
  const seq = n.seq;

  switch (intent.t) {
    case 'roll': {
      const again = s.step === 'decide';
      if (s.step !== 'roll' && !(again && !s.rethrown)) return fail('bad_step');
      if (intent.dice !== 1 && intent.dice !== 2) return fail('unknown');
      if (intent.dice === 2 && !n.marks[seat].includes('stove')) return fail('no_second_die');
      n.throws += 1;
      n.dice = throwDice(s.seed, n.throws, intent.dice);
      if (again) { n.rethrown = true; n.stats[seat].rethrows += 1; }
      const waits = n.marks[seat].includes('recipe') && !n.rethrown;
      let events: PayEvent[] = [];
      if (waits) n.step = 'decide'; else events = settle(c, n, seat);
      record(c, n, { seq, seat, act: 'roll', dice: n.dice.slice(), again, waits, events, coins: [n.coins[0], n.coins[1]] });
      return { ok: true, state: n };
    }
    case 'keep': {
      if (s.step !== 'decide') return fail('bad_step');
      const events = settle(c, n, seat);
      record(c, n, { seq, seat, act: 'keep', dice: n.dice.slice(), events, coins: [n.coins[0], n.coins[1]] });
      return { ok: true, state: n };
    }
    case 'buy': {
      if (s.step !== 'buy') return fail('bad_step');
      const why = buyProblem(c, s, seat, intent.card);
      if (why) return fail(why);
      const d = c.cards.find((x) => x.id === intent.card) as CardDef;
      n.coins[seat] -= d.cost; n.stats[seat].spent += d.cost;
      n.supply[d.id] -= 1;
      n.cards[seat][d.id] = (n.cards[seat][d.id] ?? 0) + 1;
      const extraTurn = endTurn(n, seat, now);
      record(c, n, { seq, seat, act: 'buy', card: d.id, cost: d.cost, extraTurn });
      return { ok: true, state: n };
    }
    case 'build': {
      if (s.step !== 'buy') return fail('bad_step');
      const why = buildProblem(c, s, seat, intent.mark);
      if (why) return fail(why);
      const cost = markPrice(c, s, seat, intent.mark);
      n.coins[seat] -= cost; n.stats[seat].spent += cost;
      n.marks[seat].push(intent.mark);
      if (intent.mark === 'star') {
        // The seat that began the game gives the other one last turn; otherwise both have had equal turns.
        if (c.rules.lastChance && seat === s.first && !s.lastChance) {
          n.lastChance = true; n.extra = false;
          n.turn = other(seat); n.step = 'roll'; n.dice = []; n.rethrown = false;
          n.turnNo += 1; n.stats[n.turn].turns += 1;
        } else finish(n, now);
        record(c, n, { seq, seat, act: 'build', mark: intent.mark, cost, extraTurn: false });
        return { ok: true, state: n };
      }
      const extraTurn = endTurn(n, seat, now);
      record(c, n, { seq, seat, act: 'build', mark: intent.mark, cost, extraTurn });
      return { ok: true, state: n };
    }
    case 'pass': {
      if (s.step !== 'buy') return fail('bad_step');
      const extraTurn = endTurn(n, seat, now);
      record(c, n, { seq, seat, act: 'pass', extraTurn });
      return { ok: true, state: n };
    }
    default:
      return fail('unknown');
  }
}

/** Coins plus the price of everything owned (starting cards count at their price). */
export function worthOf(c: Content, t: Table, seat: Seat): number {
  let w = t.coins[seat];
  for (const d of c.cards) w += d.cost * (t.cards[seat][d.id] ?? 0);
  for (const m of c.landmarks) if (t.marks[seat].includes(m.id)) w += m.cost;
  return w;
}

export function resultOf(c: Content, s: GameState): Result {
  const minutes = s.finishedAt === null ? 0 : Math.max(1, Math.ceil((s.finishedAt - s.startedAt) / 60000));
  return {
    winner: s.winner, decidedBy: s.marks[0].includes('star') && s.marks[1].includes('star') ? (s.winner === null ? 'draw' : 'coins') : 'star',
    marks: [s.marks[0].length, s.marks[1].length],
    worth: [worthOf(c, s, 0), worthOf(c, s, 1)], stats: [{ ...s.stats[0] }, { ...s.stats[1] }],
    turns: s.turnNo, minutes,
  };
}
