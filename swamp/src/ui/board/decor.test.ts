import { describe, expect, it } from 'vitest';
import { TERRAINS } from '../../shared/types';
import { TILES } from '../../content/tiles';
import { GLYPHS, decor } from './decor';

describe('decor', () => {
  it('is deterministic for a tile half', () => {
    for (const t of TILES.slice(0, 10)) {
      expect(decor(t.id, 0, t.a.t, t.a.w)).toEqual(decor(t.id, 0, t.a.t, t.a.w));
    }
  });

  it('gives 3 to 5 glyphs of the cell terrain at scale 0.8 to 1.2, never in the wisp corner', () => {
    for (const t of TILES) {
      for (const [half, c] of [[0, t.a], [1, t.b]] as const) {
        const d = decor(t.id, half, c.t, c.w);
        expect(d.glyphs.length).toBeGreaterThanOrEqual(3);
        expect(d.glyphs.length).toBeLessThanOrEqual(5);
        for (const g of d.glyphs) {
          expect(GLYPHS[c.t]).toContain(g.g);
          expect(g.s).toBeGreaterThanOrEqual(0.8);
          expect(g.s).toBeLessThanOrEqual(1.2);
          if (c.w > 0) expect(g.x > 60 && g.y < 30).toBe(false);
        }
      }
    }
  });

  it('every terrain has glyphs', () => {
    for (const t of TERRAINS) expect(GLYPHS[t].length).toBeGreaterThan(2);
  });
});
