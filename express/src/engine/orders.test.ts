import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../shared/rng';
import type { BoardState, GameState, MapDef, OrderId } from '../shared/types';
import { ORDER_IDS, drawOrders, orderFulfilled, orderProgress } from './index';
import type { Spec } from './testkit';
import { H, V, boardOf, finishRound, game, mapOf, ordMap, usePlanDefaults, withBoard } from './testkit';

usePlanDefaults();
const ALL_ORDERS: OrderId[] = ['twoLines', 'fourColours', 'sixStations', 'directHogwarts', 'hogwartsLoop', 'twoBridges', 'twoTunnels',
  'junctions', 'longLine', 'threeHalts', 'tidy', 'square'];

const LINE = [H(22), V(16), H(24), V(18)];
const SNAKE: Spec[] = [
  H(22), H(23), H(24), H(25), H(26), ['curve', 27, 3], V(20), V(13), ['curve', 6, 2], H(5), H(4), H(3), H(2), H(1),
];
const JUNC_MAP = mapOf({ 21: 'D', 23: 'r', 15: 'g', 29: 'b', 17: 'y', 25: 'g', 31: 'r' });
const PLAIN_D = mapOf({ 21: 'D' });

interface Case {
  id: OrderId;
  map: MapDef;
  good: Spec[]; // application order; fulfilled exactly at the end
  bad: Spec[];
  badMap?: MapDef;
  goodExtra?: Partial<BoardState>;
}

const CASES: Case[] = [
  { id: 'twoLines', map: ordMap(), good: LINE, bad: [H(22), V(16), H(24)] },
  { id: 'fourColours', map: ordMap(), good: [...LINE, H(26), V(20), V(30), H(38)], bad: [...LINE, H(26), V(20), V(30)] },
  { id: 'sixStations', map: ordMap(), good: [...LINE, H(26), V(20)], bad: [...LINE, H(26)] },
  { id: 'directHogwarts', map: ordMap(), good: [H(22)], bad: [H(24)] },
  {
    id: 'hogwartsLoop', map: ordMap(),
    good: [['curve', 22, 0], ['curve', 16, 2], ['curve', 15, 1]],
    bad: [['curve', 22, 0], ['curve', 16, 2]],
  },
  {
    id: 'twoBridges', map: ordMap({ 22: '~', 24: '~' }), good: [H(22, 'bridge'), H(24, 'bridge')],
    bad: [H(22, 'bridge'), H(24, 'bridge')], badMap: ordMap({ 22: '~' }),
  },
  {
    id: 'twoTunnels', map: ordMap({ 16: '^', 18: '^' }),
    good: [H(22), V(16, 'tunnelS'), H(24), V(18, 'tunnelS')],
    bad: [H(22), V(16, 'tunnelS'), H(24), V(18, 'tunnelS')], badMap: ordMap({ 16: '^' }),
  },
  { id: 'junctions', map: JUNC_MAP, good: [['cross', 22, 0], ['cross', 24, 0]], bad: [['cross', 22, 0]] },
  { id: 'longLine', map: PLAIN_D, good: SNAKE, bad: SNAKE.slice(0, 13) },
  { id: 'threeHalts', map: ordMap(), good: [H(22, 'halt'), H(24, 'halt'), V(16, 'halt')], bad: [H(22, 'halt'), H(24, 'halt'), V(40, 'halt')] },
  {
    id: 'tidy', map: PLAIN_D, good: [...SNAKE.slice(0, 9), H(5)], bad: [...SNAKE.slice(0, 9), H(5), V(45)],
  },
  { id: 'square', map: JUNC_MAP, good: [['cross', 22, 0], ['cross', 24, 0], V(16)], bad: [['cross', 22, 0], ['cross', 24, 0]] },
];

describe('order detectors', () => {
  it('covers all 12 orders', () => {
    expect(CASES.map((c) => c.id).sort()).toEqual([...ALL_ORDERS].sort());
    // the draw pool may be smaller after balance tuning (PLAN 4.4 keeps at least 9)
    expect(ORDER_IDS.length).toBeGreaterThanOrEqual(9);
    for (const id of ORDER_IDS) expect(ALL_ORDERS).toContain(id);
  });

  for (const c of CASES) {
    it(`${c.id}: fulfilled / not fulfilled, progress monotone`, () => {
      const good = boardOf(c.good, c.goodExtra);
      expect(orderFulfilled(c.id, c.map, good)).toBe(true);
      expect(orderProgress(c.id, c.map, good)).toBe(1);
      const bad = boardOf(c.bad);
      expect(orderFulfilled(c.id, c.badMap ?? c.map, bad)).toBe(false);
      expect(orderProgress(c.id, c.badMap ?? c.map, bad)).toBeLessThan(1);
      let last = 0;
      for (let n = 0; n <= c.good.length; n++) {
        const b = boardOf(c.good.slice(0, n));
        const p = orderProgress(c.id, c.map, b);
        expect(p).toBeGreaterThanOrEqual(last - 1e-12);
        expect(p).toBeGreaterThanOrEqual(0);
        expect(p).toBeLessThanOrEqual(1);
        expect(p === 1).toBe(orderFulfilled(c.id, c.map, b));
        last = p;
      }
      expect(orderFulfilled(c.id, c.map, boardOf([]))).toBe(false);
    });
  }

  it('directHogwarts uses the track only, not Floo', () => {
    expect(orderFulfilled('directHogwarts', ordMap(), boardOf([], { floo: [23] }))).toBe(false);
    expect(orderFulfilled('sixStations', ordMap(), boardOf([], { floo: [23, 9, 25, 11, 27, 13] }))).toBe(true);
  });

  it('twoTunnels counts tunnels on willow cells', () => {
    const b = boardOf([H(22), V(16, 'tunnelS'), H(24), V(18, 'tunnelS')], { willows: [18] });
    expect(orderFulfilled('twoTunnels', ordMap({ 16: '^' }), b)).toBe(true);
  });

  it('junctions ignore switches with a loose exit', () => {
    expect(orderFulfilled('junctions', mapOf({ 21: 'D', 23: 'r', 15: 'g', 29: 'b' }), boardOf([['cross', 22, 0], ['switch', 24, 1]]))).toBe(false); // the switch has loose E and S
    expect(orderFulfilled('junctions', JUNC_MAP, boardOf([['cross', 22, 0], ['cross', 24, 0]]))).toBe(true);
    expect(orderFulfilled('junctions', mapOf({ 21: 'D' }), boardOf([['cross', 22, 0], ['cross', 23, 0]]))).toBe(false);
  });

  it('hogwartsLoop needs two different sides joined without passing through Hogwarts', () => {
    const m = ordMap();
    // both attached pieces connected only via Hogwarts itself
    expect(orderFulfilled('hogwartsLoop', m, boardOf([H(22), V(16)]))).toBe(false);
  });
});

describe('drawOrders', () => {
  const A = ['twoLines', 'fourColours', 'sixStations'];
  const B = ['directHogwarts', 'hogwartsLoop'];
  it('never two of one group, distinct, deterministic', () => {
    for (let s = 1; s <= 400; s++) {
      const a = drawOrders(mulberry32(s));
      expect(drawOrders(mulberry32(s))).toEqual(a);
      expect(new Set(a).size).toBe(3);
      expect(a.filter((o) => A.includes(o)).length).toBeLessThanOrEqual(1);
      expect(a.filter((o) => B.includes(o)).length).toBeLessThanOrEqual(1);
      for (const o of a) expect(ORDER_IDS).toContain(o);
    }
  });
  it('different seeds give variety', () => {
    const seen = new Set<string>();
    for (let s = 1; s <= 200; s++) seen.add(drawOrders(mulberry32(s)).join());
    expect(seen.size).toBeGreaterThan(50);
  });
});

describe('order rewards', () => {
  const base = (): GameState => ({
    ...game(), maps: [ordMap(), ordMap()], orders: ['twoLines', 'threeHalts', 'tidy'],
  });
  const orderPts = (g: GameState, seat: 0 | 1, round: number) => g.players[seat].rounds[round - 1].orders;

  it('first alone: 8; the same pair still pays deliveries', () => {
    const g = finishRound(withBoard(base(), 0, boardOf(LINE)));
    expect(orderPts(g, 0, 1)).toEqual([{ id: 'twoLines', points: 8 }]);
    expect(g.players[0].rounds[0]).toMatchObject({ deliveries: 6, halts: 0, total: 14, colours: ['r', 'g'] });
    expect(orderPts(g, 1, 1)).toEqual([]);
    expect(g.players[0].ordersDone).toEqual({ twoLines: 1 });
  });

  it('second in a later round: 4; never twice', () => {
    let g = finishRound(withBoard(base(), 0, boardOf(LINE)));
    g = withBoard(g, 1, boardOf(LINE));
    g = finishRound(g);
    expect(g.round).toBe(3);
    expect(orderPts(g, 1, 2)).toEqual([{ id: 'twoLines', points: 4 }]);
    expect(orderPts(g, 0, 2)).toEqual([]); // already scored, still fulfilled, no second payment
    expect(g.players[0].rounds[1].total).toBe(6); // deliveries only
    expect(g.players[1].ordersDone.twoLines).toBe(2);
    g = finishRound(g);
    expect(orderPts(g, 0, 3)).toEqual([]);
    expect(orderPts(g, 1, 3)).toEqual([]);
  });

  it('both in the same round: 8 and 8', () => {
    let g = withBoard(base(), 0, boardOf(LINE));
    g = withBoard(g, 1, boardOf(LINE));
    g = finishRound(g);
    expect(orderPts(g, 0, 1)).toEqual([{ id: 'twoLines', points: 8 }]);
    expect(orderPts(g, 1, 1)).toEqual([{ id: 'twoLines', points: 8 }]);
  });

  it('a fulfilled order stays fulfilled even if the condition later breaks', () => {
    let g = finishRound(withBoard(base(), 0, boardOf(LINE)));
    g = withBoard(g, 0, boardOf([])); // condition broken (test shortcut)
    g = finishRound(g);
    expect(g.players[0].ordersDone).toEqual({ twoLines: 1 });
    expect(orderPts(g, 0, 2)).toEqual([]);
  });

  it('halts score 1 each', () => {
    const g = finishRound(withBoard(base(), 0, boardOf([H(22, 'halt'), H(24, 'halt')])));
    expect(g.players[0].rounds[0]).toMatchObject({ halts: 2, deliveries: 0, total: 2 });
  });
});
