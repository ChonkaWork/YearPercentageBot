// Longest line of one net (PLAN-V2 2.6). Pure, depth-first with a visited mask and an expansion cap.
import type { Net, Placed2 } from '../shared/types2';
import { neighbour2, opposite, shapeOf } from './board';

export const LONGEST_CAP = 200000;
let lastExpansions = 0;
/** Expansions used by the last `longestLine` call (tests and profiling). */
export function lastLongestExpansions(): number { return lastExpansions; }

/**
 * Cells of the longest line of `net` in travel order; `[]` for none. Consecutive cells touch with same-net exits facing
 * each other, and in every inner cell both used exits belong to one group. Ties: lowest start cell, then the
 * lexicographically lowest cell sequence (DFS visits neighbours by ascending cell and only a strictly longer line wins).
 */
export function longestLine(pieces: Placed2[], net: Net): number[] {
  // per cell: exits[dir] (is there an exit of `net` on that side) and `through[dir]` (other net-exit sides in the same group)
  const has = new Array<boolean>(49 * 4).fill(false);
  const through: number[][] = new Array(49 * 4);
  const cells: number[] = [];
  for (const p of pieces) {
    const sh = shapeOf(p.kind, p.rot, p.flip);
    let any = false;
    for (let d = 0; d < 4; d++) {
      if (sh.facing[d] !== net) continue;
      has[p.cell * 4 + d] = true;
      any = true;
      const outs: number[] = [];
      for (let e = 0; e < 4; e++) if (e !== d && sh.facing[e] === net && sh.groupAt[e] === sh.groupAt[d]) outs.push(e);
      through[p.cell * 4 + d] = outs;
    }
    if (any) cells.push(p.cell);
  }
  cells.sort((a, b) => a - b);
  const total = cells.length;
  let best: number[] = [];
  const visited = new Uint8Array(49);
  const stack: number[] = [];
  let expansions = 0;
  let stop = false;

  // Next cells reachable from `cell` leaving through any of `dirs`, ascending by cell.
  const nextOf = (cell: number, dirs: number[]): number[] => {
    const out: number[] = [];
    for (const d of dirs) {
      const n = neighbour2(cell, d as 0 | 1 | 2 | 3);
      if (n !== null && !visited[n] && has[n * 4 + opposite(d)]) out.push(n);
    }
    return out.sort((a, b) => a - b);
  };
  const dirsOf = (cell: number): number[] => [0, 1, 2, 3].filter((d) => has[cell * 4 + d]);
  const dirTo = (a: number, b: number): number => [0, 1, 2, 3].find((d) => neighbour2(a, d as 0 | 1 | 2 | 3) === b) as number;

  const dfs = (cell: number, entry: number | null): void => {
    if (stop) return;
    expansions++;
    if (stack.length > best.length) { best = stack.slice(); if (best.length === total) { stop = true; return; } }
    if (expansions >= LONGEST_CAP) { stop = true; return; }
    const outs = entry === null ? dirsOf(cell) : through[cell * 4 + entry];
    for (const n of nextOf(cell, outs)) {
      visited[n] = 1; stack.push(n);
      dfs(n, opposite(dirTo(cell, n)));
      stack.pop(); visited[n] = 0;
      if (stop) return;
    }
  };

  for (const s of cells) {
    if (stop) break;
    visited[s] = 1; stack.push(s);
    dfs(s, null);
    stack.pop(); visited[s] = 0;
  }
  lastExpansions = expansions;
  return best;
}
