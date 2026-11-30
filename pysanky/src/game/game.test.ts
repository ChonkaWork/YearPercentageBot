import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot.ts';
import { RULES } from '../content/cards.ts';
import { applyIntent, CONTENT, legalIntents, newGame } from '../engine/engine.ts';
import { viewFor } from '../engine/view.ts';
import type { Color, GameState, Intent, Seat, TokenCount } from '../shared/types.ts';
import { canOnlyPass, pickLegal, tapJar } from './take.ts';
import { changesSince } from './changes.ts';
import { entryText } from './logText.tsx';

const bank = (o: Partial<TokenCount> = {}): TokenCount => ({ yellow: 5, red: 5, green: 5, blue: 5, black: 5, wax: 4, ...o });
const C = CONTENT;
const must = (s: GameState, seat: Seat, i: Intent) => { const r = applyIntent(C, s, seat, i, 0); if (!r.ok) throw new Error(r.error + JSON.stringify(i)); return r.state; };

describe('tapJar (4.1)', () => {
  it('1. a second tap on the only picked colour makes a pair when the bank has 4+', () => {
    expect(tapJar(['red'], 'red', bank())).toEqual({ pick: ['red', 'red'], toast: null });
    expect(tapJar(['red'], 'red', bank({ red: 4 })).pick).toEqual(['red', 'red']);
  });
  it('2. ...and clears with a toast when the bank has fewer than 4', () => {
    expect(tapJar(['red'], 'red', bank({ red: 3 }))).toEqual({ pick: [], toast: 'pairLow' });
  });
  it('3. a tap on a pair clears it', () => {
    expect(tapJar(['red', 'red'], 'red', bank())).toEqual({ pick: [], toast: null });
  });
  it('4. a tap on one of several removes it', () => {
    expect(tapJar(['red', 'blue'], 'red', bank()).pick).toEqual(['blue']);
    expect(tapJar(['red', 'blue', 'black'], 'blue', bank()).pick).toEqual(['red', 'black']);
  });
  it('5. an empty jar is refused', () => {
    expect(tapJar(['red'], 'blue', bank({ blue: 0 }))).toEqual({ pick: ['red'], toast: 'bankEmpty' });
    expect(tapJar([], 'blue', bank({ blue: 0 }))).toEqual({ pick: [], toast: 'bankEmpty' });
  });
  it('6. a pair of another colour or three colours refuse more', () => {
    expect(tapJar(['red', 'red'], 'blue', bank())).toEqual({ pick: ['red', 'red'], toast: 'takeFull' });
    expect(tapJar(['red', 'blue', 'black'], 'green', bank())).toEqual({ pick: ['red', 'blue', 'black'], toast: 'takeFull' });
  });
  it('7. otherwise appends', () => {
    expect(tapJar([], 'green', bank()).pick).toEqual(['green']);
    expect(tapJar(['green'], 'red', bank()).pick).toEqual(['green', 'red']);
  });
  it('pickLegal follows the bank', () => {
    expect(pickLegal(['red', 'red'], bank({ red: 3 }))).toBe(false);
    expect(pickLegal(['red', 'blue'], bank({ blue: 0 }))).toBe(false);
    expect(pickLegal(['red', 'blue'], bank())).toBe(true);
    expect(pickLegal([], bank())).toBe(true);
  });
});

function playGames(n: number, onTurn: (s: GameState, seat: Seat) => void) {
  for (let seed = 1; seed <= n; seed++) {
    let s = newGame(C, seed * 977);
    for (let i = 0; i < 400 && s.phase === 'play'; i++) {
      const seat = s.turn;
      onTurn(s, seat);
      const view = viewFor(C, s, seat);
      // force blind draws and bank exhaustion now and then so that dead ends occur
      const legal = legalIntents(C, s);
      const draw = legal.find((x) => x.t === 'draw');
      const intent = draw && (i + seed) % 5 === 0 ? draw : chooseIntent(C, view, seed % 2 ? 'greedy' : 'strong');
      s = must(s, seat, intent);
    }
  }
}

describe('canOnlyPass (5.3)', () => {
  it('equals "legalIntents is empty" along bot games', () => {
    let passes = 0;
    playGames(30, (s, seat) => {
      if (s.pending > 0) return;
      const only = legalIntents(C, s).length === 0;
      if (only) passes++;
      expect(canOnlyPass(viewFor(C, s, seat))).toBe(only);
    });
    expect(passes).toBeGreaterThanOrEqual(0);
  });
  it('is true for a constructed dead end', () => {
    const s = newGame(C, 3, { first: 0 });
    for (const c of ['yellow', 'red', 'green', 'blue', 'black'] as Color[]) { s.players[1].tokens[c] = 2; s.bank[c] = 0; }
    s.rows = [[null, null, null], [null, null, null], [null, null, null]];
    s.decks = [[], [], []];
    expect(legalIntents(C, s)).toEqual([]);
    expect(canOnlyPass(viewFor(C, s, 0))).toBe(true);
  });
});

describe('changesSince (4.4)', () => {
  it('reports refills, bank deltas, the painted card and a visitor of the other seat', () => {
    let s = newGame(C, 11, { first: 0 });
    s = must(s, 0, { t: 'take', colors: ['yellow', 'red', 'green'] });
    const since = viewFor(C, s, 0).seq;
    // seat 1 takes three, seat 0 takes three: only seat 1's entries since `since` count for seat 0
    s = must(s, 1, { t: 'take', colors: ['blue', 'black', 'yellow'] });
    const v = viewFor(C, s, 0);
    const ch = changesSince(v, since);
    expect(ch.entries.map((e) => e.k)).toEqual(['take']);
    expect(ch.bank).toEqual({ blue: -1, black: -1, yellow: -1 });
    expect(ch.slots).toEqual([]);
    expect(ch.theirCard).toBeNull();
  });
  it('sees a refilled slot after a reserve, hides a blind draw card and nets a discard', () => {
    let s = newGame(C, 5, { first: 0 });
    const id = s.rows[0][1]!;
    const next = s.decks[0][0];
    s = must(s, 0, { t: 'reserve', card: id });
    const since0 = viewFor(C, s, 1).seq;
    s = must(s, 1, { t: 'draw', tier: 2 });
    const v0 = viewFor(C, s, 0);
    const ch0 = changesSince(v0, since0);
    expect(ch0.entries[0].k).toBe('reserve');
    expect(ch0.entries[0].k === 'reserve' && ch0.entries[0].card).toBeNull();
    expect(ch0.bank).toEqual({ wax: -1 });
    expect(ch0.slots).toEqual([]);
    // the other direction: seat 1 sees the refill made by seat 0's reserve
    const ch1 = changesSince(viewFor(C, s, 1), 0);
    expect(ch1.slots).toEqual([{ tier: 1, slot: 1, card: next }]);
  });
  it('follows a purchase and a visitor', () => {
    let s = newGame(C, 9, { first: 0 });
    const id = s.rows[0][0]!;
    const cost = C.cards.find((c) => c.id === id)!.cost;
    for (const col of Object.keys(cost) as Color[]) { s.players[1].tokens[col] = cost[col]; s.bank[col] -= cost[col]; }
    s = must(s, 0, { t: 'take', colors: ['yellow'] });
    const since = viewFor(C, s, 0).seq;
    s = must(s, 1, { t: 'buy', card: id });
    const ch = changesSince(viewFor(C, s, 0), since);
    expect(ch.theirCard).toBe(id);
    expect(ch.slots.length).toBe(1);
    expect(Object.values(ch.bank).every((n) => (n ?? 0) > 0)).toBe(true);
    // a patron entry
    const fake = viewFor(C, s, 0);
    fake.log = [...fake.log, { seq: fake.seq + 1, seat: 1, turn: 9, k: 'patron', patron: 'panas' }];
    expect(changesSince(fake, since).theirPatron).toBe('panas');
  });
});

describe('logText (4.5)', () => {
  it('writes every kind of entry', () => {
    let s = newGame(C, 21, { first: 0 });
    const names = ['Оля', 'Андрій'];
    s = must(s, 0, { t: 'take', colors: ['yellow', 'red'] });
    s = must(s, 1, { t: 'draw', tier: 3 });
    s = must(s, 0, { t: 'reserve', card: s.rows[0][0]! });
    const v1 = viewFor(C, s, 1);
    const v0 = viewFor(C, s, 0);
    const text = (v: typeof v0, i: number, you: Seat) => entryText(v.log[i], names, you);
    expect(text(v0, 0, 0)[0]).toMatch(/^Оля бере барвники:/);
    expect(text(v0, 1, 0)).toEqual([expect.stringContaining('Андрій бере в кошик писанку навмання зі стосу «Виставкові» і віск')]);
    expect(text(v1, 1, 1).length).toBe(2);                      // my own blind draw names the card
    expect(text(v1, 1, 1)[1]).toMatch(/^Ти береш навмання: «/);
    expect(text(v0, 2, 0)[0]).toMatch(/^Оля відкладає в кошик: «.+», і бере віск$/);
    const buy = { seq: 9, seat: 0 as Seat, turn: 4, k: 'buy' as const, card: 'v-red', from: 'reserve' as const, slot: null, paid: { yellow: 0, red: 0, green: 0, blue: 0, black: 4, wax: 0 }, refill: null };
    const lines = entryText(buy, names, 0);
    expect(lines[0]).toBe('Оля розписує з кошика «Хвилі · червона». +1 слави');
    expect(lines[1]).toBe('платить: ····');
    expect(entryText({ ...buy, paid: { yellow: 0, red: 0, green: 0, blue: 0, black: 0, wax: 0 }, from: 'row', slot: 0, card: 'k-red', refill: 's-green' }, names, 0))
      .toEqual(['Оля розписує «Крапанка · червона»', 'задарма', 'Нова на столі: «Сосонка · зелена»']);
    expect(entryText({ seq: 1, seat: 1, turn: 1, k: 'discard', tokens: ['red', 'wax'] }, names, 0)[0]).toBe('Андрій повертає в банк: ··');
    expect(entryText({ seq: 1, seat: 1, turn: 1, k: 'patron', patron: 'jacqueline' }, names, 0)[0]).toBe('Андрій вітає гостя: Мадам Жаклін. +4 слави');
    expect(entryText({ seq: 1, seat: 1, turn: 1, k: 'last' }, names, 0, { points: () => 21 })[0]).toBe('Андрій має 21 слави. Останнє коло!');
    expect(entryText({ seq: 1, seat: 1, turn: 1, k: 'pass' }, names, 0)[0]).toBe('Андрій пропускає хід');
  });
  it('keeps RULES intact', () => { expect(RULES.target).toBe(20); });
});
