import { describe, expect, it } from 'vitest';
import { GRID } from '../shared/constants';
import { mulberry32 } from '../shared/rng';
import type { MapDef } from '../shared/types';
import { MAPGEN_PARAMS, generateMap, generatePair, mapMetrics, mapRuleViolations, symmetries } from './mapgen';

const man = (a: number, b: number): number => Math.abs((a % GRID) - (b % GRID)) + Math.abs(Math.floor(a / GRID) - Math.floor(b / GRID));
const nbs = (c: number): number[] => {
  const x = c % GRID, y = Math.floor(c / GRID), out: number[] = [];
  if (y > 0) out.push(c - GRID);
  if (x < GRID - 1) out.push(c + 1);
  if (y < GRID - 1) out.push(c + GRID);
  if (x > 0) out.push(c - 1);
  return out;
};
const chars = (m: MapDef): string[] => m.rows.join('').split('');

const maps: MapDef[] = [];
for (let s = 1; s <= 200; s++) {
  const m = generateMap(mulberry32(s * 31 + 7));
  if (m) maps.push(m);
}

describe('generateMap (PLAN 3.1)', () => {
  it('finds a map for every seed', () => {
    expect(maps.length).toBe(200);
  });
  it('rule 1: the depot is at x and y in 1..GRID-2', () => {
    for (const m of maps) {
      expect(m.rows[Math.floor(m.depot / GRID)][m.depot % GRID]).toBe('D');
      expect(m.depot % GRID).toBeGreaterThanOrEqual(1); expect(m.depot % GRID).toBeLessThanOrEqual(GRID - 2);
      expect(Math.floor(m.depot / GRID)).toBeGreaterThanOrEqual(1); expect(Math.floor(m.depot / GRID)).toBeLessThanOrEqual(GRID - 2);
    }
  });
  it('rule 2: 8 stations, two per colour, not adjacent, distances in range', () => {
    for (const m of maps) {
      const ch = chars(m);
      expect(m.stations).toHaveLength(8);
      for (const col of ['r', 'g', 'b', 'y']) {
        const s = m.stations.filter((x) => x.color === col);
        expect(s).toHaveLength(2);
        const d = man(s[0].cell, s[1].cell);
        expect(d).toBeGreaterThanOrEqual(MAPGEN_PARAMS.sameColourMinDist); expect(d).toBeLessThanOrEqual(MAPGEN_PARAMS.sameColourMaxDist);
      }
      for (const s of m.stations) {
        expect(ch[s.cell]).toBe(s.color);
        expect(nbs(s.cell).some((n) => 'rgbyD'.includes(ch[n]))).toBe(false);
        expect(man(s.cell, m.depot)).toBeGreaterThanOrEqual(MAPGEN_PARAMS.stationDepotMinDist);
      }
    }
  });
  it('rule 3: lake and forest are connected blobs away from the depot with a crossable cell', () => {
    for (const m of maps) {
      const ch = chars(m);
      for (const [c, size] of [['~', MAPGEN_PARAMS.lakeCells], ['^', MAPGEN_PARAMS.forestCells]] as const) {
        const cells = ch.map((x, i) => (x === c ? i : -1)).filter((i) => i >= 0);
        expect(cells).toHaveLength(size);
        const seen = new Set([cells[0]]);
        const q = [cells[0]];
        for (let i = 0; i < q.length; i++) for (const n of nbs(q[i])) if (cells.includes(n) && !seen.has(n)) { seen.add(n); q.push(n); }
        expect(seen.size).toBe(size);
        expect(cells.some((x) => nbs(x).includes(m.depot))).toBe(false);
        const open = (n: number): boolean => ch[n] === '.' || 'rgby'.includes(ch[n]);
        const crossable = cells.some((x) => {
          const px = x % GRID, py = Math.floor(x / GRID);
          const at = (cx: number, cy: number): boolean => cx >= 0 && cy >= 0 && cx < GRID && cy < GRID && open(cy * GRID + cx);
          return (at(px, py - 1) && at(px, py + 1)) || (at(px - 1, py) && at(px + 1, py));
        });
        expect(crossable).toBe(true);
      }
    }
  });
  it('rule 4: every station is reachable over plain and station cells', () => {
    for (const m of maps) {
      const ch = chars(m);
      const seen = new Set([m.depot]);
      const q = [m.depot];
      for (let i = 0; i < q.length; i++) for (const n of nbs(q[i])) if (!seen.has(n) && (ch[n] === '.' || 'rgby'.includes(ch[n]))) { seen.add(n); q.push(n); }
      for (const s of m.stations) expect(seen.has(s.cell)).toBe(true);
    }
  });
  it('rule 5: every station has at least 2 plain neighbours', () => {
    for (const m of maps) {
      const ch = chars(m);
      for (const s of m.stations) expect(nbs(s.cell).filter((n) => ch[n] === '.').length).toBeGreaterThanOrEqual(2);
    }
  });
  it('rule 6: Hogwarts is the farthest station and the places are distinct', () => {
    for (const m of maps) {
      const far = [...m.stations].sort((a, b) => man(b.cell, m.depot) - man(a.cell, m.depot) || a.cell - b.cell)[0];
      expect(m.stations.find((s) => s.place === 'hogwarts')!.cell).toBe(far.cell);
      expect(new Set(m.stations.map((s) => s.place)).size).toBe(8);
      expect(mapRuleViolations(m)).toEqual([]);
    }
  });
  it('is deterministic', () => {
    expect(generateMap(mulberry32(99))).toEqual(generateMap(mulberry32(99)));
    expect(generatePair(mulberry32(5))).toEqual(generatePair(mulberry32(5)));
  });
  it('the rule checker rejects broken maps', () => {
    const m = maps[0];
    expect(mapRuleViolations({ ...m, stations: m.stations.slice(1) }).length).toBeGreaterThan(0);
    expect(mapRuleViolations({ ...m, stations: m.stations.map((s) => ({ ...s, place: 'hogsmeade' as const })) }).length).toBeGreaterThan(0);
  });
});

describe('generatePair (PLAN 3.2)', () => {
  it('maps are similar in span and shortcut and differ under all 8 symmetries', () => {
    const rng = mulberry32(2026);
    let n = 0;
    for (let i = 0; i < 40; i++) {
      const p = generatePair(rng);
      if (!p) continue;
      n++;
      const a = mapMetrics(p.a), b = mapMetrics(p.b);
      expect(Math.abs(a.span - b.span)).toBeLessThanOrEqual(2);
      expect(Math.abs(a.shortcut - b.shortcut)).toBeLessThanOrEqual(2);
      for (const s of symmetries(p.b.rows)) expect(s.join('')).not.toBe(p.a.rows.join(''));
      expect(p.a.id).not.toBe(p.b.id);
    }
    expect(n).toBeGreaterThan(30);
  });
  it('symmetries gives 8 distinct variants of an asymmetric grid', () => {
    const rows = ['D......', '.r.....', '.......', '..g....', '.......', '.......', '.......'];
    expect(new Set(symmetries(rows).map((r) => r.join('/'))).size).toBe(8);
  });
});

describe('mapMetrics', () => {
  const mk = (rows: string[], stations: [number, 'r' | 'g' | 'b' | 'y'][]): MapDef => ({
    id: 'm', rows, depot: rows.join('').indexOf('D'),
    stations: stations.map(([cell, color], i) => ({
      cell, color, place: i === 0 ? 'hogwarts' : (['hogsmeade', 'diagon', 'burrow', 'hagrid', 'shack', 'godric', 'gringotts'] as const)[i - 1],
    })),
  });
  it('open map: span is the tree of track cells, no shortcut', () => {
    // four stations, each 3 steps from the depot = 2 track cells each
    const rows = ['...r....', '........', '........', 'r..D..g.', '........', '........', '...g....', '........'];
    expect(mapMetrics(mk(rows, [[3, 'r'], [24, 'r'], [30, 'g'], [51, 'g']]))).toEqual({ span: 8, shortcut: 0 });
  });
  it('a lake wall makes the terrain shortcut visible', () => {
    const open = mk(['........', '........', '........', '.rD..g..', '........', '........', '........', '........'], [[25, 'r'], [29, 'g']]);
    const wall = mk(['........', '........', '...~....', '.rD~.g..', '...~....', '...~....', '........', '........'], [[25, 'r'], [29, 'g']]);
    expect(mapMetrics(open)).toEqual({ span: 2, shortcut: 0 });
    // around the wall the depot needs 7 steps to the green station (6 cells); straight across it is 3 steps (2 cells)
    expect(mapMetrics(wall)).toEqual({ span: 6, shortcut: 4 });
  });
});
