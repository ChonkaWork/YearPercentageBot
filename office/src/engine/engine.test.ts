import { describe, expect, it } from 'vitest';
import { card, emp, EMPLOYEES, HIREABLE, MARKET_CARDS } from '../content/cards';
import { RULES } from '../shared/constants';
import { rng } from '../shared/rng';
import type { GameState, Intent, IntentError, Seat } from '../shared/types';
import { applyIntent, applyIntentMut, newGame } from './engine';
import { bothReady, count, err, ok, put, started } from './testkit';

const sum = (o: Record<string, number>): number => Object.values(o).reduce((a, b) => a + b, 0);
const SPAM5 = (): string[] => Array(5).fill('spam');

describe('newGame and setup', () => {
  it('starts in setup with 10 starter cards, full pool and supply', () => {
    const s = newGame(1);
    expect(s.phase).toBe('setup');
    expect(s.round).toBe(0);
    for (const p of s.players) {
      expect(p.deck).toHaveLength(10);
      expect(count(p.deck, 'coffee')).toBe(7);
      expect(count(p.deck, 'spam')).toBe(3);
      expect(p.health).toBe(40);
    }
    for (const e of HIREABLE) expect(s.pool[e.id]).toBe(RULES.copies[e.floor - 1]);
    expect(sum(s.pool)).toBe(HIREABLE.reduce((a, e) => a + RULES.copies[e.floor - 1], 0));
    for (const c of MARKET_CARDS) expect(s.supply[c.id]).toBe(3);
    expect(Object.keys(s.supply)).toHaveLength(MARKET_CARDS.length);
    for (const t of EMPLOYEES.filter((e) => e.token)) expect(s.pool[t.id]).toBeUndefined();
  });
  it('branches must differ', () => {
    const s = newGame(1);
    expect(err(s, 1, { t: 'branch', id: 'scranton' })).toBe('branch_taken');
    expect(err(s, 1, { t: 'branch', id: 'nashua' })).toBeNull();
    expect(s.players[1].branch).toBe('nashua');
    expect(err(s, 0, { t: 'branch', id: 'nope' as never })).toBe('unknown');
  });
  it('changing a branch clears «Почати»; start can be toggled', () => {
    const s = newGame(1);
    ok(s, 0, { t: 'start', on: true });
    expect(s.start).toEqual([true, false]);
    ok(s, 0, { t: 'start', on: false });
    ok(s, 0, { t: 'start', on: true });
    ok(s, 1, { t: 'branch', id: 'utica' });
    expect(s.start).toEqual([false, false]);
    ok(s, 0, { t: 'start', on: true });
    ok(s, 0, { t: 'branch', id: 'nashua' });
    expect(s.start).toEqual([false, false]);
  });
  it('both start: round 1, shuffled decks, 5 cards drawn, markets of 3 + 3', () => {
    const s = started(5);
    expect(s.phase).toBe('recruit');
    expect(s.round).toBe(1);
    for (const p of s.players) {
      expect(p.hand.length + p.played.length).toBe(5);
      expect(p.deck).toHaveLength(5);
      expect(p.staff).toHaveLength(3);
      expect(p.cards).toHaveLength(3);
      expect(p.staff.every((x) => x)).toBe(true);
      expect(p.cards.every((x) => x)).toBe(true);
    }
    const sorted = [...newGame(5).players[0].deck];
    const order = [...s.players[0].deck, ...s.players[0].played];
    expect(order).not.toEqual(sorted);
    expect(s.players[0].deck).not.toEqual(s.players[1].deck);
  });
  it('the same seed gives the same game', () => {
    expect(started(9)).toEqual(started(9));
    expect(started(9)).not.toEqual(started(10));
  });
});

describe('coins and the deck', () => {
  it('the stipend follows the table and coffee adds 1 on the draw', () => {
    const s = started(3);
    for (let r = 1; r <= 8; r++) {
      expect(s.round).toBe(r);
      for (const p of s.players) {
        const coffee = count(p.played, 'coffee');
        expect(p.coins).toBeGreaterThanOrEqual(RULES.stipend[Math.min(r, 7) - 1] + coffee);
      }
      // with only spam drawn the stipend is exact
      s.players[0].deck = SPAM5(); s.players[1].deck = SPAM5();
      if (r > 5) break;
      bothReady(s);
      for (const p of s.players) expect(p.coins).toBe(RULES.stipend[Math.min(s.round, 7) - 1]);
    }
  });
  it('coins do not carry over', () => {
    const s = started(3);
    s.players[0].coins = 50;
    s.players[0].deck = SPAM5();
    bothReady(s);
    expect(s.players[0].coins).toBe(RULES.stipend[1]);
  });
  it('a trick waits in the hand', () => {
    const s = started(4);
    s.players[0].deck = ['coffee', 'coffee', 'coffee', 'coffee', 'training'];
    bothReady(s);
    expect(s.players[0].hand).toEqual(['training']);
    expect(s.players[0].played).toHaveLength(4);
  });
  it('an empty deck reshuffles the discard', () => {
    const s = started(4);
    s.players[0].deck = ['spam'];
    bothReady(s);
    expect(s.players[0].hand.length + s.players[0].played.length).toBe(5);
    expect(s.players[0].deck).toHaveLength(1);
    expect(s.players[0].discard).toHaveLength(0);
  });
});

describe('hiring', () => {
  it('costs 3 and lands at the right end', () => {
    const s = started(1);
    const p = s.players[0];
    p.coins = 10;
    p.staff = ['toby', 'meredith', 'roy'];
    put(s, 0, 'stanley');
    ok(s, 0, { t: 'buy', slot: 1 });
    expect(p.coins).toBe(7);
    expect(p.board.map((u) => u.id)).toEqual(['stanley', 'meredith']);
    expect(p.staff[1]).toBeNull();
    expect(err(s, 0, { t: 'buy', slot: 1 })).toBe('bad_slot');
  });
  it('needs the coins', () => {
    const s = started(1);
    s.players[0].coins = 2;
    expect(err(s, 0, { t: 'buy', slot: 0 })).toBe('no_coins');
  });
  it('stops at 7 unless it completes a triple', () => {
    const s = started(1);
    const p = s.players[0];
    p.coins = 30;
    p.staff = ['toby', 'meredith', 'roy'];
    for (const id of ['toby', 'toby', 'roy', 'oscar', 'stanley', 'creed', 'jim']) put(s, 0, id);
    expect(p.board).toHaveLength(7);
    expect(err(s, 0, { t: 'buy', slot: 1 })).toBe('board_full');
    ok(s, 0, { t: 'buy', slot: 0 });
    expect(p.board).toHaveLength(6);
    expect(p.board[0]).toMatchObject({ id: 'toby', gold: true });
  });
  const hireOf = (id: string, prep: (s: GameState) => void = () => {}) => {
    const s = started(2);
    const p = s.players[0];
    p.coins = 10;
    p.staff = [id, null, null];
    p.deck = ['spam', 'spam', 'spam', 'spam', 'spam', 'spam'];
    prep(s);
    ok(s, 0, { t: 'buy', slot: 0 });
    return { s, p };
  };
  it('Пем на рецепції: +1 coin', () => {
    const { p } = hireOf('pam_rec');
    expect(p.coins).toBe(8);
  });
  it('Філіс: +1/+1 to the other salespeople', () => {
    const { p } = hireOf('phyllis', (s) => { put(s, 0, 'stanley'); put(s, 0, 'toby'); });
    expect(p.board.map((u) => [u.atk, u.hp])).toEqual([[3, 4], [2, 5], [2, 2]]);
  });
  it('Джен: +1/+2 to the one on the left', () => {
    const { p } = hireOf('jan', (s) => { put(s, 0, 'toby'); });
    expect(p.board.map((u) => [u.atk, u.hp])).toEqual([[3, 7], [2, 3]]);
  });
  it('Даріл: +2/+2 to the other warehouse people', () => {
    const { p } = hireOf('darryl', (s) => { put(s, 0, 'roy'); put(s, 0, 'toby'); });
    expect(p.board.map((u) => [u.atk, u.hp])).toEqual([[5, 4], [2, 5], [3, 7]]);
  });
  it('Раян з головного: draws 2', () => {
    const { p } = hireOf('ryan_corp');
    expect(p.deck).toHaveLength(4);
    expect(p.hand.length + p.played.length).toBe(5 + 2);
  });
  it('Пем-художниця: +1/+1 to everyone else', () => {
    const { p } = hireOf('pam_art', (s) => { put(s, 0, 'toby'); put(s, 0, 'roy'); });
    expect(p.board.map((u) => [u.atk, u.hp])).toEqual([[3, 6], [4, 3], [2, 4]]);
  });
  it('Девід: +1 coin at the start of every round', () => {
    const s = started(2);
    put(s, 0, 'david');
    s.players[0].deck = SPAM5(); s.players[1].deck = SPAM5();
    bothReady(s);
    expect(s.players[0].coins).toBe(RULES.stipend[1] + 1);
    expect(s.players[1].coins).toBe(RULES.stipend[1]);
  });
});

describe('deck cards', () => {
  it('a bought card goes on top of the deck and is drawn next round', () => {
    const s = started(1);
    const p = s.players[0];
    p.coins = 5;
    p.cards = ['pretzel', 'petty', 'wuphf'];
    ok(s, 0, { t: 'buyCard', slot: 0 });
    expect(p.coins).toBe(1);
    expect(p.deck[p.deck.length - 1]).toBe('pretzel');
    expect(p.cards[0]).toBeNull();
    expect(err(s, 0, { t: 'buyCard', slot: 0 })).toBe('bad_slot');
    expect(err(s, 0, { t: 'buyCard', slot: 1 })).toBeNull();           // petty costs 1
    expect(err(s, 0, { t: 'buyCard', slot: 2 })).toBe('no_coins');     // 0 left
    bothReady(s);
    expect(p.played).toContain('pretzel');
  });
  it('Келлі grows for every card bought', () => {
    const s = started(1);
    const k = put(s, 0, 'kelly');
    s.players[0].coins = 6;
    s.players[0].cards = ['petty', 'wuphf', 'bonus'];
    ok(s, 0, { t: 'buyCard', slot: 0 });
    ok(s, 0, { t: 'buyCard', slot: 1 });
    expect([k.atk, k.hp]).toEqual([4, 5]);
  });
  it('«Свої» on the draw looks at the board of the round start', () => {
    const run = (withSales: boolean): number => {
      const s = started(1);
      if (withSales) put(s, 0, 'stanley');
      s.players[0].deck = ['spam', 'spam', 'spam', 'spam', 'client'];
      s.players[1].deck = SPAM5();
      bothReady(s);
      return s.players[0].coins;
    };
    expect(run(true) - run(false)).toBe(1);
    expect(run(false)).toBe(RULES.stipend[1] + 3);
  });
  it('«Свої» on a trick is read at play time', () => {
    const s = started(1);
    const p = s.players[0];
    const t = put(s, 0, 'toby');
    p.deck = ['spam', 'spam', 'spam', 'spam', 'training'];
    s.players[1].deck = SPAM5();
    bothReady(s);
    expect(p.hand).toEqual(['training']);
    p.coins = 10;
    p.staff = ['stanley', null, null];
    ok(s, 0, { t: 'buy', slot: 0 });                                  // a salesperson arrives after the draw
    ok(s, 0, { t: 'play', hand: 0, target: t.uid });
    expect([t.atk, t.hp]).toEqual([6, 7]);                            // +4/+0 and the «Свої» +0/+2
    expect(p.hand).toEqual([]);
    expect(p.played).toContain('training');
  });
  it('a trick needs a card and a target', () => {
    const s = started(1);
    const t = put(s, 0, 'toby');
    s.players[0].hand = ['training'];
    expect(err(s, 0, { t: 'play', hand: 3, target: t.uid })).toBe('bad_card');
    expect(err(s, 0, { t: 'play', hand: 0, target: 99999 })).toBe('bad_target');
    expect(s.players[0].hand).toEqual(['training']);
  });
  it('Довідка від лікаря: a shield for the next battle only', () => {
    const s = started(1);
    const t = put(s, 0, 'toby');
    s.players[0].hand = ['sicknote'];
    ok(s, 0, { t: 'play', hand: 0, target: t.uid });
    expect(t.temp).toEqual(['shield']);
    expect(t.kw).toEqual(['taunt']);
    bothReady(s);
    expect(s.players[0].board[0].temp).toEqual([]);
    expect(s.battle!.start[0][0].kw).toEqual(['taunt', 'shield']);
  });
  it('event cards queue for the battle and are listed in the record', () => {
    const s = started(1);
    put(s, 0, 'toby');
    s.players[0].deck = ['spam', 'spam', 'spam', 'spam', 'party'];
    s.players[1].deck = SPAM5();
    bothReady(s);                                                       // round 2: party drawn
    expect(s.players[0].events).toEqual([{ card: 'party', ally: false }]);
    bothReady(s);
    expect(s.battle!.events[0]).toEqual(['party']);
    expect(s.players[0].events).toEqual([]);
  });
});

describe('selling, moving, refreshing', () => {
  it('sell gives 1 coin and returns the copy to the pool (3 for a golden one)', () => {
    const s = started(1);
    const u = put(s, 0, 'toby');
    const g = put(s, 0, 'roy', { gold: true });
    const before = [s.pool.toby, s.pool.roy];
    const c = s.players[0].coins;
    ok(s, 0, { t: 'sell', uid: u.uid });
    ok(s, 0, { t: 'sell', uid: g.uid });
    expect(s.players[0].coins).toBe(c + 2);
    expect([s.pool.toby, s.pool.roy]).toEqual([before[0] + 1, before[1] + 3]);
    expect(err(s, 0, { t: 'sell', uid: u.uid })).toBe('no_unit');
  });
  it('Чарльз grows when something is sold', () => {
    const s = started(1);
    const c = put(s, 0, 'charles');
    const t = put(s, 0, 'toby');
    ok(s, 0, { t: 'sell', uid: t.uid });
    expect([c.atk, c.hp]).toEqual([5, 5]);
  });
  it('move puts the employee at the index', () => {
    const s = started(1);
    const [a, b, c] = ['toby', 'roy', 'oscar'].map((id) => put(s, 0, id));
    ok(s, 0, { t: 'move', uid: a.uid, to: 2 });
    expect(s.players[0].board.map((u) => u.uid)).toEqual([b.uid, c.uid, a.uid]);
    ok(s, 0, { t: 'move', uid: a.uid, to: 0 });
    expect(s.players[0].board.map((u) => u.uid)).toEqual([a.uid, b.uid, c.uid]);
    expect(err(s, 0, { t: 'move', uid: a.uid, to: 3 })).toBe('bad_slot');
    expect(err(s, 0, { t: 'move', uid: a.uid, to: -1 })).toBe('bad_slot');
    expect(err(s, 0, { t: 'move', uid: 9999, to: 0 })).toBe('no_unit');
  });
  it('refresh costs 1, rerolls the market and a free one costs nothing', () => {
    const s = started(1);
    const p = s.players[0];
    p.coins = 2;
    ok(s, 0, { t: 'refresh' });
    expect(p.coins).toBe(1);
    expect(p.staff).toHaveLength(3);
    p.freeRefresh = 1;
    ok(s, 0, { t: 'refresh' });
    expect(p.coins).toBe(1);
    expect(p.freeRefresh).toBe(0);
    ok(s, 0, { t: 'refresh' });
    expect(err(s, 0, { t: 'refresh' })).toBe('no_coins');
  });
  it('«Каса» gives a free refresh', () => {
    const s = started(1);
    const p = s.players[0];
    p.deck = ['spam', 'spam', 'spam', 'spam', 'petty'];
    s.players[1].deck = SPAM5();
    bothReady(s);
    expect(p.freeRefresh).toBe(1);
    const c = p.coins;
    ok(s, 0, { t: 'refresh' });
    expect(p.coins).toBe(c);
  });
  it('freeze keeps the market, refills the empty slots, and ends with the round', () => {
    const s = started(1);
    const p = s.players[0];
    p.coins = 9;
    ok(s, 0, { t: 'freeze', on: true });
    const kept = [p.staff[1], p.staff[2]];
    const cards = [...p.cards];
    ok(s, 0, { t: 'buy', slot: 0 });
    bothReady(s);
    expect([p.staff[1], p.staff[2]]).toEqual(kept);
    expect(p.staff[0]).not.toBeNull();
    expect(p.cards).toEqual(cards);
    expect(p.frozen).toBe(false);
    bothReady(s);
    expect(p.staff[1] === kept[0] && p.staff[2] === kept[1] && p.cards.join() === cards.join()).toBe(false);
  });
  it('refresh drops a freeze', () => {
    const s = started(1);
    s.players[0].coins = 3;
    ok(s, 0, { t: 'freeze', on: true });
    ok(s, 0, { t: 'refresh' });
    expect(s.players[0].frozen).toBe(false);
  });
});

describe('floors', () => {
  it('go up by the price table, the price drops each round, floor 5 is the top', () => {
    const s = started(1);
    const p = s.players[0];
    expect(p.upCost).toBe(4);
    p.coins = 4;
    ok(s, 0, { t: 'up' });
    expect([p.floor, p.upCost, p.coins]).toEqual([2, 6, 0]);
    expect(err(s, 0, { t: 'up' })).toBe('no_coins');
    bothReady(s);
    expect(p.upCost).toBe(5);
    expect(p.staff).toHaveLength(4);
    p.coins = 99;
    ok(s, 0, { t: 'up' }); ok(s, 0, { t: 'up' }); ok(s, 0, { t: 'up' });
    expect(p.floor).toBe(5);
    expect(err(s, 0, { t: 'up' })).toBe('max_floor');
    bothReady(s);
    expect(p.staff).toHaveLength(5);
  });
  it('the market holds only employees of the floor or below', () => {
    const s = started(1);
    for (const id of s.players[0].staff) expect(emp(id!).floor).toBe(1);
    s.players[0].coins = 5;
    ok(s, 0, { t: 'up' });
    ok(s, 0, { t: 'refresh' });
    expect(s.players[0].staff.every((id) => emp(id!).floor <= 2)).toBe(true);
  });
});

describe('«Накладна»', () => {
  it('discounts the next hire only and expires with the round', () => {
    const s = started(1);
    const p = s.players[0];
    p.coins = 9;
    p.staff = ['toby', 'roy', 'oscar'];
    p.hand = ['invoice'];
    p.deck = ['invoice', 'spam', 'spam', 'spam', 'spam'];
    // the card is a coin card: it resolves from the deck; run it as an intent-free draw next round instead
    s.players[1].deck = SPAM5();
    p.deck = ['spam', 'spam', 'spam', 'spam', 'invoice'];
    bothReady(s);
    expect(p.discount).toBe(2);
    p.coins = 10;
    const c = p.coins;
    p.staff = ['toby', 'roy', 'oscar'];
    ok(s, 0, { t: 'buy', slot: 0 });
    expect(p.coins).toBe(c - 1);
    expect(p.discount).toBe(0);
    ok(s, 0, { t: 'buy', slot: 1 });
    expect(p.coins).toBe(c - 4);
  });
  it('shows in the view and ends with the round', () => {
    const s = started(1);
    s.players[0].discount = 2;
    s.players[0].deck = SPAM5(); s.players[1].deck = SPAM5();
    bothReady(s);
    expect(s.players[0].discount).toBe(0);
  });
});

describe('the shredder', () => {
  it('works once a round, costs 1 and removes the card for good', () => {
    const s = started(1);
    const p = s.players[0];
    p.played = ['spam', 'coffee'];
    p.hand = ['spam'];
    p.coins = 5;
    const total0 = p.deck.length + p.discard.length + p.hand.length + p.played.length;
    ok(s, 0, { t: 'shred', from: 'played', index: 0 });
    expect(p.played).toEqual(['coffee']);
    expect(p.coins).toBe(4);
    expect(err(s, 0, { t: 'shred', from: 'hand', index: 0 })).toBe('already_shredded');
    bothReady(s);
    expect(p.shredded).toBe(false);
    const total = p.deck.length + p.discard.length + p.hand.length + p.played.length;
    expect(total).toBe(total0 - 1);
  });
  it('can shred from the hand; errors', () => {
    const s = started(1);
    const p = s.players[0];
    p.hand = ['training'];
    p.coins = 0;
    expect(err(s, 0, { t: 'shred', from: 'hand', index: 0 })).toBe('no_coins');
    p.coins = 1;
    expect(err(s, 0, { t: 'shred', from: 'hand', index: 4 })).toBe('bad_card');
    expect(err(s, 0, { t: 'shred', from: 'nowhere' as never, index: 0 })).toBe('bad_card');
    ok(s, 0, { t: 'shred', from: 'hand', index: 0 });
    expect(p.hand).toEqual([]);
  });
});

describe('triples and «Премія місяця»', () => {
  const triple = () => {
    const s = started(1);
    const p = s.players[0];
    put(s, 0, 'toby'); put(s, 0, 'roy'); put(s, 0, 'toby', { atk: 4, hp: 7 });
    p.coins = 9;
    p.staff = ['toby', null, null];
    return { s, p };
  };
  it('merges at the first copy position with double base stats plus every buff', () => {
    const { s, p } = triple();
    ok(s, 0, { t: 'buy', slot: 0 });
    expect(p.board.map((u) => u.id)).toEqual(['toby', 'roy']);
    const g = p.board[0];
    expect(g.gold).toBe(true);
    expect([g.atk, g.hp]).toEqual([4 + 2, 10 + 2]);                    // (2+2)=4 base doubled -> 4, buffs +2/+2
    expect(g.kw).toEqual(['taunt']);
    expect(p.golds).toBe(1);
  });
  it('offers three employees of the next floor, blocks everything until a pick', () => {
    const { s, p } = triple();
    ok(s, 0, { t: 'buy', slot: 0 });
    expect(p.bonus).toHaveLength(3);
    expect(p.bonus!.every((id) => emp(id).floor === 2)).toBe(true);
    const ids: Intent[] = [
      { t: 'buy', slot: 0 }, { t: 'buyCard', slot: 0 }, { t: 'sell', uid: p.board[0].uid }, { t: 'move', uid: p.board[0].uid, to: 1 },
      { t: 'refresh' }, { t: 'freeze', on: true }, { t: 'up' }, { t: 'play', hand: 0, target: 1 }, { t: 'shred', from: 'hand', index: 0 },
      { t: 'ready', on: true },
    ];
    for (const it of ids) expect(err(s, 0, it)).toBe('pick_first');
    expect(err(s, 1, { t: 'pick', option: 0 })).toBe('no_bonus');
    expect(err(s, 0, { t: 'pick', option: 3 })).toBe('bad_slot');
  });
  it('pick hires one and returns the others to the pool', () => {
    const { s, p } = triple();
    ok(s, 0, { t: 'buy', slot: 0 });
    const [a, b, c] = p.bonus!;
    const before = [s.pool[a], s.pool[b], s.pool[c]];
    ok(s, 0, { t: 'pick', option: 0 });
    expect(p.board[p.board.length - 1].id).toBe(a);
    expect(p.bonus).toBeNull();
    expect([s.pool[a], s.pool[b], s.pool[c]]).toEqual([before[0], before[1] + 1, before[2] + 1]);
    expect(err(s, 0, { t: 'pick', option: 0 })).toBe('no_bonus');
  });
  it('a reward that completes another triple chains', () => {
    const { s, p } = triple();
    put(s, 0, 'jim'); put(s, 0, 'jim');
    ok(s, 0, { t: 'buy', slot: 0 });
    p.bonus = ['jim', 'kevin', 'erin'];
    s.pool.jim--; s.pool.kevin--; s.pool.erin--;
    ok(s, 0, { t: 'pick', option: 0 });
    expect(p.board.filter((u) => u.gold)).toHaveLength(2);
    expect(p.golds).toBe(2);
    expect(p.bonus).toHaveLength(3);                                   // the second triple offers its own reward
  });
  it('the reward comes from the floor above, capped at 5', () => {
    const { s, p } = triple();
    p.floor = 5;
    ok(s, 0, { t: 'buy', slot: 0 });
    expect(p.bonus!.every((id) => emp(id).floor === 5)).toBe(true);
  });
});

describe('ready and the round', () => {
  it('ready can be taken back; a ready seat cannot change anything', () => {
    const s = started(1);
    ok(s, 0, { t: 'ready', on: true });
    expect(err(s, 0, { t: 'refresh' })).toBe('is_ready');
    expect(err(s, 0, { t: 'freeze', on: true })).toBe('is_ready');
    ok(s, 0, { t: 'ready', on: false });
    s.players[0].coins = 3;
    expect(err(s, 0, { t: 'refresh' })).toBeNull();
  });
  it('both ready: turn-end abilities, discard, battle, damage, next round', () => {
    const s = started(1);
    const e = put(s, 0, 'erin');
    const t = put(s, 0, 'toby');
    put(s, 1, 'karen');
    ok(s, 0, { t: 'ready', on: true });
    expect(s.round).toBe(1);
    ok(s, 1, { t: 'ready', on: true });
    expect(s.round).toBe(2);
    expect([t.atk, t.hp]).toEqual([3, 6]);
    expect(e.hp).toBe(3);
    expect(s.battle!.round).toBe(1);
    expect(s.history).toHaveLength(1);
    expect(s.history[0].winner).toBe(1);
    expect(s.players[0].health).toBe(40 - s.battle!.damage);
    for (const p of s.players) { expect(p.ready).toBe(false); expect(p.seen).toBe(false); expect(p.played.length + p.hand.length).toBe(5); }
  });
  it('seen is accepted in any phase', () => {
    const s = started(1);
    bothReady(s);
    expect(s.players[0].seen).toBe(false);
    ok(s, 0, { t: 'seen' });
    expect(s.players[0].seen).toBe(true);
    expect(err(newGame(1), 0, { t: 'seen' })).toBeNull();
  });
  it('the battle seed is the same for the same game', () => {
    const a = started(8), b = started(8);
    put(a, 0, 'toby'); put(b, 0, 'toby');
    bothReady(a); bothReady(b);
    expect(a.battle).toEqual(b.battle);
  });
});

describe('the end', () => {
  it('budget at or below 0 ends the game at once', () => {
    const s = started(1);
    put(s, 0, 'karen');
    s.players[1].health = 1;
    bothReady(s);
    expect(s.phase).toBe('done');
    expect(s.winner).toBe(0);
    expect(s.players[1].health).toBeLessThanOrEqual(0);
    expect(s.round).toBe(1);
  });
  it('round 14 is decided on budget', () => {
    const s = started(1);
    s.round = 14;
    s.players[0].health = 30;
    s.players[1].health = 20;
    bothReady(s);
    expect(s.phase).toBe('done');
    expect(s.winner).toBe(0);
  });
  it('round 14 tie: the winner of the last decided battle, else a draw', () => {
    const s = started(1);
    s.round = 14;
    s.history = [{ round: 3, winner: 1, damage: 2 }, { round: 4, winner: null, damage: 0 }];
    bothReady(s);
    expect(s.winner).toBe(1);
    const t = started(1);
    t.round = 14;
    bothReady(t);
    expect(t.winner).toBe('draw');
  });
  it('again: both press, a fresh game starts with the same branches', () => {
    const s = newGame(1, ['utica', 'nashua']);
    ok(s, 0, { t: 'start', on: true });
    ok(s, 1, { t: 'start', on: true });
    put(s, 0, 'karen');
    s.players[1].health = 1;
    bothReady(s);
    expect(s.phase).toBe('done');
    expect(err(s, 0, { t: 'buy', slot: 0 })).toBe('bad_phase');
    ok(s, 0, { t: 'again', on: true });
    expect(s.phase).toBe('done');
    ok(s, 0, { t: 'again', on: false });
    ok(s, 0, { t: 'again', on: true });
    ok(s, 1, { t: 'again', on: true });
    expect(s.phase).toBe('recruit');
    expect(s.round).toBe(1);
    expect(s.players.map((p) => p.branch)).toEqual(['utica', 'nashua']);
    expect(s.players.every((p) => p.health === 40 && p.board.length === 0)).toBe(true);
    expect(s.battle).toBeNull();
    expect(s.winner).toBeNull();
    expect(s.history).toEqual([]);
  });
});

describe('every error of the table', () => {
  const E = (e: IntentError, got: IntentError | null): void => expect(got).toBe(e);
  it('bad_phase', () => {
    const s = newGame(1);
    for (const it of [{ t: 'buy', slot: 0 }, { t: 'refresh' }, { t: 'ready', on: true }, { t: 'up' }, { t: 'again', on: true }] as Intent[]) E('bad_phase', err(s, 0, it));
    const r = started(1);
    for (const it of [{ t: 'branch', id: 'utica' }, { t: 'start', on: true }, { t: 'again', on: true }] as Intent[]) E('bad_phase', err(r, 0, it));
  });
  it('the rest', () => {
    const s = started(1);
    const p = s.players[0];
    E('bad_slot', err(s, 0, { t: 'buy', slot: 7 }));
    E('bad_slot', err(s, 0, { t: 'buyCard', slot: -1 }));
    p.coins = 0;
    E('no_coins', err(s, 0, { t: 'buy', slot: 0 }));
    E('no_coins', err(s, 0, { t: 'up' }));
    E('no_coins', err(s, 0, { t: 'refresh' }));
    E('no_unit', err(s, 0, { t: 'sell', uid: 1234 }));
    E('bad_card', err(s, 0, { t: 'play', hand: 9, target: 1 }));
    E('no_bonus', err(s, 0, { t: 'pick', option: 0 }));
    p.floor = 5;
    E('max_floor', err(s, 0, { t: 'up' }));
    E('unknown', err(s, 0, { t: 'dance' } as never));
  });
  it('pick_first and is_ready leave the state alone', () => {
    const s = started(1);
    s.players[0].bonus = ['jim', 'kevin', 'erin'];
    const before = JSON.stringify(s);
    E('pick_first', err(s, 0, { t: 'refresh' }));
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe('purity and invariants', () => {
  it('applyIntent never mutates its input and returns a new state', () => {
    const s = started(1);
    s.players[0].coins = 9;
    const before = JSON.stringify(s);
    for (const it of [{ t: 'buy', slot: 0 }, { t: 'refresh' }, { t: 'ready', on: true }, { t: 'freeze', on: true }, { t: 'buy', slot: 99 }] as Intent[]) {
      const out = applyIntent(s, 0, it);
      expect(JSON.stringify(s)).toBe(before);
      if (out.ok) expect(out.state).not.toBe(s);
    }
    const a = applyIntent(s, 0, { t: 'refresh' });
    const b = applyIntent(s, 0, { t: 'refresh' });
    expect(a).toEqual(b);
  });
  /** pool + markets + boards (golden = 3) + pending rewards = copies, for every employee. */
  function invariant(s: GameState): void {
    for (const e of HIREABLE) {
      let n = s.pool[e.id];
      for (const p of s.players) {
        n += p.staff.filter((x) => x === e.id).length;
        n += p.board.filter((u) => u.id === e.id).reduce((a, u) => a + (u.gold ? 3 : 1), 0);
        n += (p.bonus ?? []).filter((x) => x === e.id).length;
      }
      if (n !== RULES.copies[e.floor - 1]) throw new Error(`${e.id}: ${n} != ${RULES.copies[e.floor - 1]}`);
    }
  }
  it('the pool invariant holds after 500 random legal intents (and several seeds)', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const rnd = rng(seed * 77);
      const s = started(seed);
      for (let i = 0; i < 500; i++) {
        const seat = (rnd() < 0.5 ? 0 : 1) as Seat;
        const p = s.players[seat];
        const r = rnd();
        let it: Intent;
        if (s.phase === 'done') it = { t: 'again', on: true };
        else if (p.bonus) it = { t: 'pick', option: Math.floor(rnd() * 3) };
        else if (r < 0.28) it = { t: 'buy', slot: Math.floor(rnd() * 5) };
        else if (r < 0.38) it = { t: 'buyCard', slot: Math.floor(rnd() * 3) };
        else if (r < 0.46 && p.board.length) it = { t: 'sell', uid: p.board[Math.floor(rnd() * p.board.length)].uid };
        else if (r < 0.52 && p.board.length) it = { t: 'move', uid: p.board[0].uid, to: Math.floor(rnd() * p.board.length) };
        else if (r < 0.62) it = { t: 'refresh' };
        else if (r < 0.66) it = { t: 'freeze', on: rnd() < 0.5 };
        else if (r < 0.72) it = { t: 'up' };
        else if (r < 0.80 && p.board.length) it = { t: 'play', hand: 0, target: p.board[Math.floor(rnd() * p.board.length)].uid };
        else if (r < 0.84) it = { t: 'shred', from: 'played', index: 0 };
        else it = { t: 'ready', on: rnd() < 0.85 };
        p.coins += rnd() < 0.3 ? 2 : 0;                                  // keep the economy moving
        applyIntentMut(s, seat, it);
        invariant(s);
      }
    }
  });
  it('card ids in markets and decks always exist', () => {
    const s = started(21);
    for (const p of s.players) {
      for (const id of [...p.deck, ...p.hand, ...p.played, ...p.cards.filter((x): x is string => !!x)]) expect(() => card(id)).not.toThrow();
    }
  });
});
