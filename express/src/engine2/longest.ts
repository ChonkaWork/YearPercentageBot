// Longest line of one net (classic rules). Pure, depth-first with an expansion cap.
//
// The line is a trail over the drawn route segments of one net: it moves between adjacent cells through an end that is joined to a
// matching end of the neighbour, it may cross itself, but no segment (a joined pair of ends) is used twice. Inside a cell it passes
// from one end to another end of the same group (a station does not break it; a bridge or a separate group does). Every passage of a
// cell scores one point, so a cell the line passes through again along other segments (a crossroads) counts again. The two ends of a
// line are part passages: a closed line (it returns to its start cell) joins them into one passage, so a loop of 12 cells scores 12.
import type { Net, Placed2 } from '../shared/types2';
import { neighbour2, opposite, shapeOf } from './board';

export const LONGEST_CAP = 200000;
let lastExpansions = 0;
/** Expansions used by the last `longestLine` call (tests and profiling). */
export function lastLongestExpansions(): number { return lastExpansions; }

/** Direction order of the search: by ascending neighbour cell (north, west, east, south). */
const ORDER = [0, 3, 1, 2] as const;

/**
 * Cells of the longest line of `net` in travel order, a cell appearing once per passage; `[]` for none. Ties: lowest start cell, then
 * the first line found (DFS by ascending neighbour cell, and only a strictly longer line wins). When the cap is hit the best line
 * found so far is returned (deterministic).
 */
export function longestLine(pieces: Placed2[], net: Net, cap: number = LONGEST_CAP): number[] {
  // has[cell*4+d]: the cell has an end of `net` on side d; through[cell*4+d]: the sides of the same group that carry `net` too
  const has = new Uint8Array(49 * 4);
  const through = new Uint8Array(49 * 4);
  const cells: number[] = [];
  for (const p of pieces) {
    const sh = shapeOf(p.kind, p.rot, p.flip);
    let any = false;
    for (let d = 0; d < 4; d++) {
      if (sh.facing[d] !== net) continue;
      has[p.cell * 4 + d] = 1;
      any = true;
      let outs = 0;
      for (let e = 0; e < 4; e++) if (e !== d && sh.facing[e] === net && sh.groupAt[e] === sh.groupAt[d]) outs |= 1 << e;
      through[p.cell * 4 + d] = outs;
    }
    if (any) cells.push(p.cell);
  }
  cells.sort((a, b) => a - b);

  // joined segments: (cell, d) with a matching end on the neighbour
  const joined = new Uint8Array(49 * 4);
  const comp = new Int16Array(49).fill(-1);
  const compEdges: number[] = [];
  for (const c of cells) {
    for (let d = 0; d < 4; d++) {
      if (!has[c * 4 + d]) continue;
      const n = neighbour2(c, d as 0 | 1 | 2 | 3);
      if (n !== null && has[n * 4 + opposite(d)]) joined[c * 4 + d] = 1;
    }
  }
  for (const c of cells) {
    if (comp[c] >= 0) continue;
    const id = compEdges.length;
    let edges = 0;
    const queue = [c];
    comp[c] = id;
    for (let qi = 0; qi < queue.length; qi++) {
      const u = queue[qi];
      for (let d = 0; d < 4; d++) {
        if (!joined[u * 4 + d]) continue;
        edges++;
        const n = neighbour2(u, d as 0 | 1 | 2 | 3) as number;
        if (comp[n] < 0) { comp[n] = id; queue.push(n); }
      }
    }
    compEdges.push(edges / 2);
  }

  const used = new Uint8Array(49 * 4);
  let best: number[] = [];
  let bestScore = 0;
  const stack: number[] = [];
  let expansions = 0;
  let stop = false;
  let usedCount = 0;
  let limit = 0;                         // edges of the start's component

  const dfs = (cell: number, entry: number | null): void => {
    expansions++;
    const score = stack.length - (stack.length > 1 && cell === stack[0] ? 1 : 0);   // a closed line counts its start cell once
    if (score > bestScore) { bestScore = score; best = stack.slice(0, score); }
    if (bestScore === limit + 1) { stop = true; return; }
    if (expansions >= cap) { stop = true; return; }
    if (stack.length + (limit - usedCount) <= bestScore) return;
    const outs = entry === null ? 15 : through[cell * 4 + entry];
    for (const d of ORDER) {
      if (!((outs >> d) & 1) || !joined[cell * 4 + d] || used[cell * 4 + d]) continue;
      const n = neighbour2(cell, d) as number;
      const back = opposite(d);
      used[cell * 4 + d] = 1; used[n * 4 + back] = 1; usedCount++;
      stack.push(n);
      dfs(n, back);
      stack.pop();
      used[cell * 4 + d] = 0; used[n * 4 + back] = 0; usedCount--;
      if (stop) return;
    }
  };

  for (const s of cells) {
    if (expansions >= cap) break;
    limit = compEdges[comp[s]];
    if (limit + 1 <= bestScore) continue;
    stop = false;
    stack.length = 0;
    stack.push(s);
    dfs(s, null);
  }
  lastExpansions = expansions;
  return best;
}
