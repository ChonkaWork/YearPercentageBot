// The rules of «Яйце-райце» (docs/PLAN.md 2, 5). Pure: no I/O, no clock, no randomness beyond the seed.
import { CARDS, PATRONS, RULES } from '../content/cards.ts';
import { rng, shuffled } from '../shared/rng.ts';
import {
  COLORS, TOKENS,
  type CardDef, type CardId, type Color, type ColorCount, type GameState, type Intent, type IntentError, type IntentOutcome,
  type LogEntry, type PatronDef, type PlayerState, type Price, type Result, type Rules, type Seat, type SeatScore, type Tier, type Token,
} from '../shared/types.ts';
import { discountsOf, priceOf, tokenCount, zeroTokens } from './cost.ts';

export interface Content { rules: Rules; cards: readonly CardDef[]; patrons: readonly PatronDef[] }
export const CONTENT: Content = { rules: RULES, cards: CARDS, patrons: PATRONS };

/** Renown bands for the master's title in the result (index into UK.masterTitles). */
export const TITLE_MIN = [0, 6, 11, 16, 20] as const;

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

// Lookups are cached per content object: the sim calls them millions of times.
const cardMaps = new WeakMap<Content, Map<string, CardDef>>();
export function cardDef(c: Content, id: CardId): CardDef {
  let m = cardMaps.get(c);
  if (!m) { m = new Map(c.cards.map((x) => [x.id, x])); cardMaps.set(c, m); }
  const d = m.get(id);
  if (!d) throw new Error(`unknown card ${id}`);
  return d;
}
function patronDef(c: Content, id: string): PatronDef {
  const d = c.patrons.find((p) => p.id === id);
  if (!d) throw new Error(`unknown patron ${id}`);
  return d;
}

function newPlayer(): PlayerState {
  return { tokens: zeroTokens(), cards: [], reserved: [], patrons: [], turns: 0 };
}

/** A fresh game in phase 'play': shuffled decks, full rows, the patrons of this fair. `first` defaults to a coin flip from the seed. */
export function newGame(c: Content, seed: number, opts: { first?: Seat; game?: number; now?: number } = {}): GameState {
  const rnd = rng(seed);
  const R = c.rules;
  const decks = ([1, 2, 3] as Tier[]).map((t) => shuffled(c.cards.filter((x) => x.tier === t).map((x) => x.id), rnd)) as GameState['decks'];
  const rows = decks.map((d) => {
    const row: (CardId | null)[] = [];
    for (let i = 0; i < R.rowSize; i++) row.push(d.shift() ?? null);
    return row;
  }) as GameState['rows'];
  const patrons = shuffled(c.patrons.map((p) => p.id), rnd).slice(0, R.patronsOut);
  const coin: Seat = rnd() < 0.5 ? 0 : 1;
  const first = opts.first ?? coin;
  const bank = zeroTokens();
  for (const col of COLORS) bank[col] = R.bankPerColor;
  bank.wax = R.wax;
  const players: [PlayerState, PlayerState] = [newPlayer(), newPlayer()];
  return {
    v: 1, seed, game: opts.game ?? 0, phase: 'play', decks, rows, bank, patrons, players, first, turn: first, pending: 0,
    lastRound: false, log: [], seq: 0, again: [false, false], startedAt: opts.now ?? 0, finishedAt: null,
  };
}

export function discountsFor(c: Content, p: Pick<PlayerState, 'cards'>): ColorCount {
  return discountsOf(p.cards.map((id) => cardDef(c, id)));
}

export function pointsOf(c: Content, p: Pick<PlayerState, 'cards' | 'patrons'>): number {
  let n = 0;
  for (const id of p.cards) n += cardDef(c, id).points;
  for (const id of p.patrons) n += patronDef(c, id).points;
  return n;
}

/** What `card` would cost `seat` right now. */
export function priceFor(c: Content, s: GameState, seat: Seat, card: CardId): Price {
  const p = s.players[seat];
  return priceOf(cardDef(c, card), discountsFor(c, p), p.tokens);
}

/** Where a card is, from the point of view of the player to move: a row slot, their reserve, or nowhere. */
function locate(s: GameState, seat: Seat, card: CardId): { from: 'row'; tier: Tier; slot: number } | { from: 'reserve'; index: number } | null {
  for (let t = 0; t < 3; t++) {
    const slot = s.rows[t].indexOf(card);
    if (slot >= 0) return { from: 'row', tier: (t + 1) as Tier, slot };
  }
  const index = s.players[seat].reserved.findIndex((r) => r.card === card);
  return index >= 0 ? { from: 'reserve', index } : null;
}

/** Every legal intent of the player to move, except the many ways to discard. Empty only when `pass` is the one legal move. */
export function legalIntents(c: Content, s: GameState): Intent[] {
  if (s.phase !== 'play' || s.pending > 0) return [];
  const R = c.rules;
  const me = s.players[s.turn];
  const out: Intent[] = [];
  const disc = discountsFor(c, me);
  for (const row of s.rows) for (const id of row) if (id && priceOf(cardDef(c, id), disc, me.tokens).affordable) out.push({ t: 'buy', card: id });
  for (const r of me.reserved) if (priceOf(cardDef(c, r.card), disc, me.tokens).affordable) out.push({ t: 'buy', card: r.card });
  const avail = COLORS.filter((col) => s.bank[col] > 0);
  const n = avail.length;
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      for (let d = b + 1; d < n; d++) out.push({ t: 'take', colors: [avail[a], avail[b], avail[d]] });
      out.push({ t: 'take', colors: [avail[a], avail[b]] });
    }
    out.push({ t: 'take', colors: [avail[a]] });
    if (s.bank[avail[a]] >= R.pairMin) out.push({ t: 'take', colors: [avail[a], avail[a]] });
  }
  if (me.reserved.length < R.reserveLimit) {
    for (const row of s.rows) for (const id of row) if (id) out.push({ t: 'reserve', card: id });
    for (let t = 0; t < 3; t++) if (s.decks[t].length > 0) out.push({ t: 'draw', tier: (t + 1) as Tier });
  }
  return out;
}

function fail(error: IntentError): IntentOutcome { return { ok: false, error }; }

function clone(s: GameState): GameState {
  return {
    ...s,
    decks: [s.decks[0].slice(), s.decks[1].slice(), s.decks[2].slice()],
    rows: [s.rows[0].slice(), s.rows[1].slice(), s.rows[2].slice()],
    bank: { ...s.bank },
    patrons: s.patrons.slice(),
    players: s.players.map((p) => ({
      tokens: { ...p.tokens }, cards: p.cards.slice(), reserved: p.reserved.map((r) => ({ ...r })), patrons: p.patrons.slice(), turns: p.turns,
    })) as [PlayerState, PlayerState],
    log: s.log.slice(),
    again: [s.again[0], s.again[1]],
  };
}

type Entry = LogEntry extends infer E ? (E extends LogEntry ? Omit<E, 'seq' | 'seat' | 'turn'> : never) : never;
function write(c: Content, s: GameState, seat: Seat, e: Entry): void {
  s.seq += 1;
  s.log.push({ seq: s.seq, seat, turn: s.players[seat].turns + 1, ...e } as LogEntry);
  if (s.log.length > c.rules.logKeep) s.log.splice(0, s.log.length - c.rules.logKeep);
}

/** Puts the top card of the deck into an emptied slot; returns it (null when the deck is empty). */
function refill(s: GameState, tier: Tier, slot: number): CardId | null {
  const next = s.decks[tier - 1].shift() ?? null;
  s.rows[tier - 1][slot] = next;
  return next;
}

/** The patron who comes to `seat` now, if any: the most valuable one whose wishes are met, the leftmost among equals. */
export function visitingPatron(c: Content, s: GameState, seat: Seat): string | null {
  const disc = discountsFor(c, s.players[seat]);
  let best: PatronDef | null = null;
  for (const id of s.patrons) {
    const p = patronDef(c, id);
    if (COLORS.every((col) => disc[col] >= p.need[col]) && (!best || p.points > best.points)) best = p;
  }
  return best ? best.id : null;
}

function finish(s: GameState, now: number): void {
  s.phase = 'done';
  s.pending = 0;
  s.finishedAt = now;
}

/** The end of a turn: one patron, the target, the last round, the next player. Mutates the (already cloned) state. */
function endTurn(c: Content, s: GameState, seat: Seat, now: number): void {
  const me = s.players[seat];
  const visitor = visitingPatron(c, s, seat);
  if (visitor) {
    s.patrons = s.patrons.filter((id) => id !== visitor);
    me.patrons.push(visitor);
    write(c, s, seat, { k: 'patron', patron: visitor });
  }
  if (!s.lastRound && pointsOf(c, me) >= c.rules.target) {
    s.lastRound = true;
    write(c, s, seat, { k: 'last' });
  }
  me.turns += 1;
  s.pending = 0;
  if (s.lastRound && seat !== s.first) { finish(s, now); return; }
  s.turn = other(seat);
}

/** After an action that may overfill the hand: either ask for a discard or end the turn. */
function settle(c: Content, s: GameState, seat: Seat, now: number): void {
  const over = tokenCount(s.players[seat].tokens) - c.rules.handLimit;
  if (over > 0) { s.pending = over; return; }
  endTurn(c, s, seat, now);
}

/**
 * Applies one intent of `seat`. Never mutates `state`. `now` is epoch ms, used only for startedAt / finishedAt.
 * Checks happen in the order of the table in docs/PLAN.md 5.
 */
export function applyIntent(c: Content, state: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome {
  const R = c.rules;
  if (intent.t === 'again') {
    if (state.phase !== 'done') return fail('bad_phase');
    const s = clone(state);
    s.again[seat] = intent.on;
    if (s.again[0] && s.again[1]) {
      const res = resultOf(c, state);
      const first: Seat = res.winner === null ? other(state.first) : other(res.winner);     // the loser starts; after a draw the other one
      return { ok: true, state: newGame(c, (Math.imul(state.seed, 1664525) + 1013904223 + state.game) >>> 0, { first, game: state.game + 1, now }) };
    }
    return { ok: true, state: s };
  }
  if (state.phase !== 'play') return fail('bad_phase');
  if (state.turn !== seat) return fail('not_your_turn');

  if (intent.t === 'discard') {
    if (state.pending === 0 || intent.tokens.length !== state.pending) return fail('no_discard');
    const s = clone(state);
    const me = s.players[seat];
    for (const t of intent.tokens) {
      if (!TOKENS.includes(t) || me.tokens[t] <= 0) return fail('no_discard');
      me.tokens[t] -= 1;
      s.bank[t] += 1;
    }
    write(c, s, seat, { k: 'discard', tokens: intent.tokens.slice() });
    endTurn(c, s, seat, now);
    return { ok: true, state: s };
  }
  if (state.pending > 0) return fail('discard_first');

  const s = clone(state);
  const me = s.players[seat];

  if (intent.t === 'take') {
    const cols = intent.colors;
    const pair = cols.length === 2 && cols[0] === cols[1];
    if (cols.length < 1 || cols.length > R.takeDifferent || cols.some((x) => !COLORS.includes(x))) return fail('bad_take');
    if (!pair && new Set(cols).size !== cols.length) return fail('bad_take');
    if (cols.some((x) => s.bank[x] <= 0)) return fail('bank_empty');
    if (pair && s.bank[cols[0]] < R.pairMin) return fail('pair_low');
    for (const x of cols) { s.bank[x] -= 1; me.tokens[x] += 1; }
    write(c, s, seat, { k: 'take', tokens: cols.slice() as Color[] });
    settle(c, s, seat, now);
    return { ok: true, state: s };
  }

  if (intent.t === 'reserve' || intent.t === 'draw') {
    let card: CardId;
    let tier: Tier;
    let slot: number | null = null;
    let next: CardId | null = null;
    if (intent.t === 'reserve') {
      const at = locate(s, seat, intent.card);
      if (!at || at.from !== 'row') return fail('no_card');
      if (me.reserved.length >= R.reserveLimit) return fail('reserve_full');
      card = intent.card; tier = at.tier; slot = at.slot;
      next = refill(s, tier, slot);
    } else {
      if (intent.tier !== 1 && intent.tier !== 2 && intent.tier !== 3) return fail('no_card');
      if (s.decks[intent.tier - 1].length === 0) return fail('no_card');
      if (me.reserved.length >= R.reserveLimit) return fail('reserve_full');
      tier = intent.tier;
      card = s.decks[tier - 1].shift() as CardId;
    }
    me.reserved.push({ card, blind: intent.t === 'draw' });
    const wax = s.bank.wax > 0;
    if (wax) { s.bank.wax -= 1; me.tokens.wax += 1; }
    write(c, s, seat, { k: 'reserve', card, tier, from: intent.t === 'draw' ? 'deck' : 'row', slot, wax, refill: next });
    settle(c, s, seat, now);
    return { ok: true, state: s };
  }

  if (intent.t === 'buy') {
    const at = locate(s, seat, intent.card);
    if (!at) return fail('no_card');
    const price = priceOf(cardDef(c, intent.card), discountsFor(c, me), me.tokens);
    if (!price.affordable) return fail('cannot_pay');
    for (const t of TOKENS) { me.tokens[t] -= price.pay[t]; s.bank[t] += price.pay[t]; }
    let next: CardId | null = null;
    let slot: number | null = null;
    if (at.from === 'row') { slot = at.slot; next = refill(s, at.tier, at.slot); }
    else me.reserved.splice(at.index, 1);
    me.cards.push(intent.card);
    write(c, s, seat, { k: 'buy', card: intent.card, from: at.from, slot, paid: price.pay, refill: next });
    endTurn(c, s, seat, now);
    return { ok: true, state: s };
  }

  if (intent.t === 'pass') {
    if (legalIntents(c, state).length > 0) return fail('can_move');
    const prev = s.log[s.log.length - 1];
    const bothStuck = prev !== undefined && prev.k === 'pass' && prev.seat !== seat;
    write(c, s, seat, { k: 'pass' });
    if (bothStuck) { me.turns += 1; finish(s, now); return { ok: true, state: s }; }
    endTurn(c, s, seat, now);
    return { ok: true, state: s };
  }
  return fail('unknown');
}

export function scoreOf(c: Content, s: GameState, seat: Seat): SeatScore {
  const p = s.players[seat];
  let cardPoints = 0;
  for (const id of p.cards) cardPoints += cardDef(c, id).points;
  let patronPoints = 0;
  for (const id of p.patrons) patronPoints += patronDef(c, id).points;
  return {
    points: cardPoints + patronPoints, cardPoints, patronPoints,
    cards: p.cards.length, patrons: p.patrons.length, tokens: tokenCount(p.tokens), turns: p.turns,
  };
}

/** Final result: more renown wins; equal renown goes to the second mover (rules.tie; the sim can also try "fewer pysanky, then a draw"). */
export function resultOf(c: Content, s: GameState): Result {
  const a = scoreOf(c, s, 0);
  const b = scoreOf(c, s, 1);
  let winner: Seat | null = null;
  let decidedBy: Result['decidedBy'] = 'draw';
  const second: Seat = other(s.first);
  if (a.points !== b.points) { winner = a.points > b.points ? 0 : 1; decidedBy = 'points'; }
  else if (c.rules.tie === 'second') { winner = second; decidedBy = 'second'; }
  else if (a.cards !== b.cards) { winner = a.cards < b.cards ? 0 : 1; decidedBy = 'cards'; }
  const title = (t: number): number => {
    let i = 0;
    for (let k = 0; k < TITLE_MIN.length; k++) if (t >= TITLE_MIN[k]) i = k;
    return i;
  };
  const minutes = s.finishedAt === null ? 0 : Math.max(0, Math.round((s.finishedAt - s.startedAt) / 60000));
  return { scores: [a, b], winner, decidedBy, titles: [title(a.points), title(b.points)], minutes };
}

export type { Token };
