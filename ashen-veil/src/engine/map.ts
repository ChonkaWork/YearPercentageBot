/**
 * Branching map generation. Two acts of paths that converge on a Warden boss
 * (mid-run) and the final boss. Paths never cross.
 */
import { BALANCE } from './balance';
import { nextFloat, randInt, shuffleInPlace, weightedPick, type RngHolder } from './rng';
import type { MapData, MapNode, NodeType } from './types';

const nodeId = (row: number, col: number) => `r${row}c${col}`;

interface Segment {
  start: number;
  end: number; // inclusive
}

function walkSegment(h: RngHolder, seg: Segment, cols: number, paths: number, edges: Map<string, Set<string>>, nodes: Set<string>): void {
  const starts: number[] = [];
  for (let p = 0; p < paths; p++) {
    let col = randInt(h, 0, cols - 1);
    if (p < 2) {
      // First two paths start in distinct columns to guarantee an early branch.
      let guard = 0;
      while (starts.includes(col) && guard++ < 20) col = randInt(h, 0, cols - 1);
    }
    starts.push(col);
    nodes.add(nodeId(seg.start, col));
    for (let r = seg.start; r < seg.end; r++) {
      const candidates = shuffleInPlace(h, [col - 1, col, col + 1].filter((c) => c >= 0 && c < cols));
      let next = col;
      for (const nc of candidates) {
        const crossesRight = nc === col + 1 && edges.get(nodeId(r, col + 1))?.has(nodeId(r + 1, col));
        const crossesLeft = nc === col - 1 && edges.get(nodeId(r, col - 1))?.has(nodeId(r + 1, col));
        if (!crossesRight && !crossesLeft) {
          next = nc;
          break;
        }
      }
      const from = nodeId(r, col);
      const to = nodeId(r + 1, next);
      if (!edges.has(from)) edges.set(from, new Set());
      edges.get(from)!.add(to);
      nodes.add(to);
      col = next;
    }
  }
}

export function generateMap(h: RngHolder): MapData {
  const cols = BALANCE.map.cols;
  const actOne: Segment = { start: 0, end: BALANCE.map.actOneRows - 1 };
  const wardenRow = actOne.end + 1;
  const actTwo: Segment = { start: wardenRow + 1, end: wardenRow + BALANCE.map.actTwoRows };
  const finalRow = actTwo.end + 1;
  const bossCol = Math.floor(cols / 2);

  const edges = new Map<string, Set<string>>();
  const ids = new Set<string>();
  walkSegment(h, actOne, cols, BALANCE.map.pathsPerAct, edges, ids);
  walkSegment(h, actTwo, cols, BALANCE.map.pathsPerAct, edges, ids);

  const nodes: Record<string, MapNode> = {};
  const make = (row: number, col: number): MapNode => ({
    id: nodeId(row, col),
    row,
    col,
    x: Math.min(0.96, Math.max(0.04, (col + 0.5) / cols + (nextFloat(h) - 0.5) * 0.06)),
    y: row / finalRow,
    type: 'combat',
    next: [],
  });
  for (const id of ids) {
    const m = /^r(\d+)c(\d+)$/.exec(id)!;
    nodes[id] = make(Number(m[1]), Number(m[2]));
  }
  for (const [from, tos] of edges) nodes[from].next = [...tos].sort();

  const warden = make(wardenRow, bossCol);
  warden.x = 0.5;
  warden.type = 'boss';
  const final = make(finalRow, bossCol);
  final.x = 0.5;
  final.type = 'boss';
  nodes[warden.id] = warden;
  nodes[final.id] = final;
  for (const n of Object.values(nodes)) {
    if (n.row === actOne.end) n.next = [warden.id];
    if (n.row === actTwo.end) n.next = [final.id];
  }
  warden.next = Object.values(nodes)
    .filter((n) => n.row === actTwo.start)
    .map((n) => n.id)
    .sort();

  assignTypes(h, nodes, actOne, actTwo);
  return { rows: finalRow + 1, cols, nodes, wardenRow, finalRow };
}

function parentsOf(nodes: Record<string, MapNode>): Map<string, MapNode[]> {
  const parents = new Map<string, MapNode[]>();
  for (const n of Object.values(nodes)) {
    for (const c of n.next) {
      if (!parents.has(c)) parents.set(c, []);
      parents.get(c)!.push(n);
    }
  }
  return parents;
}

const NO_REPEAT: NodeType[] = ['elite', 'rest', 'shop', 'treasure'];

function assignTypes(h: RngHolder, nodes: Record<string, MapNode>, actOne: Segment, actTwo: Segment): void {
  const parents = parentsOf(nodes);
  const byRow = (r: number) => Object.values(nodes).filter((n) => n.row === r && n.type !== 'boss');

  for (const seg of [actOne, actTwo]) {
    for (let r = seg.start; r <= seg.end; r++) {
      const rel = r - seg.start;
      for (const n of byRow(r)) {
        if (rel === 0) n.type = 'combat';
        else if (r === seg.end) n.type = 'rest';
        else {
          const weights: { item: NodeType; weight: number }[] = [
            { item: 'combat', weight: 44 },
            { item: 'event', weight: 24 },
            { item: 'elite', weight: rel >= 2 ? 14 : 0 },
            { item: 'shop', weight: rel >= 2 ? 9 : 0 },
            { item: 'rest', weight: rel >= 3 && r < seg.end - 1 ? 7 : 0 },
            { item: 'treasure', weight: rel >= 2 ? 5 : 0 },
          ];
          const parentTypes = (parents.get(n.id) ?? []).map((p) => p.type);
          let chosen: NodeType = 'combat';
          for (let attempt = 0; attempt < 8; attempt++) {
            chosen = weightedPick(h, weights);
            if (NO_REPEAT.includes(chosen) && parentTypes.includes(chosen)) continue;
            break;
          }
          if (NO_REPEAT.includes(chosen) && parentTypes.includes(chosen)) chosen = 'combat';
          n.type = chosen;
        }
      }
    }
    ensureType(h, nodes, parents, seg, 'elite', 2);
    ensureType(h, nodes, parents, seg, 'shop', 2);
    ensureType(h, nodes, parents, seg, 'event', 1);
  }
}

/** Guarantee at least one node of `type` in the segment (converting a combat node). */
function ensureType(
  h: RngHolder,
  nodes: Record<string, MapNode>,
  parents: Map<string, MapNode[]>,
  seg: Segment,
  type: NodeType,
  minRel: number,
): void {
  const inSeg = Object.values(nodes).filter((n) => n.row >= seg.start && n.row <= seg.end && n.type !== 'boss');
  if (inSeg.some((n) => n.type === type)) return;
  const candidates = inSeg.filter(
    (n) =>
      n.type === 'combat' &&
      n.row - seg.start >= minRel &&
      n.row < seg.end &&
      !(parents.get(n.id) ?? []).some((p) => p.type === type) &&
      !n.next.some((c) => nodes[c]?.type === type),
  );
  if (candidates.length === 0) return;
  candidates.sort((a, b) => a.id.localeCompare(b.id));
  candidates[Math.floor(nextFloat(h) * candidates.length)].type = type;
}

export function startNodes(map: MapData): MapNode[] {
  return Object.values(map.nodes)
    .filter((n) => n.row === 0)
    .sort((a, b) => a.col - b.col);
}
