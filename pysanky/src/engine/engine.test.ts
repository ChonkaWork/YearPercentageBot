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
