// Routes of vehicles over a board (PLAN-V2 6.1). Pure; BFS over piece groups.
import type { Dir } from '../shared/types';
import type { Layout2, Net, Placed2, Wire } from '../shared/types2';
import { dirBetween, opposite, shapeOf } from './board';
import type { Comp, Graph } from './graph';
import { buildGraph } from './graph';

export type Endpoint = { slot: number } | { cell: number };
/** enter null on the first step when it starts inside a cell; exit null on the last step when it ends inside a cell. */
export interface Step2 { cell: number; enter: Dir | null; exit: Dir | null; netIn: Wire | null; netOut: Wire | null; station: boolean }
export type EdgeStep2 = Step2 & { edge?: 'in' | 'out' };

interface Bfs { dist: Int32Array; parent: Int32Array; via: Int8Array }

/** `water`: also cross lakes (the reveal wave); vehicles only ever run on rail and road. */
function bfs(gr: Graph, starts: number[], water = false): Bfs {
  const n = gr.nodes.length;
  const dist = new Int32Array(n).fill(-1), parent = new Int32Array(n).fill(-1), via = new Int8Array(n).fill(-1);
  const queue: number[] = [];
  for (const s of starts) if (dist[s] < 0) { dist[s] = 1; queue.push(s); }
  for (let qi = 0; qi < queue.length; qi++) {
    const u = queue[qi];
    for (const e of gr.adj[u]) {
      if (dist[e.to] >= 0 || (!water && (e.net === 'lake' || e.net === 'river'))) continue;
      dist[e.to] = dist[u] + 1; parent[e.to] = u; via[e.to] = e.dir;
      queue.push(e.to);
    }
  }
  return { dist, parent, via };
}

function nodesOfEndpoint(gr: Graph, ep: Endpoint): number[] {
  if ('slot' in ep) {
    const n = ep.slot >= 0 && ep.slot < 12 ? gr.slotNode[ep.slot] : -1;
    return n >= 0 ? [n] : [];
  }
  return [gr.nodeAt[ep.cell * 2], gr.nodeAt[ep.cell * 2 + 1]].filter((x) => x >= 0);
}

function stepsFrom(gr: Graph, layout: Layout2, b: Bfs, end: number, from: Endpoint, to: Endpoint): EdgeStep2[] {
  const chain: number[] = [];
  for (let u = end; u >= 0; u = b.parent[u]) chain.push(u);
  chain.reverse();
  const steps: EdgeStep2[] = [];
  const last = chain.length - 1;
  chain.forEach((id, i) => {
    const nd = gr.nodes[id];
    const prevMove = i > 0 ? b.via[id] : -1;
    const nextMove = i < last ? b.via[chain[i + 1]] : -1;
    const step: EdgeStep2 = { cell: nd.cell, enter: null, exit: null, netIn: null, netOut: null, station: nd.station };
    if (i === 0 && 'slot' in from) {
      const be = layout.exits[from.slot];
      step.enter = be.side; step.netIn = be.net; step.edge = 'in';
    } else if (i > 0) {
      step.enter = opposite(prevMove);
      step.netIn = shapeOf(gr.pieceAt[nd.cell]!.kind, gr.pieceAt[nd.cell]!.rot, gr.pieceAt[nd.cell]!.flip).facing[step.enter];
    }
    if (i === last && 'slot' in to) {
      const be = layout.exits[to.slot];
      step.exit = be.side; step.netOut = be.net; step.edge = 'out';
    } else if (i < last) {
      step.exit = nextMove as Dir;
      const p = gr.pieceAt[nd.cell]!;
      step.netOut = shapeOf(p.kind, p.rot, p.flip).facing[nextMove];
    }
    steps.push(step);
  });
  return steps;
}

/** Shortest in cells, BFS over groups; null when not connected. */
export function routeBetween2(layout: Layout2, pieces: Placed2[], from: Endpoint, to: Endpoint): EdgeStep2[] | null {
  const gr = buildGraph(layout, pieces);
  const starts = nodesOfEndpoint(gr, from), ends = nodesOfEndpoint(gr, to);
  if (starts.length === 0 || ends.length === 0) return null;
  if ('slot' in from && 'slot' in to && from.slot === to.slot) return null;
  const b = bfs(gr, starts);
  let end = -1;
  for (const e of ends) if (b.dist[e] >= 0 && (end < 0 || b.dist[e] < b.dist[end])) end = e;
  return end < 0 ? null : stepsFrom(gr, layout, b, end, from, to);
}

/** Steps along a line of cells in travel order (a `longestLine` result); starts and ends inside the end cells. */
export function lineSteps(pieces: Placed2[], cells: number[], net: Net): Step2[] {
  const at = new Map<number, Placed2>();
  for (const p of pieces) at.set(p.cell, p);
  return cells.map((cell, i) => {
    const p = at.get(cell) as Placed2;
    const sh = shapeOf(p.kind, p.rot, p.flip);
    const enter = i > 0 ? dirBetween(cell, cells[i - 1]) : null;
    const exit = i < cells.length - 1 ? dirBetween(cell, cells[i + 1]) : null;
    const anchor = enter ?? exit ?? ([0, 1, 2, 3] as const).find((d) => sh.facing[d] === net) ?? 0;
    return {
      cell, enter, exit, netIn: enter === null ? null : net, netOut: exit === null ? null : net,
      station: sh.station[sh.groupAt[anchor]] ?? false,
    };
  });
}

/** Route between the two exits of the network that are farthest apart (ties: lowest slots). `[]` for fewer than two exits. */
export function diameterRoute(layout: Layout2, pieces: Placed2[], net: Comp): EdgeStep2[] {
  const gr = buildGraph(layout, pieces);
  let best: { a: number; b: number; d: number } | null = null;
  for (let i = 0; i < net.exits.length; i++) {
    const na = gr.slotNode[net.exits[i]];
    if (na < 0) continue;
    const r = bfs(gr, [na]);
    for (let j = i + 1; j < net.exits.length; j++) {
      const nb = gr.slotNode[net.exits[j]];
      if (nb < 0 || r.dist[nb] < 0) continue;
      if (!best || r.dist[nb] > best.d) best = { a: net.exits[i], b: net.exits[j], d: r.dist[nb] };
    }
  }
  return best ? routeBetween2(layout, pieces, { slot: best.a }, { slot: best.b }) ?? [] : [];
}

/** BFS distance in cells from the network's lowest slot (its cell has `d` 0), ascending by `d`, then cell. */
export function waveOrder(layout: Layout2, pieces: Placed2[], net: Comp): { cell: number; d: number }[] {
  if (net.exits.length === 0) return [];
  const gr = buildGraph(layout, pieces);
  const start = gr.slotNode[net.exits[0]];
  if (start < 0) return [];
  const b = bfs(gr, [start], true);
  const best = new Map<number, number>();
  gr.nodes.forEach((nd, i) => {
    if (b.dist[i] < 0) return;
    const d = b.dist[i] - 1;
    if (!best.has(nd.cell) || (best.get(nd.cell) as number) > d) best.set(nd.cell, d);
  });
  return [...best].map(([cell, d]) => ({ cell, d })).sort((x, y) => x.d - y.d || x.cell - y.cell);
}
