// Expansion «Озера»: lake regions, the water auto-fill and the smallest-lake score. Pure.
import type { Dir } from '../shared/types';
import type { LakeScore, Placed2 } from '../shared/types2';
import { neighbour2, opposite, shapeOf } from './board';

const waterSides = (p: Placed2): boolean[] => {
  const f = shapeOf(p.kind, p.rot, p.flip).facing;
  return [f[0] === 'lake', f[1] === 'lake', f[2] === 'lake', f[3] === 'lake'];
};

/** True when the piece has water on at least one side (a lake shape, a pier or a filled cell). */
export function hasWater(p: Placed2): boolean {
  const f = shapeOf(p.kind, p.rot, p.flip).facing;
  return f[0] === 'lake' || f[1] === 'lake' || f[2] === 'lake' || f[3] === 'lake';
}

/**
 * The water auto-fill: an empty cell with free water sides of lake cells on 3 of its sides is at once filled with water (water on all
 * 4 sides, kind `lakeF`), and a filled cell can make the next one qualify, so it repeats until nothing changes. The result is a
 * function of the other pieces only: every `lakeF` of `pieces` is dropped and the closure is recomputed. A cell that was already filled
 * keeps its `round`; a new one gets `round`. Order: the other pieces as they were, then the filled cells by cell number.
 */
export function withAutoFill(pieces: Placed2[], round: number): Placed2[] {
  const base: Placed2[] = [], before = new Map<number, number>();
  for (const p of pieces) { if (p.kind === 'lakeF') before.set(p.cell, p.round); else base.push(p); }
  if (!base.some(hasWater)) return base;
  const water = new Uint8Array(49 * 4);          // water[cell*4+d]: the cell has a water side d
  const filled = new Uint8Array(49);
  for (const p of base) {
    filled[p.cell] = 1;
    const w = waterSides(p);
    for (let d = 0; d < 4; d++) if (w[d]) water[p.cell * 4 + d] = 1;
  }
  const fills: Placed2[] = [];
  for (let changed = true; changed;) {
    changed = false;
    for (let c = 0; c < 49; c++) {
      if (filled[c]) continue;
      let n = 0;
      for (let d = 0; d < 4; d++) {
        const nb = neighbour2(c, d as Dir);
        if (nb !== null && water[nb * 4 + opposite(d)]) n++;
      }
      if (n < 3) continue;
      filled[c] = 1;
      for (let d = 0; d < 4; d++) water[c * 4 + d] = 1;
      fills.push({ cell: c, kind: 'lakeF', rot: 0, flip: false, round: before.get(c) ?? round });
      changed = true;
    }
  }
  fills.sort((a, b) => a.cell - b.cell);
  return fills.length === 0 ? base : [...base, ...fills];
}

/** Lakes: groups of water cells joined where water sides face each other. Each region lists its cells ascending; regions by lowest cell. */
export function lakeRegions(pieces: Placed2[]): number[][] {
  const at = new Map<number, Placed2>();
  for (const p of pieces) if (hasWater(p)) at.set(p.cell, p);
  const parent = new Map<number, number>();
  const find = (a: number): number => {
    let r = a;
    while (parent.get(r) !== r) r = parent.get(r) as number;
    for (let x = a; x !== r;) { const nx = parent.get(x) as number; parent.set(x, r); x = nx; }
    return r;
  };
  for (const c of at.keys()) parent.set(c, c);
  for (const [c, p] of at) {
    const w = waterSides(p);
    for (const d of [1, 2] as const) {                         // east and south cover every pair once
      if (!w[d]) continue;
      const nb = neighbour2(c, d);
      const q = nb === null ? undefined : at.get(nb);
      if (!q || !waterSides(q)[opposite(d)]) continue;
      const a = find(c), b = find(nb as number);
      if (a !== b) parent.set(Math.max(a, b), Math.min(a, b));
    }
  }
  const groups = new Map<number, number[]>();
  for (const c of [...at.keys()].sort((a, b) => a - b)) {
    const r = find(c);
    groups.set(r, [...(groups.get(r) ?? []), c]);
  }
  return [...groups.values()].sort((a, b) => a[0] - b[0]);
}

/** +1 per cell of the smallest lake (pier cells and filled cells count); no lake scores 0. */
export function lakeScore(pieces: Placed2[]): LakeScore {
  const regions = lakeRegions(pieces);
  if (regions.length === 0) return { cells: [], regions: [], points: 0 };
  let small = regions[0];
  for (const r of regions) if (r.length < small.length) small = r;
  return { cells: small.slice(), regions: regions.map((r) => r.length).sort((a, b) => a - b), points: small.length };
}
