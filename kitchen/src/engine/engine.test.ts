// Reference tests of the rules (docs/PLAN.md 2 and 5). WS1 extends this file; do not delete cases.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../content/cards.ts';
import type { Content, GameState, Intent, Seat } from '../shared/types.ts';
import { applyIntent, buildProblem, markPrice, newGame, payout, resultOf, throwDice } from './engine.ts';
import { chanceOf, expectedDelta } from './odds.ts';
import { viewFor } from './view.ts';

const C = CONTENT;
const cost = (id: string): number => C.cards.find((d) => d.id === id)!.cost;
const markCost = (id: string): number => C.landmarks.find((d) => d.id === id)!.cost;

function must(s: GameState, seat: Seat, intent: Intent, c: Content = C): GameState {
  const out = applyIntent(c, s, seat, intent, 1000);
  if (!out.ok) throw new Error(`${intent.t}: ${out.error}`);
  return out.state;
}
/** A game where seat 0 moves first and both purses are as given. */
function game(coins: [number, number] = [50, 50], seed = 7): GameState {
  return { ...newGame(C, seed, { first: 0 }), coins };
}
/** The first seed (from `from`) whose next throw for this state has these dice. */
function seedFor(s: GameState, dice: number[]): number {
  for (let seed = 1; seed < 100000; seed++) {
    const d = throwDice(seed, s.throws + 1, dice.length as 1 | 2);
    if (d.every((v, i) => v === dice[i])) return seed;
  }
  throw new Error('no seed');
}

describe('setup', () => {
  it('deals the starting cards, coins and supply', () => {
    const s = newGame(C, 5, { first: 1 });
    expect(s.turn).toBe(1);
    expect(s.step).toBe('roll');
    expect(s.coins[1]).toBe(C.rules.startCoins[0]);
    expect(s.coins[0]).toBe(C.rules.startCoins[1]);
    for (const seat of [0, 1] as Seat[]) for (const id of C.rules.startCards) expect(s.cards[seat][id]).toBe(1);
    for (const d of C.cards) expect(s.supply[d.id]).toBe(d.copies);
  });
  it('picks the first seat from the seed when none is given', () => {
    const firsts = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => newGame(C, seed).first));
    expect(firsts.size).toBe(2);
  });
});

describe('throwing', () => {
  it('is reproducible from the seed and the throw number', () => {
    expect(throwDice(42, 3, 2)).toEqual(throwDice(42, 3, 2));
    const all = new Set<number>();
    for (let n = 1; n <= 200; n++) for (const v of throwDice(9, n, 2)) all.add(v);
    expect([...all].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it('needs the second stove for two dice', () => {
    const s = game();
    expect(applyIntent(C, s, 0, { t: 'roll', dice: 2 }, 0)).toEqual({ ok: false, error: 'no_second_die' });
    const t = { ...s, marks: [['stove'], []] as GameState['marks'] };
    expect(must(t, 0, { t: 'roll', dice: 2 }).dice).toHaveLength(2);
  });
  it('refuses the wrong seat and the wrong step', () => {
    const s = game();
    expect(applyIntent(C, s, 1, { t: 'roll', dice: 1 }, 0)).toEqual({ ok: false, error: 'not_your_turn' });
    expect(applyIntent(C, s, 0, { t: 'pass' }, 0)).toEqual({ ok: false, error: 'bad_step' });
    expect(applyIntent(C, s, 0, { t: 'keep' }, 0)).toEqual({ ok: false, error: 'bad_step' });
    const r = must(s, 0, { t: 'roll', dice: 1 });
    expect(r.step).toBe('buy');
    expect(applyIntent(C, r, 0, { t: 'roll', dice: 1 }, 0)).toEqual({ ok: false, error: 'bad_step' });
  });
  it('never mutates its input', () => {
    const s = game();
    const copy = JSON.stringify(s);
    must(must(s, 0, { t: 'roll', dice: 1 }), 0, { t: 'pass' });
    expect(JSON.stringify(s)).toBe(copy);
  });
});

describe('payout', () => {
  const table = (cards: [Record<string, number>, Record<string, number>], coins: [number, number] = [10, 10], marks: GameState['marks'] = [[], []]) =>
    ({ coins, cards, marks });
  const sumOf = (id: string): number => C.cards.find((d) => d.id === id)!.nums[0];
  const bank = (id: string): number => { const e = C.cards.find((d) => d.id === id)!.effect; return e.k === 'bank' ? e.n : 0; };

  it('suppliers pay both seats, stations only the thrower', () => {
    const t = table([{ herbs: 2, bakery: 1 }, { herbs: 1, bakery: 3 }]);
    const a = payout(C, t, 0, sumOf('herbs'));
    expect(a.coins).toEqual([10 + 2 * bank('herbs'), 10 + bank('herbs')]);
    const b = payout(C, t, 0, sumOf('bakery'));
    expect(b.coins).toEqual([10 + bank('bakery'), 10]);
  });
  it('lures take from the thrower first, and only what the thrower has', () => {
    const truck = C.cards.find((d) => d.id === 'truck')!;
    const n = truck.effect.k === 'take' ? truck.effect.n : 0;
    const rich = payout(C, table([{}, { truck: 2 }]), 0, truck.nums[0]);
    expect(rich.events[0]).toMatchObject({ k: 'take', to: 1, from: 0, card: 'truck', count: 2, amount: 2 * n, short: 0 });
    const poor = payout(C, table([{}, { truck: 2 }], [1, 0]), 0, truck.nums[0]);
    expect(poor.events[0]).toMatchObject({ amount: 1, short: 2 * n - 1 });
    // the thrower's own lure does nothing on the thrower's throw
    expect(payout(C, table([{ truck: 1 }, {}]), 0, truck.nums[0]).events.filter((e) => e.k === 'take')).toHaveLength(0);
  });
  it('gives a tip when the cards paid the thrower nothing, and only then', () => {
    const none = payout(C, table([{}, { herbs: 1 }]), 0, sumOf('herbs'));
    expect(none.events.map((e) => e.k)).toEqual(['bank', 'tip']);
    expect(none.coins[0]).toBe(10 + C.rules.tip);
    const some = payout(C, table([{ herbs: 1 }, {}]), 0, sumOf('herbs'));
    expect(some.events.some((e) => e.k === 'tip')).toBe(false);
  });
  it('the terrace pays on every own throw, next to the tip', () => {
    const t = table([{}, {}], [0, 0], [['terrace'], ['terrace']]);
    const r = payout(C, t, 0, 12);
    expect(r.coins).toEqual([C.rules.tip + C.rules.terraceBonus, 0]);
  });
  it('per-card effects count the owner\'s cards', () => {
    const v = C.cards.find((d) => d.id === 'varenyky')!;
    const per = v.effect.k === 'bankPer' ? v.effect.n : 0;
    const r = payout(C, table([{ varenyky: 2, herbs: 2, cheese: 1 }, {}]), 0, v.nums[0]);
    expect(r.coins[0]).toBe(10 + 2 * per * 3);
  });
  it('odds helpers agree with the dice', () => {
    expect(chanceOf([7], 2)).toBeCloseTo(6 / 36);
    expect(chanceOf([5, 6], 1)).toBeCloseTo(2 / 6);
    const e = expectedDelta(C, table([{}, {}]), 0, 1);
    expect(e[0]).toBeCloseTo(C.rules.tip);
    expect(e[1]).toBe(0);
  });
});

describe('buying and building', () => {
  it('buys one card, pays, and passes the turn', () => {
    const s = must(game([20, 20]), 0, { t: 'roll', dice: 1 });
    const before = s.coins[0];
    const n = must(s, 0, { t: 'buy', card: 'coffee' });
    expect(n.coins[0]).toBe(before - cost('coffee'));
    expect(n.cards[0].coffee).toBe(1);
    expect(n.supply.coffee).toBe(C.cards.find((d) => d.id === 'coffee')!.copies - 1);
    expect(n.turn).toBe(1);
    expect(n.step).toBe('roll');
    expect(n.turnNo).toBe(2);
  });
  it('refuses: no coins, sold out, a second special, an unknown card', () => {
    const s = must(game([0, 0]), 0, { t: 'roll', dice: 1 });
    const broke = { ...s, coins: [0, 0] as [number, number] };
    expect(applyIntent(C, broke, 0, { t: 'buy', card: 'coffee' }, 0)).toEqual({ ok: false, error: 'no_coins' });
    const rich = { ...s, coins: [50, 50] as [number, number] };
    expect(applyIntent(C, { ...rich, supply: { ...rich.supply, coffee: 0 } }, 0, { t: 'buy', card: 'coffee' }, 0)).toEqual({ ok: false, error: 'sold_out' });
    expect(applyIntent(C, { ...rich, cards: [{ blogger: 1 }, {}] }, 0, { t: 'buy', card: 'blogger' }, 0)).toEqual({ ok: false, error: 'one_only' });
    expect(applyIntent(C, rich, 0, { t: 'buy', card: 'nope' }, 0)).toEqual({ ok: false, error: 'no_card' });
  });
  it('an upgrade the opponent already has costs the follower price', () => {
    const def = C.landmarks.find((d) => d.id === 'terrace')!;
    const s = { ...must(game([def.follow, 50]), 0, { t: 'roll', dice: 1 }), coins: [def.follow, 50] as [number, number] };
    expect(markPrice(C, s, 0, 'terrace')).toBe(def.cost);
    expect(applyIntent(C, s, 0, { t: 'build', mark: 'terrace' }, 0)).toEqual({ ok: false, error: 'no_coins' });
    const t = { ...s, marks: [[], ['terrace']] as GameState['marks'] };
    expect(markPrice(C, t, 0, 'terrace')).toBe(def.follow);
    const n = must(t, 0, { t: 'build', mark: 'terrace' });
    expect(n.coins[0]).toBe(0);
    expect(n.last).toMatchObject({ act: 'build', mark: 'terrace', cost: def.follow });
    expect(markPrice(C, t, 1, 'stove')).toBe(markCost('stove'));
  });
  it('the star needs the other four', () => {
    const s = game([99, 99]);
    expect(buildProblem(C, s, 0, 'star')).toBe('star_last');
    expect(buildProblem(C, { ...s, marks: [['stove', 'terrace', 'recipe', 'table'], []] }, 0, 'star')).toBeNull();
    expect(buildProblem(C, { ...s, marks: [['stove'], []] }, 0, 'stove')).toBe('built');
  });
});

describe('Бабусин рецепт and Столик шефа', () => {
  it('with the recipe a throw waits; keep pays; one more throw is final', () => {
    const base = { ...game([5, 5]), marks: [['recipe'], []] as GameState['marks'] };
    const r = must(base, 0, { t: 'roll', dice: 1 });
    expect(r.step).toBe('decide');
    expect(r.coins).toEqual([5, 5]);
    expect(r.last).toMatchObject({ act: 'roll', waits: true, again: false, events: [] });
    const kept = must(r, 0, { t: 'keep' });
    expect(kept.step).toBe('buy');
    expect(kept.last).toMatchObject({ act: 'keep' });
    const again = must(r, 0, { t: 'roll', dice: 1 });
    expect(again.step).toBe('buy');
    expect(again.rethrown).toBe(true);
    expect(again.last).toMatchObject({ act: 'roll', again: true, waits: false });
    expect(again.throws).toBe(2);
  });
  it('a double with the chef\'s table gives one extra turn, never two in a row', () => {
    let s: GameState = { ...game([0, 0]), marks: [['stove', 'table'], []] as GameState['marks'] };
    s = { ...s, seed: seedFor(s, [3, 3]) };
    s = must(s, 0, { t: 'roll', dice: 2 });
    s = must(s, 0, { t: 'pass' });
    expect(s.turn).toBe(0);
    expect(s.extra).toBe(true);
    expect(s.last).toMatchObject({ act: 'pass', extraTurn: true });
    s = { ...s, seed: seedFor(s, [5, 5]) };
    s = must(s, 0, { t: 'roll', dice: 2 });
    s = must(s, 0, { t: 'pass' });
    expect(s.turn).toBe(1);
    expect(s.extra).toBe(false);
  });
});

describe('the end', () => {
  const four: GameState['marks'][0] = ['stove', 'terrace', 'recipe', 'table'];
  const atBuy = (s: GameState, seat: Seat): GameState => ({ ...s, turn: seat, step: 'buy', dice: [1] });

  it('the second seat wins at once with the star', () => {
    const s = atBuy({ ...game([99, 99]), marks: [[], four.slice()] }, 1);
    const n = must(s, 1, { t: 'build', mark: 'star' });
    expect(n.phase).toBe('done');
    expect(n.winner).toBe(1);
    expect(resultOf(C, n).decidedBy).toBe('star');
  });
  it('the first seat\'s star gives the other seat one last turn', () => {
    const s = atBuy({ ...game([99, 0]), marks: [four.slice(), []] }, 0);
    let n = must(s, 0, { t: 'build', mark: 'star' });
    expect(n.phase).toBe('play');
    expect(n.lastChance).toBe(true);
    expect(n.turn).toBe(1);
    n = must(n, 1, { t: 'roll', dice: 1 });
    n = must(n, 1, { t: 'pass' });
    expect(n.phase).toBe('done');
    expect(n.winner).toBe(0);
  });
  it('two stars: the fuller purse wins, equal purses are a draw', () => {
    const star = markCost('star');
    const follow = C.landmarks.find((d) => d.id === 'star')!.follow;
    const play = (left0: number, coins1: number): GameState => {
      const s = atBuy({ ...game([star + left0, coins1]), marks: [four.slice(), four.slice()] }, 0);
      let n = must(s, 0, { t: 'build', mark: 'star' });
      n = { ...n, coins: [left0, coins1], step: 'buy', dice: [1] };
      return must(n, 1, { t: 'build', mark: 'star' });
    };
    expect(play(3, follow + 5).winner).toBe(1);
    expect(play(9, follow + 5).winner).toBe(0);
    const draw = play(5, follow + 5);
    expect(draw.phase).toBe('done');
    expect(draw.winner).toBeNull();
    expect(resultOf(C, draw).decidedBy).toBe('draw');
  });
  it('a rematch starts with the loser', () => {
    const s = atBuy({ ...game([99, 99]), marks: [[], four.slice()] }, 1);
    let n = must(s, 1, { t: 'build', mark: 'star' });
    n = must(n, 0, { t: 'again', on: true });
    expect(n.phase).toBe('done');
    n = must(n, 1, { t: 'again', on: true });
    expect(n.phase).toBe('play');
    expect(n.game).toBe(2);
    expect(n.first).toBe(0);
    expect(n.seed).not.toBe(s.seed);
  });
});

describe('view', () => {
  it('has everything but the seed', () => {
    const s = must(game(), 0, { t: 'roll', dice: 1 });
    const v = viewFor(C, s, 1);
    expect('seed' in v).toBe(false);
    expect(v.you).toBe(1);
    expect(v.yourTurn).toBe(false);
    expect(v.result).toBeNull();
    expect(v.last).toEqual(s.last);
  });
});
