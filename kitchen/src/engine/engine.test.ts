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

// ---------- WS1 additions ----------
import { rng } from '../shared/rng.ts';
import type { IntentError } from '../shared/types.ts';
import { chooseIntent } from '../ai/bots.ts';

describe('error codes in the stated order', () => {
  const err = (s: GameState, seat: Seat, i: Intent): IntentError | 'ok' => {
    const r = applyIntent(C, s, seat, i, 0);
    return r.ok ? 'ok' : r.error;
  };
  const done = (): GameState => ({ ...game(), phase: 'done', winner: 0 });
  it('roll: turn, step, dice, second die', () => {
    expect(err(game(), 1, { t: 'roll', dice: 1 })).toBe('not_your_turn');
    expect(err({ ...game(), step: 'buy' }, 1, { t: 'roll', dice: 3 as 1 })).toBe('not_your_turn');
    expect(err({ ...game(), step: 'buy' }, 0, { t: 'roll', dice: 3 as 1 })).toBe('bad_step');
    expect(err(game(), 0, { t: 'roll', dice: 3 as 1 })).toBe('unknown');
    expect(err(game(), 0, { t: 'roll', dice: 2 })).toBe('no_second_die');
    expect(err({ ...game(), step: 'decide', rethrown: true }, 0, { t: 'roll', dice: 1 })).toBe('bad_step');
    expect(err({ ...game(), step: 'decide', rethrown: false }, 0, { t: 'roll', dice: 1 })).toBe('ok');
  });
  it('keep, buy, build, pass: turn then step then the specific problem', () => {
    for (const i of [{ t: 'keep' }, { t: 'buy', card: 'herbs' }, { t: 'build', mark: 'stove' }, { t: 'pass' }] as Intent[]) {
      expect(err(game(), 1, i)).toBe('not_your_turn');
      expect(err(game(), 0, i)).toBe('bad_step');
    }
    const buy = { ...game([0, 0]), step: 'buy' as const };
    expect(err(buy, 0, { t: 'buy', card: 'nope' })).toBe('no_card');
    expect(err(buy, 0, { t: 'buy', card: 'herbs' })).toBe('no_coins');
    expect(err({ ...buy, supply: { ...buy.supply, herbs: 0 } }, 0, { t: 'buy', card: 'herbs' })).toBe('sold_out');
    expect(err({ ...buy, coins: [50, 50], cards: [{ blogger: 1 }, {}] }, 0, { t: 'buy', card: 'blogger' })).toBe('one_only');
    expect(err(buy, 0, { t: 'build', mark: 'stove' })).toBe('no_coins');
    expect(err({ ...buy, coins: [50, 50], marks: [['stove'], []] }, 0, { t: 'build', mark: 'stove' })).toBe('built');
    expect(err({ ...buy, coins: [99, 99] }, 0, { t: 'build', mark: 'star' })).toBe('star_last');
  });
  it('play intents in done and again in play are bad_phase', () => {
    for (const i of [{ t: 'roll', dice: 1 }, { t: 'keep' }, { t: 'buy', card: 'herbs' }, { t: 'build', mark: 'stove' }, { t: 'pass' }] as Intent[]) {
      expect(err(done(), 0, i)).toBe('bad_phase');
      expect(err(done(), 1, i)).toBe('bad_phase');
    }
    expect(err(game(), 0, { t: 'again', on: true })).toBe('bad_phase');
  });
});

describe('prices', () => {
  it('markPrice: full price, follower price, in both orders', () => {
    for (const d of C.landmarks) {
      expect(markPrice(C, { marks: [[], []] }, 0, d.id)).toBe(d.cost);
      expect(markPrice(C, { marks: [[], [d.id]] }, 0, d.id)).toBe(d.follow);
      expect(markPrice(C, { marks: [[d.id], []] }, 1, d.id)).toBe(d.follow);
      expect(markPrice(C, { marks: [[d.id], []] }, 0, d.id)).toBe(d.cost);
      expect(markPrice(C, { marks: [[], [d.id]] }, 1, d.id)).toBe(d.cost);
    }
  });
  it('the follower price of the star holds in the last-chance turn', () => {
    const four: GameState['marks'][0] = ['stove', 'terrace', 'recipe', 'table'];
    const star = C.landmarks.find((d) => d.id === 'star')!;
    let s: GameState = { ...game([99, 99]), marks: [four.slice(), four.slice()], turn: 0, step: 'buy', dice: [1] };
    s = must(s, 0, { t: 'build', mark: 'star' });
    expect(s.lastChance).toBe(true);
    expect(s.coins[0]).toBe(99 - star.cost);
    s = must(s, 1, { t: 'roll', dice: 1 });
    s = must(s, 1, { t: 'keep' });   // seat 1 has the recipe: the throw waits
    const before = s.coins[1];
    s = must(s, 1, { t: 'build', mark: 'star' });
    expect(before - s.coins[1]).toBe(star.follow);
    expect(s.phase).toBe('done');
  });
  it('the star is refused with 27 coins and allowed with 28, and 22 as a follower', () => {
    const four: GameState['marks'][0] = ['stove', 'terrace', 'recipe', 'table'];
    const at = (coins: [number, number], marks: GameState['marks']): GameState => ({ ...game(coins), marks, step: 'buy', dice: [1] });
    expect(buildProblem(C, at([27, 0], [four, []]), 0, 'star')).toBe('no_coins');
    expect(buildProblem(C, at([28, 0], [four, []]), 0, 'star')).toBeNull();
    expect(buildProblem(C, at([0, 21], [[...four, 'star'], four]), 1, 'star')).toBe('no_coins');
    expect(buildProblem(C, at([0, 22], [[...four, 'star'], four]), 1, 'star')).toBeNull();
  });
});

describe('payout order and edges', () => {
  const t = (cards: [Record<string, number>, Record<string, number>], coins: [number, number], marks: GameState['marks'] = [[], []]) => ({ coins, cards, marks });
  it('all five steps fire in the order of 2.4', () => {
    // sum 8: seat 1 owns a lure on... use a custom content so every step hits one sum
    const c: Content = {
      ...C,
      cards: [
        { id: 'lureA', kind: 'lure', nums: [8], cost: 1, effect: { k: 'take', n: 2 }, copies: 2, art: 'x' },
        { id: 'supA', kind: 'supplier', nums: [8], cost: 1, effect: { k: 'bank', n: 1 }, copies: 2, art: 'x' },
        { id: 'stA', kind: 'station', nums: [8], cost: 1, effect: { k: 'bank', n: 1 }, copies: 2, art: 'x' },
        { id: 'spA', kind: 'special', nums: [8], cost: 1, effect: { k: 'fine', n: 1, perLure: 1 }, copies: 2, art: 'x' },
        { id: 'spB', kind: 'special', nums: [8], cost: 1, effect: { k: 'bankPerMark', n: 1 }, copies: 2, art: 'x' },
      ],
    };
    const tb = t([{ stA: 1, supA: 1, spA: 1, spB: 1 }, { lureA: 1, supA: 1 }], [5, 5], [['terrace'], []]);
    const r = payout(c, tb, 0, 8);
    expect(r.events.map((e) => `${e.k}:${e.card ?? '-'}:${e.to}`)).toEqual([
      'take:lureA:1', 'bank:supA:0', 'bank:stA:0', 'bank:supA:1', 'fine:spA:0', 'bank:spB:0', 'terrace:-:0',
    ]);
    expect(r.coins).toEqual([9, 6]);   // 5 -2 +1 +1 +2 (fine 1+1 lure) +1 (mark) +1 (terrace); 5 +2 +1 -2
  });
  it('short is reported for lures and fines when the purse runs dry', () => {
    const lure = payout(C, t([{}, { truck: 3 }], [2, 0]), 0, 6);
    expect(lure.events[0]).toMatchObject({ k: 'take', amount: 2, short: 4 });
    expect(lure.coins).toEqual([0 + C.rules.tip, 2]);
    const fine = payout(C, t([{ inspector: 1 }, { sweets: 2 }], [0, 1]), 0, 8);
    expect(fine.events.find((e) => e.k === 'fine')).toMatchObject({ amount: 1, short: 4 + 2 - 1 });
  });
  it('the fine counts the opponent\'s lures', () => {
    const none = payout(C, t([{ inspector: 1 }, {}], [0, 50]), 0, 8).events.find((e) => e.k === 'fine')!;
    const two = payout(C, t([{ inspector: 1 }, { kiosk: 1, truck: 1 }], [0, 50]), 0, 8).events.find((e) => e.k === 'fine')!;
    expect(two.amount - none.amount).toBe(2);
  });
  it('bankPerMark with no upgrades pays nothing and the tip comes', () => {
    const r = payout(C, t([{ blogger: 1 }, {}], [0, 0]), 0, 7);
    expect(r.events.map((e) => e.k)).toEqual(['tip']);
    const withMark = payout(C, t([{ blogger: 1 }, {}], [0, 0], [['stove', 'recipe'], []]), 0, 7);
    expect(withMark.coins[0]).toBe(6);
    expect(withMark.events.some((e) => e.k === 'tip')).toBe(false);
  });
});

describe('re-throw and extra turns, more', () => {
  const seeded = (s: GameState, dice: number[]): GameState => ({ ...s, seed: seedFor(s, dice) });
  it('a re-throw happens once, needs the recipe, and may change the dice count', () => {
    const base = { ...game([5, 5]), marks: [['stove', 'recipe'], []] as GameState['marks'] };
    let s = must(base, 0, { t: 'roll', dice: 1 });
    expect(s.dice).toHaveLength(1);
    s = must(s, 0, { t: 'roll', dice: 2 });
    expect(s.dice).toHaveLength(2);
    expect(s.step).toBe('buy');
    expect(applyIntent(C, s, 0, { t: 'roll', dice: 1 }, 0)).toEqual({ ok: false, error: 'bad_step' });
    const plain = must(game(), 0, { t: 'roll', dice: 1 });
    expect(plain.step).toBe('buy');
    expect(applyIntent(C, plain, 0, { t: 'roll', dice: 1 }, 0)).toEqual({ ok: false, error: 'bad_step' });
  });
  it('no extra turn on one die, after an extra turn, or after the last-chance turn', () => {
    const marks: GameState['marks'] = [['stove', 'table'], ['stove', 'table']];
    // one die can not be a double
    let s: GameState = { ...game([0, 0]), marks };
    s = must(s, 0, { t: 'roll', dice: 1 });
    s = must(s, 0, { t: 'pass' });
    expect(s.turn).toBe(1);
    // a double after an extra turn does not give another
    s = { ...game([0, 0]), marks, extra: true };
    s = must(seeded(s, [4, 4]), 0, { t: 'roll', dice: 2 });
    s = must(s, 0, { t: 'pass' });
    expect(s.turn).toBe(1);
    // the last-chance turn ends the game even on a double
    const four: GameState['marks'][0] = ['stove', 'terrace', 'recipe', 'table'];
    let l: GameState = { ...game([99, 99]), marks: [four.slice(), four.slice()], step: 'buy', dice: [1] };
    l = must(l, 0, { t: 'build', mark: 'star' });
    l = must(seeded(l, [2, 2]), 1, { t: 'roll', dice: 2 });
    expect(l.dice).toEqual([2, 2]);
    l = must(l, 1, { t: 'keep' });
    l = must(l, 1, { t: 'pass' });
    expect(l.phase).toBe('done');
  });
  it('the last-chance turn with a re-throw', () => {
    const four: GameState['marks'][0] = ['stove', 'terrace', 'recipe', 'table'];
    let l: GameState = { ...game([99, 0]), marks: [four.slice(), four.slice()], step: 'buy', dice: [1] };
    l = must(l, 0, { t: 'build', mark: 'star' });
    expect(l.lastChance).toBe(true);
    l = must(l, 1, { t: 'roll', dice: 1 });
    expect(l.step).toBe('decide');
    l = must(l, 1, { t: 'roll', dice: 1 });
    expect(l.rethrown).toBe(true);
    l = must(l, 1, { t: 'pass' });
    expect(l.phase).toBe('done');
    expect(l.winner).toBe(0);
  });
});

describe('log, stats and random games', () => {
  const START = (s: GameState): [number, number] => [
    s.first === 0 ? C.rules.startCoins[0] : C.rules.startCoins[1],
    s.first === 1 ? C.rules.startCoins[0] : C.rules.startCoins[1],
  ];
  it('the log never exceeds logMax and `last` is its tail; stats add up', () => {
    const level = ['greedy', 'smart'] as const;
    for (let seed = 1; seed <= 6; seed++) {
      let s = newGame(C, seed, { now: 0 });
      const start = START(s);
      let guard = 0;
      while (s.phase === 'play' && guard++ < 5000) {
        s = must(s, s.turn, chooseIntent(C, s, s.turn, level[(seed + s.turn) % 2]));
        expect(s.log.length).toBeLessThanOrEqual(C.rules.logMax);
        expect(s.last).toEqual(s.log.at(-1));
        for (const p of [0, 1] as Seat[]) {
          const me = s.stats[p], opp = s.stats[p === 0 ? 1 : 0];
          expect(me.fromBank + me.fromThem - opp.fromThem - me.spent + start[p]).toBe(s.coins[p]);
        }
      }
      expect(s.phase).toBe('done');
    }
  });
  it('300 random-intent games never throw and never go negative; the input is never mutated', () => {
    const pickFrom = <T,>(r: () => number, xs: T[]): T => xs[Math.floor(r() * xs.length)];
    for (let g = 0; g < 300; g++) {
      const r = rng(g + 1000);
      let s = newGame(C, g, { now: 0 });
      for (let i = 0; i < 400 && s.phase === 'play'; i++) {
        // steer sometimes with the bot so games progress, else a random intent
        let intent: Intent;
        if (r() < 0.5) intent = chooseIntent(C, s, s.turn, 'greedy');
        else {
          const k = Math.floor(r() * 6);
          intent = k === 0 ? { t: 'roll', dice: r() < 0.5 ? 1 : 2 } : k === 1 ? { t: 'keep' } : k === 2 ? { t: 'buy', card: pickFrom(r, C.cards).id }
            : k === 3 ? { t: 'build', mark: pickFrom(r, C.landmarks).id } : k === 4 ? { t: 'pass' } : { t: 'again', on: true };
        }
        const seat: Seat = r() < 0.85 ? s.turn : s.turn === 0 ? 1 : 0;
        const frozen = JSON.stringify(s);
        const out = applyIntent(C, s, seat, intent, 0);
        expect(JSON.stringify(s)).toBe(frozen);
        if (out.ok) {
          s = out.state;
          for (const p of [0, 1]) expect(s.coins[p]).toBeGreaterThanOrEqual(0);
          for (const v of Object.values(s.supply)) expect(v).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });
});
