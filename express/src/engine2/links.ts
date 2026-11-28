// Link events between two boards of one player (PLAN-V2 6.1 `diffLinks`). Pure.
import { CASTLE_CELLS } from '../shared/constants2';
import type { Layout2, Placed2 } from '../shared/types2';
import { analyze2 } from './graph';
import { routeBetween2 } from './routes';

export interface Link { slots: [number, number]; via: 'rail' | 'road' | 'mixed' }   // [newly joined exit, nearest exit of the network it joined]
export interface BoardEvents { links: Link[]; castleFull: boolean }

/**
 * Compares `analyze2` before and after. Each new component with at least two exits is split into the parts that were
 * separate before (an exit that had nothing attached is a part of its own). The smallest part (ties: lowest slot) is the
 * newly joined side; one link goes from its lowest slot to the nearest exit of the rest (routeBetween2 length, ties: lowest
 * slot). A piece that merges three parts yields two links; never more than two.
 */
export function diffLinks(layout: Layout2, before: Placed2[], after: Placed2[]): BoardEvents {
  const a0 = analyze2(layout, before), a1 = analyze2(layout, after);
  const links: Link[] = [];
  a1.comps.forEach((comp) => {
    if (comp.exits.length < 2) return;
    const parts = new Map<number, number[]>();
    for (const s of comp.exits) {
      const key = a0.exitComp[s] >= 0 ? a0.exitComp[s] : -1 - s;
      parts.set(key, [...(parts.get(key) ?? []), s]);
    }
    if (parts.size < 2) return;
    // smallest part first; among equals an exit that had nothing attached before is the newly joined one, then the lowest slot
    const fresh = (part: number[]): number => (a0.exitComp[part[0]] < 0 ? 0 : 1);
    const ordered = [...parts.values()].sort((x, y) => x.length - y.length || fresh(x) - fresh(y) || x[0] - y[0]);
    ordered.slice(0, -1).forEach((part) => {
      const src = part[0];
      let best: { slot: number; len: number; via: Link['via'] } | null = null;
      for (const t of comp.exits) {
        if (part.includes(t)) continue;
        const r = routeBetween2(layout, after, { slot: src }, { slot: t });
        if (!r) continue;
        if (!best || r.length < best.len || (r.length === best.len && t < best.slot)) {
          const nets = new Set<string>();
          for (const st of r) { if (st.netIn) nets.add(st.netIn); if (st.netOut) nets.add(st.netOut); }
          best = { slot: t, len: r.length, via: nets.size > 1 ? 'mixed' : nets.has('rail') ? 'rail' : 'road' };
        }
      }
      if (best) links.push({ slots: [src, best.slot], via: best.via });
    });
  });
  links.sort((x, y) => x.slots[0] - y.slots[0]);
  const full = (lit: number[]): boolean => lit.length === CASTLE_CELLS.length;
  return { links: links.slice(0, 2), castleFull: full(a1.lit) && !full(a0.lit) };
}
