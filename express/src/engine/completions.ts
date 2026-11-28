import type { BoardState, Color, MapDef, OrderId } from '../shared/types';
import { hogwartsCell } from './board';
import { analyze } from './graph';
import { orderFulfilled } from './orders';
import { loopThrough, routeBetween } from './routes';

export type Completion =
  | { kind: 'pair'; color: Color; from: number; to: number }
  | { kind: 'order'; order: OrderId; from: number; to: number }
  | { kind: 'loop'; cells: number[] };

const key = (p: { cell: number; kind: string; rot: number }): string => `${p.cell}:${p.kind}:${p.rot}`;

/**
 * What the action that turned `before` into `after` completed (5.4). Order: pairs (r,g,b,y), orders (in `orders` order),
 * then a loop. An order completed by the same action as a pair reuses the pair's from/to (one run, then the fanfare).
 */
export function diffCompletions(
  map: MapDef, before: BoardState, after: BoardState, orders: OrderId[], ordersDone: Partial<Record<OrderId, number>>,
): Completion[] {
  const a0 = analyze(map, before);
  const a1 = analyze(map, after);
  const out: Completion[] = [];
  const depot = map.depot;

  const oldKeys = new Set(before.pieces.map(key));
  const newPieces = after.pieces.filter((p) => !oldKeys.has(key(p)));
  const newFloo = after.floo.filter((c) => !before.floo.includes(c));
  const lastCell = newPieces.length ? newPieces[newPieces.length - 1].cell : newFloo.length ? newFloo[newFloo.length - 1] : depot;

  for (const color of a1.delivering) {
    if (a0.delivering.includes(color)) continue;
    const [s0, s1] = map.stations.filter((s) => s.color === color).map((s) => s.cell);
    const len = (c: number): number => routeBetween(map, after, depot, c)?.length ?? Infinity;
    const l0 = len(s0), l1 = len(s1);
    const [from, to] = l1 < l0 || (l1 === l0 && s1 < s0) ? [s1, s0] : [s0, s1];
    out.push({ kind: 'pair', color, from, to });
  }
  const firstPair = out.find((c) => c.kind === 'pair') as Extract<Completion, { kind: 'pair' }> | undefined;
  const hog = hogwartsCell(map);
  for (const id of orders) {
    if (ordersDone[id] !== undefined) continue;
    if (!orderFulfilled(id, map, after) || orderFulfilled(id, map, before)) continue;
    if (firstPair) out.push({ kind: 'order', order: id, from: firstPair.from, to: firstPair.to });
    else out.push({ kind: 'order', order: id, from: depot, to: id === 'directHogwarts' || id === 'hogwartsLoop' ? hog : lastCell });
  }
  if (a1.cycles > a0.cycles) {
    const candidates = newPieces.map((p) => p.cell);
    if (candidates.length === 0) candidates.push(...after.pieces.map((p) => p.cell));
    for (const c of candidates) {
      const cells = loopThrough(map, after, c);
      if (cells) { out.push({ kind: 'loop', cells }); break; }
    }
  }
  return out;
}
