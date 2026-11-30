// Reference tests for the rules (docs/PLAN.md 2 and 5). WS1 extends this file; nothing here is deleted.
import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot.ts';
import { CARDS, MOTIFS, PATRONS, RULES } from '../content/cards.ts';
import { COLORS, type CardId, type GameState, type Intent, type Seat, type Token } from '../shared/types.ts';
import { priceOf, tokenCount, zeroColors, zeroTokens } from './cost.ts';
import { applyIntent, CONTENT, legalIntents, newGame, pointsOf, resultOf, visitingPatron } from './engine.ts';
import { viewFor } from './view.ts';

const C = CONTENT;
function must(s: GameState, seat: Seat, intent: Intent): GameState {
  const r = applyIntent(C, s, seat, intent, 1000);
  if (!r.ok) throw new Error(`${r.error} for ${JSON.stringify(intent)}`);
  return r.state;
}
function err(s: GameState, seat: Seat, intent: Intent): string {
  const r = applyIntent(C, s, seat, intent, 1000);
  return r.ok ? 'ok' : r.error;
}
/** A game where seat 0 moves first, with hands and cards set directly. */
function setup(edit: (s: GameState) => void = () => {}): GameState {
  const s = newGame(C, 42, { first: 0 });
  edit(s);
  return s;
}
function playOut(seed: number, levels: ['greedy' | 'strong', 'greedy' | 'strong']): GameState {
  let s = newGame(C, seed);
  for (let i = 0; i < 1000 && s.phase === 'play'; i++) s = must(s, s.turn, chooseIntent(C, viewFor(C, s, s.turn), levels[s.turn]));
  return s;
}

describe('content', () => {
  it('has 65 cards in 13 families of five colours, 8 patrons', () => {
    expect(CARDS.length).toBe(65);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(65);
    expect(CARDS.filter((c) => c.tier === 1).length).toBe(30);
    expect(CARDS.filter((c) => c.tier === 2).length).toBe(20);
    expect(CARDS.filter((c) => c.tier === 3).length).toBe(15);
    for (const col of COLORS) expect(CARDS.filter((c) => c.color === col).length).toBe(13);
    expect(MOTIFS.length).toBe(13);
    expect(PATRONS.length).toBe(8);
  });
  it('asks every colour for the same number of jars', () => {
    const sums = COLORS.map((col) => CARDS.reduce((n, c) => n + c.cost[col], 0));
    expect(new Set(sums).size).toBe(1);
  });
});

describe('newGame', () => {
  it('deals three rows, three patrons and a full bank', () => {
    const s = newGame(C, 7);
    expect(s.rows.map((r) => r.length)).toEqual([3, 3, 3]);
    expect(s.decks.map((d) => d.length)).toEqual([27, 17, 12]);
    expect(s.patrons.length).toBe(3);
    expect(s.bank).toEqual({ yellow: 5, red: 5, green: 5, blue: 5, black: 5, wax: 4 });
    expect(s.turn).toBe(s.first);
  });
  it('is decided by the seed', () => {
    expect(newGame(C, 7)).toEqual(newGame(C, 7));
    expect(newGame(C, 7).rows).not.toEqual(newGame(C, 8).rows);
  });
});

describe('take', () => {
  it('takes three different colours and passes the turn', () => {
    const s = must(setup(), 0, { t: 'take', colors: ['yellow', 'red', 'blue'] });
    expect(s.players[0].tokens).toMatchObject({ yellow: 1, red: 1, blue: 1, green: 0 });
    expect(s.bank).toMatchObject({ yellow: 4, red: 4, blue: 4, green: 5 });
    expect(s.turn).toBe(1);
    expect(s.players[0].turns).toBe(1);
  });
  it('takes a pair only from a pile of four or more', () => {
    const s = setup((x) => { x.bank.red = 3; });
    expect(err(s, 0, { t: 'take', colors: ['red', 'red'] })).toBe('pair_low');
    expect(err(s, 0, { t: 'take', colors: ['green', 'green'] })).toBe('ok');
  });
  it('rejects wrong shapes', () => {
    const s = setup((x) => { x.bank.blue = 0; });
    expect(err(s, 0, { t: 'take', colors: [] })).toBe('bad_take');
    expect(err(s, 0, { t: 'take', colors: ['red', 'red', 'green'] })).toBe('bad_take');
    expect(err(s, 0, { t: 'take', colors: ['red', 'green', 'yellow', 'black'] })).toBe('bad_take');
    expect(err(s, 0, { t: 'take', colors: ['wax' as never] })).toBe('bad_take');
    expect(err(s, 0, { t: 'take', colors: ['blue', 'red'] })).toBe('bank_empty');
    expect(err(s, 0, { t: 'take', colors: ['red'] })).toBe('ok');
    expect(err(s, 1, { t: 'take', colors: ['red'] })).toBe('not_your_turn');
  });
});

describe('hand limit', () => {
  it('asks for a discard and keeps the turn until it is made', () => {
    const s0 = setup((x) => { x.players[0].tokens = { ...zeroTokens(), yellow: 3, red: 3, green: 3 }; });
    const s1 = must(s0, 0, { t: 'take', colors: ['yellow', 'red', 'blue'] });
    expect(s1.pending).toBe(2);
    expect(s1.turn).toBe(0);
    expect(err(s1, 0, { t: 'take', colors: ['black'] })).toBe('discard_first');
    expect(err(s1, 0, { t: 'discard', tokens: ['yellow'] })).toBe('no_discard');
    expect(err(s1, 0, { t: 'discard', tokens: ['black', 'black'] })).toBe('no_discard');
    const s2 = must(s1, 0, { t: 'discard', tokens: ['blue', 'green'] });
    expect(tokenCount(s2.players[0].tokens)).toBe(10);
    expect(s2.pending).toBe(0);
    expect(s2.turn).toBe(1);
    expect(s2.bank.blue).toBe(5);
  });
});

describe('reserve', () => {
  it('moves a face-up card to the reserve, gives wax and refills the slot', () => {
    const s0 = setup();
    const card = s0.rows[1][2] as CardId;
    const next = s0.decks[1][0];
    const s1 = must(s0, 0, { t: 'reserve', card });
    expect(s1.players[0].reserved).toEqual([{ card, blind: false }]);
    expect(s1.players[0].tokens.wax).toBe(1);
    expect(s1.bank.wax).toBe(3);
    expect(s1.rows[1][2]).toBe(next);
  });
  it('draws blind from a deck and hides the card from the other seat', () => {
    const s0 = setup();
    const top = s0.decks[2][0];
    const s1 = must(s0, 0, { t: 'draw', tier: 3 });
    expect(s1.players[0].reserved).toEqual([{ card: top, blind: true }]);
    expect(viewFor(C, s1, 0).players[0].reserved[0]).toEqual({ card: top, tier: 3, blind: true });
    expect(viewFor(C, s1, 1).players[0].reserved[0]).toEqual({ card: null, tier: 3, blind: true });
    const hidden = viewFor(C, s1, 1).log.find((e) => e.k === 'reserve');
    expect(hidden && hidden.k === 'reserve' && hidden.card).toBe(null);
    expect(JSON.stringify(viewFor(C, s1, 1))).not.toContain(`"${top}"`);
  });
  it('holds at most three and works without wax', () => {
    const s = setup((x) => { x.players[0].reserved = [{ card: 'k-red', blind: false }, { card: 'k-blue', blind: false }, { card: 'k-green', blind: true }]; });
    expect(err(s, 0, { t: 'draw', tier: 1 })).toBe('reserve_full');
    expect(err(s, 0, { t: 'reserve', card: s.rows[0][0] as CardId })).toBe('reserve_full');
    const dry = setup((x) => { x.bank.wax = 0; });
    const after = must(dry, 0, { t: 'draw', tier: 1 });
    expect(after.players[0].tokens.wax).toBe(0);
    expect(err(dry, 0, { t: 'reserve', card: 'nope' })).toBe('no_card');
  });
});

describe('buy', () => {
  it('pays dyes first, then wax, minus the discounts', () => {
    const card = CARDS.find((c) => c.id === 'r-red')!;          // costs 2 red, 2 green, 3 yellow
    expect(card.cost).toEqual({ ...zeroColors(), red: 2, green: 2, yellow: 3 });
    const price = priceOf(card, { ...zeroColors(), yellow: 1 }, { ...zeroTokens(), red: 2, green: 1, yellow: 1, wax: 2 });
    expect(price.pay).toEqual({ ...zeroTokens(), red: 2, green: 1, yellow: 1, wax: 2 });
    expect(price.affordable).toBe(true);
    const poor = priceOf(card, zeroColors(), { ...zeroTokens(), red: 2, wax: 1 });
    expect(poor.short).toBe(4);
    expect(poor.affordable).toBe(false);
  });
  it('buys from the row: tokens go back to the bank, the slot is refilled, the turn passes', () => {
    const s0 = setup((x) => {
      x.rows[0][0] = 'k-yellow';                                  // 1 red, 1 green, 1 blue
      x.players[0].tokens = { ...zeroTokens(), red: 1, green: 1, wax: 1 };
      x.bank = { ...x.bank, red: 4, green: 4, wax: 3 };
    });
    const next = s0.decks[0][0];
    const s1 = must(s0, 0, { t: 'buy', card: 'k-yellow' });
    expect(s1.players[0].cards).toEqual(['k-yellow']);
    expect(tokenCount(s1.players[0].tokens)).toBe(0);
    expect(s1.bank).toMatchObject({ red: 5, green: 5, wax: 4 });
    expect(s1.rows[0][0]).toBe(next);
    expect(s1.turn).toBe(1);
    expect(err(s0, 0, { t: 'buy', card: s0.rows[2][0] as CardId })).toBe('cannot_pay');
  });
  it('buys from the reserve but not from the other reserve', () => {
    const s0 = setup((x) => {
      x.players[0].reserved = [{ card: 'k-yellow', blind: true }];
      x.players[1].reserved = [{ card: 'k-red', blind: false }];
      x.players[0].tokens = { ...zeroTokens(), red: 1, green: 1, blue: 1, black: 1 };
    });
    expect(err(s0, 0, { t: 'buy', card: 'k-red' })).toBe('no_card');
    const s1 = must(s0, 0, { t: 'buy', card: 'k-yellow' });
    expect(s1.players[0].reserved).toEqual([]);
    const entry = viewFor(C, s1, 1).log.find((e) => e.k === 'buy');
    expect(entry && entry.k === 'buy' && entry.card).toBe('k-yellow');   // a bought card is public
  });
});

describe('patrons and the end', () => {
  const six = ['k-yellow', 'd-yellow', 's-yellow', 'k-red', 'd-red'];
  it('a patron comes at the end of the turn in which the wishes are met, one a turn', () => {
    const s0 = setup((x) => {
      x.patrons = ['panas', 'jacqueline', 'tymish'];
      x.players[0].cards = six.slice();
      x.rows[0][0] = 's-red';                                     // 3 black
      x.players[0].tokens = { ...zeroTokens(), black: 3 };
    });
    expect(visitingPatron(C, s0, 0)).toBe(null);
    const s1 = must(s0, 0, { t: 'buy', card: 's-red' });
    expect(s1.players[0].patrons).toEqual(['panas']);
    expect(s1.patrons).toEqual(['jacqueline', 'tymish']);
    expect(pointsOf(C, s1.players[0])).toBe(3);
  });
  it('reaching the target starts the last round; the second mover ends the game', () => {
    const rich = (x: GameState, seat: Seat): void => { x.players[seat].cards = ['g-yellow', 'g-red', 'g-green', 'g-blue']; };   // 20 points
    const a = setup((x) => { rich(x, 0); });
    const a1 = must(a, 0, { t: 'take', colors: ['red'] });
    expect(a1.lastRound).toBe(true);
    expect(a1.phase).toBe('play');
    expect(a1.turn).toBe(1);
    const a2 = must(a1, 1, { t: 'take', colors: ['red'] });
    expect(a2.phase).toBe('done');
    expect(resultOf(C, a2).winner).toBe(0);
    const b = setup((x) => { rich(x, 1); });
    const b1 = must(b, 0, { t: 'take', colors: ['red'] });
    const b2 = must(b1, 1, { t: 'take', colors: ['red'] });
    expect(b2.phase).toBe('done');
    expect(b2.players[0].turns).toBe(b2.players[1].turns);
  });
  it('equal renown goes to the second mover', () => {
    const s = setup((x) => { x.players[0].cards = ['g-yellow', 'g-red', 'g-green', 'g-blue']; x.players[1].cards = ['g-black', 't-red', 't-green', 't-blue', 'n-red']; });
    const done = must(must(s, 0, { t: 'take', colors: ['red'] }), 1, { t: 'take', colors: ['red'] });
    const r = resultOf(C, done);
    expect(r.scores[0].points).toBe(20);
    expect(r.scores[1].points).toBe(20);
    expect(r.winner).toBe(1);
    expect(r.decidedBy).toBe('second');
  });
  it('rematch: both vote, the loser starts, a new deal', () => {
    const s = setup((x) => { x.players[0].cards = ['g-yellow', 'g-red', 'g-green', 'g-blue']; });
    const done = must(must(s, 0, { t: 'take', colors: ['red'] }), 1, { t: 'take', colors: ['red'] });
    const one = must(done, 0, { t: 'again', on: true });
    expect(one.phase).toBe('done');
    const two = must(one, 1, { t: 'again', on: true });
    expect(two.phase).toBe('play');
    expect(two.game).toBe(1);
    expect(two.first).toBe(1);
    expect(two.players[0].cards).toEqual([]);
  });
});

describe('pass', () => {
  it('is legal only when nothing else is', () => {
    expect(err(setup(), 0, { t: 'pass' })).toBe('can_move');
    const stuck = setup((x) => {
      x.bank = zeroTokens();
      x.players[0].reserved = [{ card: 'g-red', blind: false }, { card: 'g-blue', blind: false }, { card: 'g-green', blind: false }];
    });
    expect(legalIntents(C, stuck)).toEqual([]);
    expect(err(stuck, 0, { t: 'pass' })).toBe('ok');
  });
});

describe('whole games', () => {
  it('bots only make legal moves, the input is never mutated, and every game ends', () => {
    for (let seed = 1; seed <= 30; seed++) {
      let s = newGame(C, seed);
      const frozen = JSON.stringify(s);
      const first = s;
      for (let i = 0; i < 1000 && s.phase === 'play'; i++) {
        const level = (seed + s.turn) % 2 === 0 ? 'strong' : 'greedy';
        s = must(s, s.turn, chooseIntent(C, viewFor(C, s, s.turn), level));
        expect(tokenCount(s.players[0].tokens) - (s.turn === 0 ? s.pending : 0)).toBeLessThanOrEqual(RULES.handLimit);
        const total = (t: Token): number => s.bank[t] + s.players[0].tokens[t] + s.players[1].tokens[t];
        for (const col of COLORS) expect(total(col)).toBe(RULES.bankPerColor);
        expect(total('wax')).toBe(RULES.wax);
      }
      expect(JSON.stringify(first)).toBe(frozen);
      expect(s.phase).toBe('done');
      expect(s.players[0].turns).toBe(s.players[1].turns);
      const r = resultOf(C, s);
      expect(Math.max(r.scores[0].points, r.scores[1].points)).toBeGreaterThanOrEqual(RULES.target);
    }
  });
  it('the strong bot beats the greedy one', () => {
    let wins = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const a = playOut(seed, ['strong', 'greedy']);
      const b = playOut(seed, ['greedy', 'strong']);
      if (resultOf(C, a).winner === 0) wins++;
      if (resultOf(C, b).winner === 1) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(56);                       // 70% of 80; the sim says 83%
  });
});

// ---------- step 0 additions (docs/PLAN.md 13.1) ----------

const stuckHands = (x: GameState): void => {
  x.bank = zeroTokens();
  x.players[0].tokens = zeroTokens();
  x.players[1].tokens = zeroTokens();
  x.players[0].reserved = [{ card: 'g-red', blind: false }, { card: 'g-blue', blind: false }, { card: 'g-green', blind: false }];
  x.players[1].reserved = [{ card: 'g-yellow', blind: false }, { card: 't-blue', blind: false }, { card: 't-green', blind: true }];
};

describe('every error code, in the stated order', () => {
  it('bad_phase and not_your_turn come first', () => {
    const s = setup();
    expect(err(s, 0, { t: 'again', on: true })).toBe('bad_phase');
    const done = { ...s, phase: 'done' as const };
    for (const i of [{ t: 'take', colors: ['red'] }, { t: 'reserve', card: 'k-red' }, { t: 'draw', tier: 1 }, { t: 'buy', card: 'k-red' }, { t: 'discard', tokens: ['red'] }, { t: 'pass' }] as Intent[]) {
      expect(err(done, 0, i)).toBe('bad_phase');
    }
    expect(err(s, 1, { t: 'take', colors: ['red', 'red', 'red'] })).toBe('not_your_turn');   // before bad_take
    expect(err(s, 1, { t: 'discard', tokens: ['red'] })).toBe('not_your_turn');
  });
  it('discard_first comes before the checks of the action itself', () => {
    const s = setup((x) => { x.pending = 1; });
    for (const i of [{ t: 'take', colors: ['red', 'red', 'red'] }, { t: 'reserve', card: 'zz-zz' }, { t: 'draw', tier: 9 as never }, { t: 'buy', card: 'zz-zz' }, { t: 'pass' }] as Intent[]) {
      expect(err(s, 0, i)).toBe('discard_first');
    }
  });
  it('take: bad_take, then bank_empty, then pair_low', () => {
    const s = setup((x) => { x.bank.red = 0; x.bank.green = 3; });
    expect(err(s, 0, { t: 'take', colors: ['red', 'red', 'red'] })).toBe('bad_take');
    expect(err(s, 0, { t: 'take', colors: ['red', 'red'] })).toBe('bank_empty');
    expect(err(s, 0, { t: 'take', colors: ['green', 'green'] })).toBe('pair_low');
    expect(err(s, 0, { t: 'take', colors: ['green', 'yellow'] })).toBe('ok');
  });
  it('reserve and draw: no_card before reserve_full; buy: no_card before cannot_pay', () => {
    const full = setup((x) => { x.players[0].reserved = [{ card: 'k-red', blind: false }, { card: 'k-blue', blind: false }, { card: 'k-green', blind: false }]; x.decks[1] = []; });
    const down = full.decks[0][0];                                                    // in a stack, not face up
    expect(err(full, 0, { t: 'reserve', card: down })).toBe('no_card');
    expect(err(full, 0, { t: 'reserve', card: 'k-red' })).toBe('no_card');             // in the basket, not in a row
    expect(err(full, 0, { t: 'draw', tier: 2 })).toBe('no_card');                      // empty stack
    expect(err(full, 0, { t: 'draw', tier: 0 as never })).toBe('no_card');
    expect(err(full, 0, { t: 'draw', tier: 1 })).toBe('reserve_full');
    expect(err(full, 0, { t: 'buy', card: down })).toBe('no_card');
    expect(err(full, 0, { t: 'buy', card: full.rows[2][0] as CardId })).toBe('cannot_pay');
  });
  it('discard: no_discard for the wrong number, tokens the hand lacks, and when nothing is pending', () => {
    expect(err(setup(), 0, { t: 'discard', tokens: ['red'] })).toBe('no_discard');
    const s = setup((x) => { x.pending = 2; x.players[0].tokens = { ...zeroTokens(), red: 5, wax: 5 }; });
    expect(err(s, 0, { t: 'discard', tokens: ['red'] })).toBe('no_discard');
    expect(err(s, 0, { t: 'discard', tokens: ['red', 'red', 'red'] })).toBe('no_discard');
    expect(err(s, 0, { t: 'discard', tokens: ['red', 'blue'] })).toBe('no_discard');
    expect(err(s, 0, { t: 'discard', tokens: ['red', 'wax'] })).toBe('ok');             // wax may be given back
  });
  it('can_move: pass while any move exists', () => {
    expect(err(setup(), 0, { t: 'pass' })).toBe('can_move');
    expect(err(setup((x) => { stuckHands(x); x.bank.red = 1; }), 0, { t: 'pass' })).toBe('can_move');   // a jar can still be taken
  });
});

describe('more rules', () => {
  it('a pair leaves the right bank, one or two different jars are fine', () => {
    const s = must(setup(), 0, { t: 'take', colors: ['blue', 'blue'] });
    expect(s.bank.blue).toBe(3);
    expect(s.players[0].tokens.blue).toBe(2);
    const t = must(setup(), 0, { t: 'take', colors: ['blue', 'black'] });
    expect(t.bank).toMatchObject({ blue: 4, black: 4 });
  });
  it('reserving the last card of a stack leaves the slot empty, and so does buying it', () => {
    const r = setup((x) => { x.decks[0] = []; });
    const slot = r.rows[0].findIndex((c) => c !== null);
    const after = must(r, 0, { t: 'reserve', card: r.rows[0][slot] as CardId });
    expect(after.rows[0][slot]).toBeNull();
    expect(viewFor(C, after, 1).rows[0][slot]).toBeNull();
    const b = setup((x) => { x.decks[0] = []; x.rows[0][0] = 'k-yellow'; x.players[0].tokens = { ...zeroTokens(), red: 1, green: 1, blue: 1 }; });
    const bought = must(b, 0, { t: 'buy', card: 'k-yellow' });
    expect(bought.rows[0][0]).toBeNull();
    expect(err(bought, 1, { t: 'buy', card: 'k-yellow' })).toBe('no_card');
    // an empty slot is never offered by the bot or listed as legal
    const legal = legalIntents(C, bought);
    expect(legal.every((i) => !('card' in i) || i.card !== null)).toBe(true);
  });
  it('wax covers exactly the missing dyes and never replaces a dye the hand has', () => {
    const card = CARDS.find((c) => c.id === 'k-yellow')!;                // 1 red, 1 green, 1 blue
    const p = priceOf(card, zeroColors(), { ...zeroTokens(), red: 1, wax: 5 });
    expect(p.pay).toEqual({ ...zeroTokens(), red: 1, wax: 2 });
    expect(p.affordable).toBe(true);
    const q = priceOf(card, { ...zeroColors(), green: 1 }, { ...zeroTokens(), red: 1, green: 1, wax: 1 });   // green is covered by a pysanka
    expect(q.pay).toEqual({ ...zeroTokens(), red: 1, wax: 1 });
    expect(q.discount.green).toBe(1);
  });
  it('two visitors met in one turn: the more valuable first, the other at the end of my next turn, unless the opponent wins it in between', () => {
    const mine = ['k-yellow', 'd-yellow', 's-yellow', 'k-red', 'd-red', 's-red', 'k-green', 'd-green', 'k-blue', 'd-blue', 'k-black', 'd-black'];
    const base = (x: GameState): void => { x.patrons = ['panas', 'jacqueline', 'tymish']; x.players[0].cards = mine.slice(); };
    const s1 = must(setup(base), 0, { t: 'take', colors: ['red'] });
    expect(s1.players[0].patrons).toEqual(['jacqueline']);                  // 4 renown beats 3
    expect(s1.patrons).toEqual(['panas', 'tymish']);
    const s2 = must(s1, 1, { t: 'take', colors: ['red'] });
    const s3 = must(s2, 0, { t: 'take', colors: ['red'] });
    expect(s3.players[0].patrons).toEqual(['jacqueline', 'panas']);
    expect(s3.patrons).toEqual(['tymish']);
    const theirs = ['h-yellow', 'o-yellow', 'v-yellow', 'h-red', 'o-red', 'v-red'];
    const t1 = must(setup((x) => { base(x); x.players[1].cards = theirs.slice(); }), 0, { t: 'take', colors: ['red'] });
    const t2 = must(t1, 1, { t: 'take', colors: ['red'] });
    expect(t2.players[1].patrons).toEqual(['panas']);                       // the opponent won it in between
    const t3 = must(t2, 0, { t: 'take', colors: ['red'] });
    expect(t3.players[0].patrons).toEqual(['jacqueline']);
  });
  it('a discard can end the game', () => {
    const s0 = setup((x) => { x.players[0].cards = ['g-yellow', 'g-red', 'g-green', 'g-blue']; x.players[1].tokens = { ...zeroTokens(), yellow: 3, red: 3, green: 3 }; });
    const s1 = must(s0, 0, { t: 'take', colors: ['red'] });
    expect(s1.lastRound).toBe(true);
    const s2 = must(s1, 1, { t: 'take', colors: ['blue', 'black', 'yellow'] });
    expect(s2.phase).toBe('play');
    expect(s2.pending).toBe(2);
    const s3 = must(s2, 1, { t: 'discard', tokens: ['yellow', 'yellow'] });
    expect(s3.phase).toBe('done');
    expect(s3.finishedAt).toBe(1000);
    expect(viewFor(C, s3, 0).pending).toBe(0);
  });
  it('two passes in a row end the game at once, one pass does not', () => {
    const s = setup(stuckHands);
    expect(legalIntents(C, s)).toEqual([]);
    const s1 = must(s, 0, { t: 'pass' });
    expect(s1.phase).toBe('play');
    expect(s1.turn).toBe(1);
    const s2 = must(s1, 1, { t: 'pass' });
    expect(s2.phase).toBe('done');
    expect(resultOf(C, s2).winner).toBe(1);                                  // 0 : 0, the second mover wins
  });
  it('rematch deals again and the loser moves first, whoever lost', () => {
    for (const loser of [0, 1] as Seat[]) {
      const s = setup((x) => { x.players[1 - loser as Seat].cards = ['g-yellow', 'g-red', 'g-green', 'g-blue', 't-yellow']; x.first = 0; x.turn = 0; x.lastRound = true; x.phase = 'done'; });
      const r = must(must(s, 0, { t: 'again', on: true }), 1, { t: 'again', on: true });
      expect(r.first).toBe(loser);
      expect(r.turn).toBe(loser);
      expect(r.game).toBe(1);
      expect(r.seed).not.toBe(s.seed);
      expect(r.again).toEqual([false, false]);
    }
  });
  it('the vote can be taken back', () => {
    const done = { ...setup(), phase: 'done' as const };
    const one = must(done, 0, { t: 'again', on: true });
    expect(must(one, 0, { t: 'again', on: false }).again).toEqual([false, false]);
  });
});

describe('conservation along 50 bot games with blind draws forced in', () => {
  it('every card sits in exactly one place and every token is accounted for, every turn', () => {
    const ids = CARDS.map((c) => c.id).sort();
    for (let seed = 100; seed < 150; seed++) {
      let s = newGame(C, seed);
      for (let i = 0; i < 1000 && s.phase === 'play'; i++) {
        const seat = s.turn;
        let intent = chooseIntent(C, viewFor(C, s, seat), seed % 2 ? 'strong' : 'greedy');
        // force blind draws: whenever legal for one seat, that seat draws
        if (seat === (seed % 2) && s.pending === 0 && s.players[seat].reserved.length < RULES.reserveLimit && i % 3 === 0) {
          const t = ([1, 2, 3] as const).find((x) => s.decks[x - 1].length > 0);
          if (t) intent = { t: 'draw', tier: t };
        }
        s = must(s, seat, intent);
        const where = [...s.decks.flat(), ...s.rows.flat().filter((x): x is string => x !== null)];
        for (const p of s.players) where.push(...p.cards, ...p.reserved.map((r) => r.card));
        expect(where.slice().sort()).toEqual(ids);
        expect(s.patrons.length + s.players[0].patrons.length + s.players[1].patrons.length).toBe(RULES.patronsOut);
        for (const col of COLORS) expect(s.bank[col] + s.players[0].tokens[col] + s.players[1].tokens[col]).toBe(RULES.bankPerColor);
        expect(s.bank.wax + s.players[0].tokens.wax + s.players[1].tokens.wax).toBe(RULES.wax);
      }
      expect(s.phase).toBe('done');
    }
  });
});
