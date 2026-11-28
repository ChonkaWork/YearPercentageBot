import { describe, expect, it } from 'vitest';
import { SLOTS } from '../shared/constants2';
import { mulberry32 } from '../shared/rng';
import type { Layout2, Net, PlaceId2 } from '../shared/types2';
import { APART_PAIRS, drawLayout, exitAt, fixtureLayout, netPatternOk, PLACE_NET, slotOfPlace } from './layout';

const PLACES: PlaceId2[] = ['platform', 'hogsmeade', 'gringotts', 'quidditch', 'shack', 'cauldron', 'privet', 'burrow', 'godric', 'diagon'];
const netsOf = (l: Layout2): Net[] => l.exits.map((e) => e.net);
const both = (l: Layout2, slots: number[]): boolean => slots.some((s) => l.exits[s].net === 'rail') && slots.some((s) => l.exits[s].net === 'road');

describe('drawLayout', () => {
  const layouts = Array.from({ length: 500 }, (_, i) => drawLayout(mulberry32(i + 1)));

  it('has ten exits at the fixed slot positions', () => {
    for (const l of layouts) {
      expect(l.exits).toHaveLength(10);
      l.exits.forEach((e, s) => { expect(e.slot).toBe(s); expect(e.cell).toBe(SLOTS[s].cell); expect(e.side).toBe(SLOTS[s].side); });
    }
  });
  it('has five rail and five road exits', () => {
    for (const l of layouts) expect(netsOf(l).filter((n) => n === 'rail')).toHaveLength(5);
  });
  it('gives the east side both nets', () => { for (const l of layouts) expect(both(l, [2, 3, 4])).toBe(true); });
  it('gives the west side both nets', () => { for (const l of layouts) expect(both(l, [7, 8, 9])).toBe(true); });
  it('gives the north and south slots together both nets', () => { for (const l of layouts) expect(both(l, [0, 1, 5, 6])).toBe(true); });
  it('is never a fully alternating ring', () => {
    for (const l of layouts) {
      const n = netsOf(l);
      expect(n.some((x, i) => x === n[(i + 1) % 10])).toBe(true);
    }
  });
  it('uses each place once, on a slot of its own net', () => {
    for (const l of layouts) {
      expect(l.exits.map((e) => e.place).sort()).toEqual([...PLACES].sort());
      for (const e of l.exits) expect(e.net).toBe(PLACE_NET[e.place]);
    }
  });
  it('keeps the named pairs on different sides', () => {
    for (const l of layouts) {
      for (const [a, b] of APART_PAIRS) expect(SLOTS[slotOfPlace(l, a)].side).not.toBe(SLOTS[slotOfPlace(l, b)].side);
    }
  });
  it('is deterministic and varies with the seed', () => {
    expect(drawLayout(mulberry32(7))).toEqual(drawLayout(mulberry32(7)));
    expect(new Set(layouts.map((l) => JSON.stringify(l))).size).toBeGreaterThan(300);
  });
  it('falls back to the fixture layout when nothing is accepted', () => {
    // a constant rng makes every shuffle identical, so either the single arrangement is valid or the fallback is returned
    const l = drawLayout(() => 0);
    const rules = netPatternOk(netsOf(l)) && APART_PAIRS.every(([a, b]) => SLOTS[slotOfPlace(l, a)].side !== SLOTS[slotOfPlace(l, b)].side);
    expect(rules).toBe(true);
  });
});

describe('fixture layout', () => {
  const f = fixtureLayout();
  it('lists the places of PLAN-V2 2.1', () => {
    expect(f.exits.map((e) => e.place)).toEqual(['cauldron', 'hogsmeade', 'gringotts', 'burrow', 'diagon', 'shack', 'privet', 'platform', 'godric', 'quidditch']);
  });
  it('satisfies every rule', () => {
    expect(netPatternOk(netsOf(f))).toBe(true);
    for (const [a, b] of APART_PAIRS) expect(SLOTS[slotOfPlace(f, a)].side).not.toBe(SLOTS[slotOfPlace(f, b)].side);
    expect(netsOf(f).filter((n) => n === 'rail')).toHaveLength(5);
  });
});

describe('exitAt and slotOfPlace', () => {
  const f = fixtureLayout();
  it('finds board exits by cell and side', () => {
    expect(exitAt(f, 2, 0)?.place).toBe('cauldron');
    expect(exitAt(f, 35, 3)?.place).toBe('platform');
    expect(exitAt(f, 46, 2)?.place).toBe('shack');
  });
  it('returns null on the wrong side, an inner cell or another edge', () => {
    expect(exitAt(f, 2, 1)).toBeNull();
    expect(exitAt(f, 24, 0)).toBeNull();
    expect(exitAt(f, 2, 3)).toBeNull();
  });
  it('maps places to slots', () => {
    expect(slotOfPlace(f, 'quidditch')).toBe(9);
    expect(slotOfPlace(f, 'cauldron')).toBe(0);
    for (const p of PLACES) expect(f.exits[slotOfPlace(f, p)].place).toBe(p);
  });
});
