// The outline of a union of grid cells as one path with rounded corners, optionally inset (for the stitch line). Pure, in cell units.
import type { Cell } from '../shared/types';

type V = [number, number];

function loops(cells: readonly Cell[]): V[][] {
  // clockwise (screen) edges of every cell; an edge shared with a neighbour cancels out
  const edges = new Map<string, [V, V]>();
  const add = (a: V, b: V): void => {
    const rev = b.join(',') + '>' + a.join(',');
    if (edges.has(rev)) edges.delete(rev); else edges.set(a.join(',') + '>' + b.join(','), [a, b]);
  };
  for (const [x, y] of cells) {
    add([x, y], [x + 1, y]); add([x + 1, y], [x + 1, y + 1]); add([x + 1, y + 1], [x, y + 1]); add([x, y + 1], [x, y]);
  }
  const out = new Map<string, [V, V][]>();
  for (const e of edges.values()) { const k = e[0].join(','); (out.get(k) ?? out.set(k, []).get(k)!).push(e); }
  const used = new Set<[V, V]>();
  const res: V[][] = [];
  for (const start of edges.values()) {
    if (used.has(start)) continue;
    const loop: V[] = [];
    let e: [V, V] | undefined = start;
    while (e && !used.has(e)) {
      used.add(e);
      loop.push(e[0]);
      const next: [V, V][] = (out.get(e[1].join(',')) ?? []).filter((n) => !used.has(n));
      if (next.length > 1) {
        // a pinch point: prefer the right turn so that the two touching cells stay separate loops
        const d: V = [e[1][0] - e[0][0], e[1][1] - e[0][1]];
        next.sort((p, q) => turn(d, q) - turn(d, p));
      }
      e = next[0];
    }
    res.push(loop);
  }
  return res;
}

function turn(d: V, e: [V, V]): number {
  const n: V = [e[1][0] - e[0][0], e[1][1] - e[0][1]];
  return d[0] * n[1] - d[1] * n[0];       // negative: left, positive: right (y down)
}

const f = (n: number): string => String(Math.round(n * 1000) / 1000);

/** SVG path data. `inset` pulls the outline inwards, `radius` rounds the corners (both in cell units). */
export function outlinePath(cells: readonly Cell[], inset = 0, radius = 0.18): string {
  let d = '';
  for (const loop of loops(cells)) {
    // keep only the turning vertices
    const pts = loop.filter((p, i) => {
      const a = loop[(i + loop.length - 1) % loop.length];
      const b = loop[(i + 1) % loop.length];
      return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) !== 0;
    });
    const n = pts.length;
    if (n < 3) continue;
    const dir = (a: V, b: V): V => { const dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
    const moved = pts.map((p, i) => {
      const di = dir(pts[(i + n - 1) % n], p);
      const dn = dir(p, pts[(i + 1) % n]);
      // right-hand normal of a direction (screen coordinates): (-dy, dx); the inside is on the right of a clockwise loop
      return [p[0] + inset * (-di[1] - dn[1]), p[1] + inset * (di[0] + dn[0])] as V;
    });
    const r = Math.max(0.02, radius);
    pts.forEach((_, i) => {
      const p = moved[i];
      const a = moved[(i + n - 1) % n];
      const b = moved[(i + 1) % n];
      const di = dir(a, p);
      const dn = dir(p, b);
      const rr = Math.min(r, Math.hypot(p[0] - a[0], p[1] - a[1]) / 2, Math.hypot(b[0] - p[0], b[1] - p[1]) / 2);
      const p1: V = [p[0] - di[0] * rr, p[1] - di[1] * rr];
      const p2: V = [p[0] + dn[0] * rr, p[1] + dn[1] * rr];
      d += (i === 0 ? 'M' : 'L') + f(p1[0]) + ' ' + f(p1[1]) + 'Q' + f(p[0]) + ' ' + f(p[1]) + ' ' + f(p2[0]) + ' ' + f(p2[1]);
    });
    d += 'Z';
  }
  return d;
}
