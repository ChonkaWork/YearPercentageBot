import type { BoardState, Dir, MapDef } from '../shared/types';
import { CELLS } from './board';
import { buildGraph } from './graph';
import type { Graph } from './graph';

/** enter/exit are sides of `cell`: the side facing the previous cell, the side facing the next cell. */
export interface RouteStep { cell: number; enter: Dir | null; exit: Dir | null; floo?: boolean }

interface Edge { to: number; dir: Dir | -1 }

/** Track adjacency plus Floo edges (each fireplace station <-> depot), floo edges last for ties. */
function routeAdjacency(g: Graph): Edge[][] {
  const adj: Edge[][] = g.adj.map((l) => l.map((e) => ({ to: e.to, dir: e.dir })));
  for (const c of g.flooCells) {
    const s = g.base[c];
    if (s === g.depotNode) continue;
    adj[s].push({ to: g.depotNode, dir: -1 });
    adj[g.depotNode].push({ to: s, dir: -1 });
  }
  return adj;
}

function nodesOfCell(g: Graph, cell: number): number[] {
  if (cell < 0 || cell >= CELLS || g.base[cell] < 0) return [];
  const out: number[] = [];
  for (let i = g.base[cell]; i < g.nodeCount && g.cellOfNode[i] === cell; i++) out.push(i);
  return out;
}

/**
 * Shortest route (in cells) between two cells in the graph of 1.6, Floo edges included. One step per visited node, so a
 * cell appears twice only if the route uses both groups of a dcurve. `from === to` gives a single step.
 */
export function routeBetween(map: MapDef, board: BoardState, from: number, to: number): RouteStep[] | null {
  const g = buildGraph(map, board);
  const starts = nodesOfCell(g, from);
  const targets = new Set(nodesOfCell(g, to));
  if (starts.length === 0 || targets.size === 0) return null;
  const adj = routeAdjacency(g);
  const prev = new Int32Array(g.nodeCount).fill(-2);
  const queue: number[] = [];
  for (const s of starts) { prev[s] = -1; queue.push(s); }
  let end = -1;
  for (let qi = 0; qi < queue.length; qi++) {
    const u = queue[qi];
    if (targets.has(u)) { end = u; break; }
    for (const e of adj[u]) {
      if (prev[e.to] !== -2) continue;
      prev[e.to] = u;
      queue.push(e.to);
    }
  }
  if (end < 0) return null;
  const nodes: number[] = [];
  for (let u = end; u !== -1; u = prev[u]) nodes.push(u);
  nodes.reverse();
  return stepsFromNodes(g, adj, nodes);
}

function edgeBetween(adj: Edge[][], a: number, b: number): Edge {
  const es = adj[a].filter((e) => e.to === b);
  return es.find((e) => e.dir !== -1) ?? es[0];
}

function stepsFromNodes(g: Graph, adj: Edge[][], nodes: number[]): RouteStep[] {
  const steps: RouteStep[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const step: RouteStep = { cell: g.cellOfNode[nodes[i]], enter: null, exit: null };
    if (i > 0) {
      const e = edgeBetween(adj, nodes[i - 1], nodes[i]);
      if (e.dir !== -1) step.enter = edgeBetween(adj, nodes[i], nodes[i - 1]).dir as Dir;
    }
    if (i < nodes.length - 1) {
      const e = edgeBetween(adj, nodes[i], nodes[i + 1]);
      if (e.dir === -1) step.floo = true;
      else step.exit = e.dir as Dir;
    }
    steps.push(step);
  }
  return steps;
}

/**
 * Shortest track cycle (no Floo) through `cell`, as cells in travel order starting at `cell`; first = last.
 * null when the cell lies on no cycle.
 */
export function loopThrough(map: MapDef, board: BoardState, cell: number): number[] | null {
  const g = buildGraph(map, board);
  let best: number[] | null = null;
  for (const s of nodesOfCell(g, cell)) {
    for (const first of g.adj[s]) {
      // shortest path from s to `first.to` that does not use the edge s -> first.to
      const prev = new Int32Array(g.nodeCount).fill(-2);
      prev[s] = -1;
      const queue = [s];
      let found = false;
      for (let qi = 0; qi < queue.length && !found; qi++) {
        const u = queue[qi];
        for (const e of g.adj[u]) {
          if (u === s && e.to === first.to) continue;
          if (prev[e.to] !== -2) continue;
          prev[e.to] = u;
          if (e.to === first.to) { found = true; break; }
          queue.push(e.to);
        }
      }
      if (!found) continue;
      const nodes: number[] = [];
      for (let u = first.to; u !== -1; u = prev[u]) nodes.push(u);
      nodes.reverse(); // s ... first.to
      if (best === null || nodes.length + 1 < best.length) {
        best = [...nodes.map((n) => g.cellOfNode[n]), g.cellOfNode[s]];
      }
    }
  }
  return best;
}
