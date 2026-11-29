import { describe, expect, it } from 'vitest';
import { pieceOf, RULES } from '../content/pieces';
import { orientations, stamp } from '../engine/geometry';
import { outlinePath } from './outline';
import { dragTo, flipped, orderedCells, pickPiece, reconcilePlacing, rotated, settle, tapAt, type Placing } from './placing';

const empty = () => new Array<number>(RULES.grid).fill(0);
type P = Extract<Placing, { kind: 'piece' }>;
const pick = (rows: number[], id: string): P => pickPiece(rows, pieceOf(id)) as P;

describe('placing', () => {
  it('a fresh pick is legal and near the middle', () => {
    const p = pick(empty(), 'zirka');
    expect(p.legal).toBe(true);
    expect(p.spot.x).toBeGreaterThanOrEqual(2);
  });
  it('drag moves by whole cells and never leaves the quilt', () => {
    const rows = empty();
    const p = pick(rows, 'mitla');
    const d = dragTo(rows, p, p.spot, -20, 30) as P;
    expect(d.spot.x).toBe(0);
    expect(d.spot.y).toBe(8 - p.spot.o.h);
  });
  it('a tap centres the bounding box on the cell', () => {
    const rows = empty();
    const p = pick(rows, 'zirka');
    const t = tapAt(rows, p, 4, 4) as P;
    expect([t.spot.x, t.spot.y]).toEqual([3, 3]);
  });
  it('the magnet pulls a one-cell overlap to a legal cell, and leaves a hopeless one illegal', () => {
    const o = orientations(pieceOf('skrynia'))[0];
    const rows = stamp(empty(), o, 3, 3);
    const p = pick(empty(), 'skrynia');
    const near = { ...p, spot: { o: p.spot.o, x: 4, y: 3 }, legal: false } as P;
    const r = settle(rows, near);
    expect(r.moved).toBe(true);
    expect((r.placing as P).legal).toBe(true);
    const far = { ...p, spot: { o: p.spot.o, x: 3, y: 3 }, legal: false } as P;
    const r2 = settle(rows, far);
    expect(r2.moved).toBe(false);
    expect((r2.placing as P).legal).toBe(false);
  });
  it('rotate and flip change the orientation and stay inside', () => {
    const rows = empty();
    let p = pick(rows, 'serp');
    for (let i = 0; i < 5; i++) {
      p = rotated(rows, p) as P;
      expect(p.spot.x + p.spot.o.w).toBeLessThanOrEqual(8);
      expect(p.spot.y + p.spot.o.h).toBeLessThanOrEqual(8);
    }
    const f = flipped(rows, p) as P;
    expect(f.spot.o.flip).toBe(!p.spot.o.flip);
  });
  it('orderedCells has the same cells as orient', () => {
    const d = pieceOf('kazhan');
    for (const o of orientations(d)) {
      const a = orderedCells(d.cells, o.rot, o.flip).map((c) => c.join()).sort();
      expect(a).toEqual(o.cells.map((c) => c.join()).sort());
    }
  });
  it('reconcile drops a placement when it is no longer my turn and opens the latka mode', () => {
    const v = { phase: 'play', yourTurn: true, pending: 1, offers: [] } as never;
    expect(reconcilePlacing(v, null)).toEqual({ kind: 'latka', x: null, y: null });
    expect(reconcilePlacing({ phase: 'play', yourTurn: false, pending: 0, offers: [] } as never, { kind: 'latka', x: 1, y: 1 })).toBeNull();
    const pl = pick(empty(), 'mitla');
    expect(reconcilePlacing({ phase: 'play', yourTurn: true, pending: 0, offers: [{ piece: 'mitla' }] } as never, pl)).toBe(pl);
    expect(reconcilePlacing({ phase: 'play', yourTurn: true, pending: 0, offers: [{ piece: 'kliuch' }] } as never, pl)).toBeNull();
  });
});

describe('outlinePath', () => {
  it('one closed loop for an L, and the inset one too', () => {
    const cells = pieceOf('kliuka').cells;
    expect((outlinePath(cells).match(/Z/g) ?? []).length).toBe(1);
    expect((outlinePath(cells, 0.1, 0.09).match(/Z/g) ?? []).length).toBe(1);
  });
  it('a single cell and every patch produce a path', () => {
    expect(outlinePath([[0, 0]])).toMatch(/^M/);
    for (const id of ['brama', 'kistka', 'vyla', 'zirka', 'blyskavka']) expect(outlinePath(pieceOf(id).cells).length).toBeGreaterThan(10);
  });
});
