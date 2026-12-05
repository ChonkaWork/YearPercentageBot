// Networks, components and route errors (classic rules). Pure.
import type { Dir } from '../shared/types';
import type { Exit2, Layout2, Net, Placed2, Wire } from '../shared/types2';
import { neighbour2, opposite, shapeOf } from './board';
import { exitAt } from './layout';

export interface Comp { exits: number[]; cells: number[] }          // slots ascending; cells ascending, each cell once
export interface Analysis2 {
  comps: Comp[];
  compOf(cell: number, group: number): number;
  networks: Comp[];                    // comps with >= 2 exits, most exits first, then lowest slot
  exitComp: number[];                  // per slot: comp index, or -1 when nothing is attached
}

/** One node per piece group (that has an exit of the analysed nets). Ids ascend with cell, then group. */
export interface GNode { id: number; cell: number; g: number; exits: Exit2[]; station: boolean }
export interface GEdge { to: number; dir: Dir; net: Wire }
export interface Graph {
  nodes: GNode[];
  adj: GEdge[][];                      // sorted by dir
  nodeAt: Int32Array;                  // cell * 2 + group -> node id or -1
  slotNode: Int32Array;                // slot -> node id or -1
  pieceAt: (Placed2 | null)[];
  edges: number;
}

/** Group graph of a board; `only` keeps just the exits of one net. */
export function buildGraph(layout: Layout2, pieces: Placed2[], only?: Net): Graph {
  const pieceAt: (Placed2 | null)[] = new Array(49).fill(null);
  for (const p of pieces) pieceAt[p.cell] = p;
  const nodes: GNode[] = [];
  const nodeAt = new Int32Array(98).fill(-1);
  for (let cell = 0; cell < 49; cell++) {
    const p = pieceAt[cell];
    if (!p) continue;
    const sh = shapeOf(p.kind, p.rot, p.flip);
    sh.groups.forEach((grp, g) => {
      const exits = only ? grp.filter((e) => e.net === only) : grp.slice();
      if (exits.length === 0) return;
      nodeAt[cell * 2 + g] = nodes.length;
      nodes.push({ id: nodes.length, cell, g, exits, station: sh.station[g] });
    });
  }
  const adj: GEdge[][] = nodes.map(() => []);
  let half = 0;
  for (const nd of nodes) {
    for (const e of nd.exits.slice().sort((a, b) => a.dir - b.dir)) {
      const nb = neighbour2(nd.cell, e.dir);
      if (nb === null) continue;
      const np = pieceAt[nb];
      if (!np) continue;
      const nsh = shapeOf(np.kind, np.rot, np.flip);
      const back = opposite(e.dir);
      if (nsh.facing[back] !== e.net) continue;
      const to = nodeAt[nb * 2 + nsh.groupAt[back]];
      if (to < 0) continue;
      adj[nd.id].push({ to, dir: e.dir, net: e.net });
      half++;
    }
  }
  const slotNode = new Int32Array(12).fill(-1);
  layout.exits.forEach((be, s) => {
    const p = pieceAt[be.cell];
    if (!p || (only && be.net !== only)) return;
    const sh = shapeOf(p.kind, p.rot, p.flip);
    if (sh.facing[be.side] === be.net) slotNode[s] = nodeAt[be.cell * 2 + sh.groupAt[be.side]];
  });
  return { nodes, adj, nodeAt, slotNode, pieceAt, edges: half / 2 };
}

/** `only`: analyse the rail-only or road-only graph. */
export function analyze2(layout: Layout2, pieces: Placed2[], opts?: { only?: Net }): Analysis2 {
  const gr = buildGraph(layout, pieces, opts?.only);
  const n = gr.nodes.length;
  const parent = Int32Array.from({ length: n }, (_, i) => i);
  const find = (a: number): number => {
    while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; }
    return a;
  };
  for (let i = 0; i < n; i++) for (const e of gr.adj[i]) { const a = find(i), b = find(e.to); if (a !== b) parent[Math.max(a, b)] = Math.min(a, b); }
  const compIdx = new Int32Array(n).fill(-1);
  const comps: Comp[] = [];
  const nodeComp = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const r = find(i);
    if (compIdx[r] < 0) { compIdx[r] = comps.length; comps.push({ exits: [], cells: [] }); }
    const c = comps[compIdx[r]];
    nodeComp[i] = compIdx[r];
    if (!c.cells.includes(gr.nodes[i].cell)) c.cells.push(gr.nodes[i].cell);
  }
  const exitComp: number[] = [];
  for (let s = 0; s < 12; s++) {
    const nd = gr.slotNode[s];
    if (nd < 0) { exitComp.push(-1); continue; }
    exitComp.push(nodeComp[nd]);
    comps[nodeComp[nd]].exits.push(s);
  }
  for (const c of comps) c.cells.sort((a, b) => a - b);   // exits were pushed in slot order
  const networks = comps.filter((c) => c.exits.length >= 2)
    .sort((a, b) => b.exits.length - a.exits.length || a.exits[0] - b.exits[0]);
  return {
    comps,
    compOf: (cell, group) => (cell < 0 || cell > 48 || group < 0 || group > 1 ? -1 : gr.nodeAt[cell * 2 + group] < 0 ? -1 : nodeComp[gr.nodeAt[cell * 2 + group]]),
    networks, exitComp,
  };
}

/**
 * Route ends that count as errors: an end joins nothing and does not face the plain map edge. An end faces the board edge at a
 * non-exit position: fine. At an exit of its own net: joined. At an exit of the other net: an error. An end facing an empty cell, a blank
 * side or an end of the other net is an error. Expansions: a river end counts the same way, except that it never joins an exit (an end
 * facing an exit is an error); a lake water side is never an error. Sorted by cell, then direction.
 */
export function routeErrors(layout: Layout2, pieces: Placed2[]): { cell: number; dir: Dir }[] {
  const at: (Placed2 | null)[] = new Array(49).fill(null);
  for (const p of pieces) at[p.cell] = p;
  const out: { cell: number; dir: Dir }[] = [];
  for (const p of pieces) {
    const facing = shapeOf(p.kind, p.rot, p.flip).facing;
    for (let d = 0; d < 4; d++) {
      const net = facing[d];
      if (net === null || net === 'lake') continue;
      const nb = neighbour2(p.cell, d as Dir);
      if (nb === null) {
        const be = exitAt(layout, p.cell, d as Dir);
        if (be && be.net !== net) out.push({ cell: p.cell, dir: d as Dir });
        continue;
      }
      const np = at[nb];
      if (!np || shapeOf(np.kind, np.rot, np.flip).facing[opposite(d)] !== net) out.push({ cell: p.cell, dir: d as Dir });
    }
  }
  return out.sort((a, b) => a.cell - b.cell || a.dir - b.dir);
}
