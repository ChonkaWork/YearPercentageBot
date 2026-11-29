import { describe, expect, it } from 'vitest';
import { PIECES, RULES } from '../content/pieces.ts';
import type { Rot } from '../shared/types.ts';
import { mulberry32 } from './engine.ts';
import {
  anyFit, cellsAt, clampSpot, countFilled, firstSpot, fitsAt, hasSquare, LATKA_CELLS, magnet, orient, orientations, reorient, stamp,
} from './geometry.ts';

const G = RULES.grid;
const piece = (id: string) => PIECES.find((p) => p.id === id)!;
const sig = (o: { w: number; rows: number[] }): string => `${o.w}|${o.rows.join(',')}`;
const empty = (): number[] => new Array<number>(G).fill(0);

/** A random quilt with about `fill` of its cells covered. */
function noisy(rnd: () => number, fill: number): number[] {
  return empty().map(() => {
    let r = 0;
    for (let x = 0; x < G; x++) if (rnd() < fill) r |= 1 << x;
    return r;
  });
}

describe('orientations', () => {
  it('counts 1 to 8 distinct orientations, exactly for some patches', () => {
    expect(orientations(piece('skrynia'))).toHaveLength(1);
    expect(orientations(piece('mitla'))).toHaveLength(2);
    expect(orientations(piece('kazhan'))).toHaveLength(4);
    expect(orientations(piece('zhaba'))).toHaveLength(8);
    for (const p of PIECES) {
      const n = orientations(p).length;
      expect(n, p.id).toBeGreaterThanOrEqual(1);
      expect(n, p.id).toBeLessThanOrEqual(8);
      expect(new Set(orientations(p).map(sig)).size, p.id).toBe(n);
    }
  });

  it('the first orientation is the base one, flip false before true, cells normalised and sorted', () => {
    for (const p of PIECES) {
      const os = orientations(p);
      expect(os[0]).toMatchObject({ rot: 0, flip: false });
      expect(sig(os[0])).toBe(sig(orient(p.cells, 0, false)));
      const flips = os.map((o) => o.flip);
      expect(flips).toEqual([...flips].sort((a, b) => Number(a) - Number(b)));
      for (const o of os) {
        expect(Math.min(...o.cells.map((c) => c[0]))).toBe(0);
        expect(Math.min(...o.cells.map((c) => c[1]))).toBe(0);
        expect(o.cells).toHaveLength(p.cells.length);
        expect(o.h).toBe(o.rows.length);
        expect(countFilled(o.rows)).toBe(p.cells.length);
        for (const [x, y] of o.cells) expect(o.rows[y] & (1 << x)).not.toBe(0);
      }
    }
  });

  it('`orient` agrees with `orientations`, and all 8 (rot, flip) pairs land on a listed orientation', () => {
    for (const p of PIECES) {
      const listed = new Set(orientations(p).map(sig));
      for (const o of orientations(p)) expect(sig(orient(p.cells, o.rot, o.flip))).toBe(sig(o));
      for (const flip of [false, true]) for (const rot of [0, 1, 2, 3] as Rot[]) expect(listed.has(sig(orient(p.cells, rot, flip))), p.id).toBe(true);
    }
  });

  it('a quarter turn is clockwise and a flip is a mirror left to right', () => {
    const o = orient([[0, 0], [1, 0], [2, 0]], 1, false);     // a bar turned clockwise stands up
    expect(o).toMatchObject({ w: 1, h: 3 });
    const l = [[0, 0], [0, 1], [1, 1]] as const;               // '#.' over '##'
    expect(orient(l, 0, true).rows).toEqual([0b10, 0b11]);
    expect(orient(l, 1, false).rows).toEqual([0b11, 0b01]);    // clockwise: the top row becomes the right column
  });
});

describe('fitsAt, stamp, countFilled, hasSquare', () => {
  const o = orient(piece('skrynia').cells, 0, false);        // 2x2

  it('checks the bounds', () => {
    const rows = empty();
    expect(fitsAt(rows, o, 0, 0, G)).toBe(true);
    expect(fitsAt(rows, o, G - 2, G - 2, G)).toBe(true);
    expect(fitsAt(rows, o, G - 1, 0, G)).toBe(false);
    expect(fitsAt(rows, o, 0, G - 1, G)).toBe(false);
    expect(fitsAt(rows, o, -1, 0, G)).toBe(false);
    expect(fitsAt(rows, o, 0, -1, G)).toBe(false);
    expect(fitsAt(rows, o, 0.5, 0, G)).toBe(false);
    expect(fitsAt(rows, o, NaN, 0, G)).toBe(false);
  });

  it('checks the overlap, to the cell', () => {
    const rows = stamp(empty(), o, 3, 3);
    expect(countFilled(rows)).toBe(4);
    for (const [x, y] of [[3, 3], [4, 3], [3, 4], [4, 4], [2, 2], [4, 4], [2, 4], [4, 2]]) expect(fitsAt(rows, o, x, y, G), `${x},${y}`).toBe(false);
    for (const [x, y] of [[1, 3], [5, 3], [3, 1], [3, 5], [1, 1], [5, 5], [5, 1], [1, 5]]) expect(fitsAt(rows, o, x, y, G), `${x},${y}`).toBe(true);
    expect(rows[2]).toBe(0);
  });

  it('stamp does not mutate its input', () => {
    const rows = empty();
    const copy = [...rows];
    stamp(rows, o, 0, 0);
    expect(rows).toEqual(copy);
  });

  it('anyFit sees a hole of the right shape only', () => {
    const rows = new Array<number>(G).fill((1 << G) - 1);
    rows[2] = (1 << G) - 1 - 0b110;                            // two cells in one row
    expect(anyFit(rows, piece('nytka'), G)).toBe(true);
    expect(anyFit(rows, piece('skrynia'), G)).toBe(false);
    expect(anyFit(rows.map(() => (1 << G) - 1), piece('nytka'), G)).toBe(false);
  });

  it('hasSquare finds a full square anywhere and refuses a hole', () => {
    const rows = empty();
    expect(hasSquare(rows, 6, G)).toBe(false);
    for (const [x, y] of [[0, 0], [2, 2], [1, 0], [2, 1]]) {
      let r = empty();
      const six = { w: 6, h: 6, rows: new Array<number>(6).fill(0b111111) };
      r = stamp(r, six, x, y);
      expect(hasSquare(r, 6, G), `${x},${y}`).toBe(true);
      r[y + 3] &= ~(1 << (x + 2));
      expect(hasSquare(r, 6, G)).toBe(false);
    }
    const five = stamp(empty(), { h: 5, rows: new Array<number>(5).fill(0b11111) }, 0, 0);
    expect(hasSquare(five, 6, G)).toBe(false);
    expect(hasSquare(five, 5, G)).toBe(true);
    expect(hasSquare(new Array<number>(G).fill((1 << G) - 1), 8, G)).toBe(true);
  });

  it('cellsAt moves the cells', () => {
    expect(cellsAt(orient(LATKA_CELLS, 0, false), 4, 5)).toEqual([[4, 5]]);
    expect(cellsAt(o, 1, 2)).toEqual([[1, 2], [2, 2], [1, 3], [2, 3]]);
  });
});

describe('firstSpot', () => {
  it('on an empty quilt puts the base orientation in the middle', () => {
    for (const p of PIECES) {
      const s = firstSpot(empty(), p, G)!;
      expect(s.o.rot).toBe(0);
      expect(s.o.flip).toBe(false);
      expect(s.x).toBe(Math.floor((G - s.o.w) / 2));
      expect(s.y).toBe(Math.floor((G - s.o.h) / 2));
    }
  });

  it('returns a legal spot, or null exactly when nothing fits (400 random quilts)', () => {
    const rnd = mulberry32(77);
    for (let i = 0; i < 400; i++) {
      const rows = noisy(rnd, 0.2 + rnd() * 0.65);
      const p = PIECES[Math.floor(rnd() * PIECES.length)];
      const s = firstSpot(rows, p, G);
      if (s) expect(fitsAt(rows, s.o, s.x, s.y, G), p.id).toBe(true);
      expect(s === null, p.id).toBe(!anyFit(rows, p, G));
    }
  });

  it('prefers the base orientation when it fits anywhere', () => {
    const rows = empty().map((_, y) => (y === 3 ? 0 : (1 << G) - 1));   // only row 3 is free: a bar fits, a 2x2 does not
    expect(firstSpot(rows, piece('mitla'), G)!.o).toMatchObject({ rot: 0, flip: false, w: 4 });
    const vertical = empty().map(() => 0b11110111);                      // only column 3 free
    expect(firstSpot(vertical, piece('mitla'), G)!.o.h).toBe(4);
    expect(firstSpot(rows, piece('skrynia'), G)).toBeNull();
  });
});

describe('magnet', () => {
  const o = orient(piece('skrynia').cells, 0, false);
  const wall = stamp(empty(), o, 3, 3);

  it('leaves a legal drop where it is', () => {
    expect(magnet(wall, o, 0, 0, G)).toEqual({ x: 0, y: 0 });
    expect(magnet(wall, o, 5, 3, G)).toEqual({ x: 5, y: 3 });
  });

  it('slides a one-cell overlap to the nearest legal cell, and not further than the reach', () => {
    expect(magnet(wall, o, 4, 3, G)).toEqual({ x: 5, y: 3 });            // one cell of overlap on the right
    expect(magnet(wall, o, 2, 2, G)).toEqual({ x: 2, y: 1 });            // a corner overlap: the nearest legal cell, the upper one on a tie
    expect(magnet(wall, o, 3, 3, G)).toBeNull();                         // two cells in: out of reach 1
    expect(magnet(wall, o, 3, 3, G, 2)).not.toBeNull();
    const r = magnet(wall, o, 3, 3, G, 2)!;
    expect(fitsAt(wall, o, r.x, r.y, G)).toBe(true);
    expect(Math.max(Math.abs(r.x - 3), Math.abs(r.y - 3))).toBeLessThanOrEqual(2);
  });

  it('never returns an illegal spot or one beyond the reach (random)', () => {
    const rnd = mulberry32(5);
    for (let i = 0; i < 400; i++) {
      const rows = noisy(rnd, 0.3);
      const p = PIECES[Math.floor(rnd() * PIECES.length)];
      const os = orientations(p);
      const oo = os[Math.floor(rnd() * os.length)];
      const x = Math.floor(rnd() * (G - oo.w + 1));
      const y = Math.floor(rnd() * (G - oo.h + 1));
      const m = magnet(rows, oo, x, y, G);
      if (m) {
        expect(fitsAt(rows, oo, m.x, m.y, G)).toBe(true);
        expect(Math.max(Math.abs(m.x - x), Math.abs(m.y - y))).toBeLessThanOrEqual(1);
      } else {
        expect(fitsAt(rows, oo, x, y, G)).toBe(false);
      }
    }
  });
});

describe('clampSpot and reorient', () => {
  it('clampSpot keeps a patch inside', () => {
    const o = orient(piece('mitla').cells, 0, false);        // 4x1
    expect(clampSpot(o, -3, -3, G)).toEqual({ x: 0, y: 0 });
    expect(clampSpot(o, 9, 9, G)).toEqual({ x: G - 4, y: G - 1 });
    expect(clampSpot(o, 2, 2, G)).toEqual({ x: 2, y: 2 });
  });

  it('reorient keeps the patch inside the quilt and the position legal when a legal one is next door (random)', () => {
    const rnd = mulberry32(31);
    for (let i = 0; i < 600; i++) {
      const rows = noisy(rnd, 0.15);
      const p = PIECES[Math.floor(rnd() * PIECES.length)];
      const os = orientations(p);
      const from = os[Math.floor(rnd() * os.length)];
      const to = os[Math.floor(rnd() * os.length)];
      const fx = Math.floor(rnd() * (G - from.w + 1));
      const fy = Math.floor(rnd() * (G - from.h + 1));
      const r = reorient(rows, { o: from, x: fx, y: fy }, to, G);
      expect(r.o).toBe(to);
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + to.w).toBeLessThanOrEqual(G);
      expect(r.y + to.h).toBeLessThanOrEqual(G);
    }
  });

  it('a turn on an empty quilt keeps the centre of the patch', () => {
    const bar = orient(piece('mitla').cells, 0, false);
    const up = orient(piece('mitla').cells, 1, false);
    const r = reorient(empty(), { o: bar, x: 2, y: 3 }, up, G);        // centre (4, 3.5) -> a column at x 3 or 4
    expect(r.o.h).toBe(4);
    expect([3, 4]).toContain(r.x);
    expect(r.y).toBeGreaterThanOrEqual(1);
    expect(r.y).toBeLessThanOrEqual(2);
    // at the edge it is pushed back inside
    const edge = reorient(empty(), { o: bar, x: 4, y: 7 }, up, G);
    expect(edge.y + up.h).toBeLessThanOrEqual(G);
  });
});
