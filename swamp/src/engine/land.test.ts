import { describe, expect, it } from 'vitest';
import { rng } from '../shared/rng';
import type { Dir, Placement, Terrain, TileDef } from '../shared/types';
import { TILES } from '../content/tiles';
import { canPlace, DX, DY, type Grid, isCosy, legalPlacements, newGrid, OFF, putTile, regionScores, regionsOf, scoreGrid, spotProblem } from './land';

const N: Record<string, Terrain> = { B: 'bog', W: 'wood', M: 'moor', L: 'lake', G: 'grave', H: 'garden' };
/** t('B','W1') = bog without a wisp + wood with one. */
const cell = (s: string): TileDef['a'] => ({ t: N[s[0]], w: (s.length > 1 ? Number(s[1]) : 0) as 0 | 1 | 2 });
const t = (a: string, b: string, id = 'x'): TileDef => ({ id, value: 1, a: cell(a), b: cell(b), rarity: 'common' });
const put = (g: Grid, tile: TileDef, x: number, y: number, dir: Dir): Grid => {
  if (!canPlace(g, tile, { x, y, dir }, 6)) throw new Error(`illegal setup ${x},${y},${dir}: ${spotProblem(g, tile, { x, y, dir }, 6)}`);
  putTile(g, tile, { x, y, dir });
  return g;
};
const free = (g: Grid, tile: TileDef, x: number, y: number, dir: Dir): boolean => canPlace(g, tile, { x, y, dir }, 6);

describe('placement legality', () => {
  it('the hut matches every terrain, by either half', () => {
    for (const k of Object.keys(N)) {
      expect(free(newGrid(), t(k, k), 1, 0, 0)).toBe(true);
      expect(free(newGrid(), t('B', k), 0, 1, 1)).toBe(true);
      expect(free(newGrid(), t(k, 'B'), 0, 1, 1)).toBe(true);
    }
  });
  it('the hut cell is never empty; the off-board and occupied reasons', () => {
    const g = newGrid();
    expect(spotProblem(g, t('B', 'B'), { x: 0, y: 0, dir: 0 }, 6)).toBe('occupied');
    expect(spotProblem(g, t('B', 'B'), { x: -OFF, y: 0, dir: 2 }, 6)).toBe('off_board');
    put(g, t('B', 'B'), 1, 0, 0);
    expect(spotProblem(g, t('B', 'B'), { x: 2, y: 0, dir: 0 }, 6)).toBe('occupied');
  });
  it('matches by half b touching the same terrain', () => {
    const g = put(newGrid(), t('W', 'W'), 1, 0, 0);                 // wood (1,0),(2,0)
    // tile B|W: a=B at (3,1), b=W at (3,0): b touches (2,0) wood on its west side
    expect(free(g, t('B', 'W'), 3, 1, 3)).toBe(true);
    // tile B|L at the same spot: nothing matches (bog and lake next to wood)
    expect(free(g, t('B', 'L'), 3, 1, 3)).toBe(false);
    expect(spotProblem(g, t('B', 'L'), { x: 3, y: 1, dir: 3 }, 6)).toBe('no_match');
  });
  it('the side shared with the own other half does not count', () => {
    const g = newGrid();
    // two bog halves touch each other, but neither touches the hut or another bog
    expect(spotProblem(g, t('B', 'B'), { x: 3, y: 3, dir: 0 }, 6)).toBe('no_match');
    // a lake next to a bog half does not help a bog tile either
    put(g, t('L', 'L'), 1, 0, 0);
    expect(free(g, t('B', 'B'), 3, 1, 0)).toBe(false);
  });
  it('diagonal contact is not enough', () => {
    const g = put(newGrid(), t('W', 'W'), 1, 0, 0);                 // wood (1,0),(2,0)
    // wood tile at (3,1)-(4,1): (3,1) is diagonal to (2,0); (3,1)'s sides: (3,0) empty, (2,1) empty
    expect(free(g, t('W', 'W'), 3, 1, 0)).toBe(false);
    expect(free(g, t('W', 'W'), 3, 0, 1)).toBe(true);               // (3,0) touches (2,0) on its side
  });
  it('the 6x6 limit holds in both axes with the hut off-centre', () => {
    const g = newGrid();
    // build a bog strip east: hut at x=0, cells to x=4, then x=5 is the 6th column
    put(g, t('B', 'B'), 1, 0, 0);
    put(g, t('B', 'B'), 3, 0, 0);                                   // x 0..4
    expect(free(g, t('B', 'B'), 5, 0, 0)).toBe(false);              // x=5..6 -> width 7
    expect(spotProblem(g, t('B', 'B'), { x: 5, y: 0, dir: 0 }, 6)).toBe('too_wide');
    expect(free(g, t('B', 'B'), 5, 0, 1)).toBe(true);               // x=5 is column 6 -> width 6
    expect(free(g, t('B', 'B'), -1, 0, 2)).toBe(false);             // x -2..-1 would stretch to the west
    expect(free(g, t('B', 'B'), -1, 0, 0)).toBe(false);             // (0,0) is the hut: occupied
    // the same limit going west with the hut at the east edge
    const w = newGrid();
    put(w, t('B', 'B'), -1, 0, 2);
    put(w, t('B', 'B'), -3, 0, 2);                                  // x -4..0
    expect(free(w, t('B', 'B'), -5, 0, 1)).toBe(true);              // x=-5: width 6
    expect(spotProblem(w, t('B', 'B'), { x: -5, y: 0, dir: 2 }, 6)).toBe('too_wide');
    // vertical
    const v = newGrid();
    put(v, t('B', 'B'), 0, 1, 1);
    put(v, t('B', 'B'), 0, 3, 1);                                   // y 0..4
    expect(spotProblem(v, t('B', 'B'), { x: 0, y: 5, dir: 1 }, 6)).toBe('too_wide');
    expect(free(v, t('B', 'B'), 0, 5, 0)).toBe(true);
    const u = newGrid();
    put(u, t('B', 'B'), 0, -1, 3);
    put(u, t('B', 'B'), 0, -3, 3);                                  // y -4..0
    expect(spotProblem(u, t('B', 'B'), { x: 0, y: -5, dir: 3 }, 6)).toBe('too_wide');
    expect(free(u, t('B', 'B'), 0, -5, 0)).toBe(true);
  });
  it('legalPlacements equals a brute-force scan (300 random lands) and never lists identical halves twice', () => {
    const rnd = rng(77);
    for (let n = 0; n < 300; n++) {
      const g = newGrid();
      const count = Math.floor(rnd() * 14);
      for (let k = 0; k < count; k++) {
        const tile = TILES[Math.floor(rnd() * TILES.length)];
        const spots = legalPlacements(g, tile, 6);
        if (spots.length) putTile(g, tile, spots[Math.floor(rnd() * spots.length)]);
      }
      const probe = TILES[Math.floor(rnd() * TILES.length)];
      const fast = legalPlacements(g, probe, 6);
      const same = probe.a.t === probe.b.t && probe.a.w === probe.b.w;
      const brute: Placement[] = [];
      for (let y = -OFF; y <= OFF; y++) for (let x = -OFF; x <= OFF; x++) for (let d = 0; d < 4; d++) {
        const p = { x, y, dir: d as Dir };
        if (spotProblem(g, probe, p, 6) === null) brute.push(p);
      }
      const key = (p: Placement): string => `${p.x},${p.y},${p.dir}`;
      if (!same) expect(fast.map(key).sort()).toEqual(brute.map(key).sort());
      else {
        // identical halves: each physical spot once
        const phys = (p: Placement): string => [`${p.x},${p.y}`, `${p.x + DX[p.dir]},${p.y + DY[p.dir]}`].sort().join('|');
        const physFast = fast.map(phys);
        expect(new Set(physFast).size).toBe(physFast.length);
        expect([...new Set(brute.map(phys))].sort()).toEqual(physFast.slice().sort());
      }
    }
  });
});

describe('regions and scoring', () => {
  it('regions do not join through the hut or diagonally', () => {
    const g = newGrid();
    put(g, t('B', 'B'), 1, 0, 0);                                   // bog east of the hut (1,0),(2,0)
    put(g, t('B', 'B'), -1, 0, 2);                                  // bog west (-1,0),(-2,0)
    expect(regionsOf(g)).toHaveLength(2);
    put(g, t('B', 'B'), 0, 1, 1);                                   // bog south of the hut: (0,1),(0,2); touches hut only
    const rs = regionsOf(g);
    expect(rs).toHaveLength(3);                                     // (1,0) is diagonal to (0,1): not joined
    expect(rs.every((r) => r.size === 2)).toBe(true);
  });
  it('scoreGrid on hand-made lands', () => {
    // 1: empty land
    expect(scoreGrid(newGrid())).toBe(0);
    // 2: bog region of 4 cells with 2 wisps = 8, plus a wood pair with 1 wisp = 2
    const a = newGrid();
    put(a, t('B1', 'B'), 1, 0, 0);
    put(a, t('B1', 'B'), 1, 1, 0);
    put(a, t('W1', 'W'), -1, 0, 2);
    expect(scoreGrid(a)).toBe(4 * 2 + 2 * 1);
    // 3: a big region without wisps scores nothing; a lone wisp cell scores 1
    const b = newGrid();
    put(b, t('M', 'M'), 1, 0, 0);
    put(b, t('M', 'M'), 1, 1, 0);
    put(b, t('G1', 'G'), 0, 1, 1);
    expect(scoreGrid(b)).toBe(2);
    const rs = regionScores(b);
    expect(rs).toHaveLength(2);
    expect(rs.find((r) => r.terrain === 'moor')).toMatchObject({ size: 4, wisps: 0, points: 0 });
    expect(rs.find((r) => r.terrain === 'grave')).toMatchObject({ size: 2, wisps: 1, points: 2 });
  });
  it('isCosy needs all 8 cells around the hut', () => {
    const g = newGrid();
    expect(isCosy(g)).toBe(false);
    put(g, t('B', 'B'), 1, -1, 1);          // (1,-1),(1,0)
    put(g, t('B', 'B'), 1, 1, 2);           // (1,1),(0,1)
    put(g, t('B', 'B'), -1, 1, 3);          // (-1,1),(-1,0)
    expect(isCosy(g)).toBe(false);
    put(g, t('B', 'B'), -1, -1, 0);         // (-1,-1),(0,-1)
    expect(isCosy(g)).toBe(true);
  });
});
