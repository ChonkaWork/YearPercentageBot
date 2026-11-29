import { describe, expect, it } from 'vitest';
import { idx, legalPlacements, newGrid, putTile, scoreGrid } from '../../engine/land';
import type { TileDef } from '../../shared/types';
import { cellProblem, glowCells, optionsFor, otherDir, reducePlacing, selected, type PlaceCtx } from './placing';

const T = (id: string, a: [TileDef['a']['t'], 0 | 1 | 2], b: [TileDef['b']['t'], 0 | 1 | 2]): TileDef =>
  ({ id, value: 1, a: { t: a[0], w: a[1] }, b: { t: b[0], w: b[1] }, rarity: 'common' });

const tiles: Record<string, TileDef> = {
  mix: T('mix', ['bog', 1], ['lake', 0]),
  twin: T('twin', ['wood', 1], ['wood', 1]),
};
const ctx = (grid = newGrid()): PlaceCtx => ({ grid, tileOf: (id) => tiles[id], size: 6 });

describe('optionsFor', () => {
  it('lists the placements that cover the cell, half a first, then half b, in direction order', () => {
    const c = ctx();
    // the hut matches everything: cell (1,0) touches the hut
    const o = optionsFor(c.grid, tiles.mix, { x: 1, y: 0 }, 6);
    expect(o.length).toBeGreaterThan(1);
    const aFirst = o.filter((p) => p.x === 1 && p.y === 0);
    const bFirst = o.filter((p) => !(p.x === 1 && p.y === 0));
    expect(o.slice(0, aFirst.length)).toEqual(aFirst);
    expect(o.slice(aFirst.length)).toEqual(bFirst);
    expect(aFirst.map((p) => p.dir)).toEqual([...aFirst.map((p) => p.dir)].sort());
    // every option is legal and covers the anchor
    const all = legalPlacements(c.grid, tiles.mix, 6);
    for (const p of o) expect(all).toContainEqual(p);
  });

  it('removes physical duplicates of a tile with two identical halves', () => {
    const c = ctx();
    const o = optionsFor(c.grid, tiles.twin, { x: 1, y: 0 }, 6);
    const keys = o.map((p) => [p.x, p.y, p.x + [1, 0, -1, 0][p.dir], p.y + [0, 1, 0, -1][p.dir]].sort().join());
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('is empty for a cell no placement covers', () => {
    expect(optionsFor(newGrid(), tiles.mix, { x: 5, y: 5 }, 6)).toEqual([]);
  });
});

describe('reducePlacing', () => {
  const c = ctx();
  it('select, select again deselects, another tile switches', () => {
    let s = reducePlacing(null, { type: 'select', tile: 'mix' }, c);
    expect(s).toMatchObject({ tile: 'mix', anchor: null });
    expect(reducePlacing(s, { type: 'select', tile: 'twin' }, c)?.tile).toBe('twin');
    s = reducePlacing(s, { type: 'select', tile: 'mix' }, c);
    expect(s).toBeNull();
  });

  it('tap on a glowing cell aims, ghost is option 0; tap on a dead cell changes nothing', () => {
    let s = reducePlacing(null, { type: 'select', tile: 'mix' }, c);
    const dead = reducePlacing(s, { type: 'tap', x: 5, y: 5 }, c);
    expect(dead).toBe(s);
    s = reducePlacing(s, { type: 'tap', x: 1, y: 0 }, c);
    expect(s?.anchor).toEqual({ x: 1, y: 0 });
    expect(s?.index).toBe(0);
    expect(selected(s)).toEqual(s?.options[0]);
  });

  it('rotate cycles through the options and wraps; it never shows an illegal ghost', () => {
    let s = reducePlacing(reducePlacing(null, { type: 'select', tile: 'mix' }, c), { type: 'tap', x: 1, y: 0 }, c)!;
    const n = s.options.length;
    expect(n).toBeGreaterThan(1);
    const seen = new Set<number>();
    for (let i = 0; i < n; i++) { seen.add(s.index); s = reducePlacing(s, { type: 'rotate' }, c)!; }
    expect(seen.size).toBe(n);
    expect(s.index).toBe(0);
    const all = legalPlacements(c.grid, tiles.mix, 6);
    for (const o of s.options) expect(all).toContainEqual(o);
  });

  it('rotate does nothing with a single option', () => {
    const cc: PlaceCtx = { grid: newGrid(), tileOf: (id) => tiles[id], size: 6 };
    const s0 = { tile: 'mix', anchor: { x: 1, y: 0 }, options: [{ x: 1, y: 0, dir: 0 as const }], index: 0 };
    expect(reducePlacing(s0, { type: 'rotate' }, cc)).toBe(s0);
  });

  it('moving the anchor keeps the direction of the other half when possible', () => {
    let s = reducePlacing(reducePlacing(null, { type: 'select', tile: 'mix' }, c), { type: 'tap', x: 1, y: 0 }, c)!;
    s = reducePlacing(s, { type: 'rotate' }, c)!;
    const dir = otherDir(selected(s)!, s.anchor!);
    const moved = reducePlacing(s, { type: 'tap', x: 0, y: 1 }, c)!;
    expect(moved.anchor).toEqual({ x: 0, y: 1 });
    const got = otherDir(selected(moved)!, moved.anchor!);
    const hasSame = moved.options.some((o) => otherDir(o, moved.anchor!) === dir);
    if (hasSame) expect(got).toBe(dir); else expect(moved.index).toBe(0);
  });

  it('undo drops the ghost first, then the selection', () => {
    let s = reducePlacing(reducePlacing(null, { type: 'select', tile: 'mix' }, c), { type: 'tap', x: 1, y: 0 }, c);
    s = reducePlacing(s, { type: 'undo' }, c);
    expect(s).toMatchObject({ tile: 'mix', anchor: null, options: [] });
    expect(reducePlacing(s, { type: 'undo' }, c)).toBeNull();
  });
});

describe('glow and problems', () => {
  it('glowCells covers both cells of every legal placement', () => {
    const g = newGrid();
    const legal = legalPlacements(g, tiles.mix, 6);
    const glow = glowCells(legal);
    expect(glow.has('1,0')).toBe(true);
    expect(glow.has('0,0')).toBe(false);
    expect(glow.has('5,5')).toBe(false);
  });

  it('cellProblem: filled, out of the 6x6 reach, otherwise no match', () => {
    const g = newGrid();
    putTile(g, tiles.twin, { x: 1, y: 0, dir: 0 });
    putTile(g, tiles.twin, { x: 3, y: 0, dir: 0 });
    putTile(g, tiles.twin, { x: 5, y: 0, dir: 0 });   // spans x 0..6, only for the geometry check
    expect(g.t[idx(1, 0)]).not.toBe(0);
    expect(cellProblem(g, 1, 0, 6)).toBe('occupied');
    expect(cellProblem(g, -3, 0, 6)).toBe('too_wide');
    const h = newGrid();
    expect(cellProblem(h, 3, 3, 6)).toBe('no_match');
    expect(scoreGrid(h)).toBe(0);
  });
});
