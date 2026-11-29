// Which castle windows glow (PLAN-V2 2.6, "Hogwarts windows"): a castle cell is lit when it holds a piece with at least one group in
// a component that touches a board exit. A small local copy of the graph walk so `Board2` needs no engine call (the engine's
// `analyze2` is the reference; callers that have an `Analysis2` pass `litWindows` themselves). Pure.
import { CASTLE_CELLS } from '../../shared/constants2';
import type { Layout2, Placed2 } from '../../shared/types2';
import { exitsOf2 } from '../../engine2/pieces';

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

export function litCastleCells(layout: Layout2, pieces: readonly Placed2[]): number[] {
  const at = new Map<number, Placed2>(pieces.map((p) => [p.cell, p]));
  const groupsOf = new Map<number, ReturnType<typeof exitsOf2>>();
  for (const p of pieces) groupsOf.set(p.cell, exitsOf2(p.kind, p.rot, p.flip));
  const parent = new Map<number, number>();
  const find = (a: number): number => {
    let r = a;
    while ((parent.get(r) ?? r) !== r) r = parent.get(r) as number;
    let c = a;
    while ((parent.get(c) ?? c) !== r) { const n = parent.get(c) as number; parent.set(c, r); c = n; }
    return r;
  };
  const union = (a: number, b: number): void => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  const node = (cell: number, group: number): number => cell * 4 + group;
  const slotNode = (slot: number): number => 1000 + slot;
  for (const p of pieces) {
    const groups = groupsOf.get(p.cell)!;
    groups.forEach((g, gi) => {
      parent.set(node(p.cell, gi), find(node(p.cell, gi)));
      for (const e of g) {
        const nx = (p.cell % 7) + DX[e.dir], ny = Math.floor(p.cell / 7) + DY[e.dir];
        if (nx < 0 || ny < 0 || nx > 6 || ny > 6) continue;
        const n = ny * 7 + nx;
        const other = groupsOf.get(n);
        if (!other) continue;
        other.forEach((h, hi) => {
          if (h.some((x) => x.dir === (e.dir + 2) % 4 && x.net === e.net)) union(node(p.cell, gi), node(n, hi));
        });
      }
    });
  }
  for (const ex of layout.exits) {
    const groups = groupsOf.get(ex.cell);
    if (!groups) continue;
    groups.forEach((g, gi) => { if (g.some((e) => e.dir === ex.side && e.net === ex.net)) union(node(ex.cell, gi), slotNode(ex.slot)); });
  }
  const served = new Set<number>();
  for (const ex of layout.exits) served.add(find(slotNode(ex.slot)));
  const lit: number[] = [];
  for (const c of CASTLE_CELLS) {
    const groups = groupsOf.get(c);
    if (!groups || !at.has(c)) continue;
    if (groups.some((_, gi) => served.has(find(node(c, gi))))) lit.push(c);
  }
  return lit;
}
