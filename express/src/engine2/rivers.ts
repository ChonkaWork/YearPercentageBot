// Expansion «Річки»: river systems and the best-river score. Pure.
//
// A river tile has exactly two river ends (a bridge keeps its route in a separate group), so a system of joined rivers is a path or a
// loop. Rivers join only rivers. A free end is an error unless it faces the plain board edge (`routeErrors`).
import { RIVER_EDGE_BONUS } from '../shared/constants2';
import type { Dir } from '../shared/types';
import type { Layout2, Placed2, RiverScore } from '../shared/types2';
import { neighbour2, opposite, shapeOf } from './board';
import { exitAt } from './layout';

export interface RiverSystem {
  /** In travel order; a loop starts at its lowest cell. */
  cells: number[];
  closed: boolean;
  /** The free ends of a path: `edge` is true when the end faces the plain board edge (not an exit). */
  ends: { cell: number; dir: Dir; edge: boolean }[];
  edgeEnds: number;
}

/** Every river system of a board, ordered by lowest cell. */
export function riverSystems(layout: Layout2, pieces: Placed2[]): RiverSystem[] {
  const dirs = new Map<number, Dir[]>();
  for (const p of pieces) {
    const f = shapeOf(p.kind, p.rot, p.flip).facing;
    const ds = ([0, 1, 2, 3] as Dir[]).filter((d) => f[d] === 'river');
    if (ds.length > 0) dirs.set(p.cell, ds);
  }
  const joined = (cell: number, d: Dir): number | null => {
    const nb = neighbour2(cell, d);
    return nb !== null && dirs.get(nb)?.includes(opposite(d)) ? nb : null;
  };
  const seen = new Set<number>();
  const out: RiverSystem[] = [];
  const cellsAsc = [...dirs.keys()].sort((a, b) => a - b);
  // a path is walked from one of its ends first, so look for the free-ended cells before the loops
  const free = (c: number): Dir | null => (dirs.get(c) as Dir[]).find((d) => joined(c, d) === null) ?? null;
  const walk = (start: number, firstOut: Dir): RiverSystem => {
    const cells: number[] = [];
    const ends: RiverSystem['ends'] = [];
    let c = start, outDir = firstOut, guard = 0;
    for (;;) {
      cells.push(c); seen.add(c);
      const n = joined(c, outDir);
      if (n === null) { ends.push({ cell: c, dir: outDir, edge: neighbour2(c, outDir) === null && exitAt(layout, c, outDir) === null }); break; }
      if (n === start || ++guard > 60) return { cells, closed: true, ends: [], edgeEnds: 0 };
      const back = opposite(outDir);
      outDir = (dirs.get(n) as Dir[]).find((d) => d !== back) as Dir;
      c = n;
    }
    return { cells, closed: false, ends, edgeEnds: 0 };
  };
  const finish = (sys: RiverSystem, startFree: { cell: number; dir: Dir } | null): RiverSystem => {
    if (sys.closed || !startFree) return sys;
    sys.ends.unshift({ cell: startFree.cell, dir: startFree.dir, edge: neighbour2(startFree.cell, startFree.dir) === null && exitAt(layout, startFree.cell, startFree.dir) === null });
    sys.edgeEnds = sys.ends.filter((e) => e.edge).length;
    return sys;
  };
  for (const c of cellsAsc) {
    if (seen.has(c)) continue;
    const f = free(c);
    if (f === null) continue;                        // inside a path or a loop: found from an end or later
    // c has a free end: walk away from it through the other exit
    const other = (dirs.get(c) as Dir[]).find((d) => d !== f) as Dir;
    out.push(finish(walk(c, other), { cell: c, dir: f }));
  }
  for (const c of cellsAsc) {
    if (seen.has(c)) continue;
    out.push(walk(c, (dirs.get(c) as Dir[])[0]));    // what is left are loops
  }
  return out.sort((a, b) => Math.min(...a.cells) - Math.min(...b.cells));
}

/**
 * The scoring river: +1 per cell it flows through, +3 when both of its ends reach the plain board edge (a loop has no ends: no bonus).
 * The best one wins; ties go to the lowest cell. No river scores 0.
 */
export function riverScore(layout: Layout2, pieces: Placed2[]): RiverScore {
  let best: RiverScore | null = null;
  for (const s of riverSystems(layout, pieces)) {
    const bonus = !s.closed && s.edgeEnds === 2 ? RIVER_EDGE_BONUS : 0;
    const points = s.cells.length + bonus;
    if (!best || points > best.points) best = { cells: s.cells, closed: s.closed, edgeEnds: s.edgeEnds, bonus, points };
  }
  return best ?? { cells: [], closed: false, edgeEnds: 0, bonus: 0, points: 0 };
}
