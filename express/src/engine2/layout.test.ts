import { describe, expect, it } from 'vitest';
import { SLOTS } from '../shared/constants2';
import { exitAt, FIXED_PLACES, fixedLayout, PLACE_NET, slotOfPlace } from './layout';
import { newGame2 } from './game';

describe('the fixed exit layout', () => {
  const L = fixedLayout();
  it('has twelve exits, three per side at index 1, 3 and 5', () => {
    expect(L.exits).toHaveLength(12);
    const side = (s: number) => L.exits.filter((e) => e.side === s);
    for (const s of [0, 1, 2, 3]) expect(side(s)).toHaveLength(3);
    // cell = row * 7 + col, row 0 at the top
    expect(side(0).map((e) => e.cell).sort((a, b) => a - b)).toEqual([1, 3, 5]);
    expect(side(2).map((e) => e.cell).sort((a, b) => a - b)).toEqual([43, 45, 47]);
    expect(side(3).map((e) => e.cell).sort((a, b) => a - b)).toEqual([7, 21, 35]);
    expect(side(1).map((e) => e.cell).sort((a, b) => a - b)).toEqual([13, 27, 41]);
  });
  it('reads road, rail, road on the top and bottom and rail, road, rail on the left and right', () => {
    const along = (s: number, by: (c: number) => number) => L.exits.filter((e) => e.side === s).sort((a, b) => by(a.cell) - by(b.cell)).map((e) => e.net);
    expect(along(0, (c) => c % 7)).toEqual(['road', 'rail', 'road']);
    expect(along(2, (c) => c % 7)).toEqual(['road', 'rail', 'road']);
    expect(along(3, (c) => Math.floor(c / 7))).toEqual(['rail', 'road', 'rail']);
    expect(along(1, (c) => Math.floor(c / 7))).toEqual(['rail', 'road', 'rail']);
  });
  it('has six road exits and six rail exits', () => {
    expect(L.exits.filter((e) => e.net === 'road')).toHaveLength(6);
    expect(L.exits.filter((e) => e.net === 'rail')).toHaveLength(6);
  });
  it('sits on the board edge: every exit cell lies on the side it opens to', () => {
    for (const e of L.exits) {
      const row = Math.floor(e.cell / 7), col = e.cell % 7;
      expect([row === 0, col === 6, row === 6, col === 0][e.side]).toBe(true);
    }
  });
  it('gives every slot a distinct place whose net matches its exit', () => {
    expect(new Set(FIXED_PLACES).size).toBe(12);
    L.exits.forEach((e, i) => {
      expect(e.slot).toBe(i);
      expect(PLACE_NET[e.place]).toBe(e.net);
      expect(e).toMatchObject({ cell: SLOTS[i].cell, side: SLOTS[i].side });
    });
  });
  it('is the same for every game and both players', () => {
    expect(newGame2({ seed: 1 }).layout).toEqual(L);
    expect(newGame2({ seed: 999 }).layout).toEqual(L);
  });
  it('finds an exit by cell and side, and a slot by place', () => {
    expect(exitAt(L, 3, 0)?.net).toBe('rail');
    expect(exitAt(L, 3, 1)).toBeNull();
    expect(exitAt(L, 24, 0)).toBeNull();
    expect(slotOfPlace(L, 'platform')).toBe(L.exits.findIndex((e) => e.place === 'platform'));
  });
});
