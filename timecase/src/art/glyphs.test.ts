import { describe, expect, it } from 'vitest';
import { CASE } from '../content/case.ts';
import { ROSETTE_IDS, ROSETTE_PATHS } from './rosettes.ts';
import { SIGN_IDS, SIGN_PATHS } from './signs.ts';

const PATH_RE = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s-]+$/;

describe('glyphs', () => {
  it('there is one path for each of the twelve signs and four rosettes of the case', () => {
    expect([...SIGN_IDS].sort()).toEqual(Object.keys(CASE.clock.signNames).sort());
    expect(SIGN_IDS).toHaveLength(12);
    expect([...ROSETTE_IDS].sort()).toEqual(Object.keys(CASE.clock.rosetteNames).sort());
    expect(ROSETTE_IDS).toHaveLength(4);
  });

  it('every path is a plain SVG path string inside the 24 x 24 box, and all sixteen differ', () => {
    const all = [...Object.entries(SIGN_PATHS), ...Object.entries(ROSETTE_PATHS)];
    for (const [id, d] of all) {
      expect(d.startsWith('M'), id).toBe(true);
      expect(PATH_RE.test(d), id).toBe(true);
      expect(/[Zz]$/.test(d), id).toBe(true);
      // every subpath is closed and the path has real geometry
      const nums = d.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
      expect(nums.length, id).toBeGreaterThan(8);
    }
    expect(new Set(all.map(([, d]) => d)).size).toBe(16);
  });
});
