import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TERRAINS } from '../shared/types';
import { TILES, TILE_SET, tileOf } from './tiles';

describe('tile set', () => {
  it('has 40 tiles with unique ids and values exactly 1..40', () => {
    expect(TILES).toHaveLength(40);
    expect(new Set(TILES.map((t) => t.id)).size).toBe(40);
    expect(TILES.map((t) => t.value).sort((a, b) => a - b)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
    expect(TILE_SET.id).toBe('mochari-1');
  });
  it('has the cells and wisps per terrain from BALANCE.md', () => {
    const cells: Record<string, number> = {}, wisps: Record<string, number> = {};
    for (const t of TILES) for (const c of [t.a, t.b]) { cells[c.t] = (cells[c.t] ?? 0) + 1; wisps[c.t] = (wisps[c.t] ?? 0) + c.w; }
    expect(cells).toEqual({ bog: 20, wood: 18, moor: 15, lake: 13, grave: 8, garden: 6 });
    expect(wisps).toEqual({ bog: 4, wood: 4, moor: 5, lake: 5, grave: 7, garden: 8 });
    expect(Object.keys(cells).sort()).toEqual([...TERRAINS].sort());
    expect(TILES.reduce((n, t) => n + t.a.w + t.b.w, 0)).toBe(33);
  });
  it('rarity follows the wisp count', () => {
    for (const t of TILES) {
      const w = t.a.w + t.b.w;
      expect(t.rarity).toBe(w === 0 ? 'common' : w === 1 ? 'uncommon' : 'rare');
    }
  });
  it('tileOf finds tiles and throws on unknown ids', () => {
    expect(tileOf('t07').value).toBe(7);
    expect(() => tileOf('nope')).toThrow();
  });
  it('make-tiles.mjs output equals the committed file', async () => {
    const href = pathToFileURL(resolve(__dirname, '../../scripts/make-tiles.mjs')).href;
    const mod = (await import(/* @vite-ignore */ href)) as { build(): unknown };
    expect(mod.build()).toEqual(TILE_SET.tiles);
  });
});
