// The model of the private notebook (PLAN-V2 2.9): my own board only, one row per category, never a sum line, ribbons as null
// (they need the opponent's sheet). With `hints` off every value is null and only the rules and the scale remain. Pure.
import { questProgress, scoreBoard, questPoints, TUNING2 } from '../../engine2';
import type { Seat } from '../../shared/types';
import type { Game2State, QuestId } from '../../shared/types2';

export type NbCategory = 'networks' | 'rail' | 'road' | 'castle' | 'quests' | 'loose';
export const NB_CATEGORIES: NbCategory[] = ['networks', 'rail', 'road', 'castle', 'quests', 'loose'];

export type NbItem =
  | { kind: 'network'; exits: number; points: number; cells: number[] }
  | { kind: 'quest'; id: QuestId; round: number | null; points: number | null; progress: number };

export interface NbRow {
  id: NbCategory;
  /** Networks: how many. Lines: cells. Windows: lit. Quests: fulfilled. Loose: ends. Null with hints off. */
  count: number | null;
  /** What the category is worth now: network points, line cells, windows (plus the full bonus), quest points, minus loose ends. */
  points: number | null;
  items: NbItem[];
  /** The counted cells that a tap on the row lights up on the board. */
  highlight: { cells: number[]; tone: 'rail' | 'road' | 'gold' | 'castle' } | null;
}

export interface NotebookModel {
  hints: boolean;
  rows: NbRow[];
  /** Ribbons depend on the opponent's sheet: always null. */
  ribbons: null;
}

export function notebookRows(g: Game2State, seat: Seat, hints: boolean): NotebookModel {
  if (!hints) {
    return {
      hints: false, ribbons: null,
      rows: NB_CATEGORIES.map((id) => ({ id, count: null, points: null, items: [], highlight: null })),
    };
  }
  const pieces = g.players[seat].pieces;
  const b = scoreBoard(g.layout, pieces);
  const qs = questPoints(g, seat);
  const rows: NbRow[] = [
    {
      id: 'networks', count: b.networks.length, points: b.netPoints,
      items: b.networks.map((n) => ({ kind: 'network', exits: n.exits.length, points: n.points, cells: n.cells })),
      highlight: b.networks.length > 0 ? { cells: [...new Set(b.networks.flatMap((n) => n.cells))].sort((x, y) => x - y), tone: 'gold' } : null,
    },
    { id: 'rail', count: b.rail.cells.length, points: b.rail.points, items: [], highlight: b.rail.cells.length > 0 ? { cells: b.rail.cells, tone: 'rail' } : null },
    { id: 'road', count: b.road.cells.length, points: b.road.points, items: [], highlight: b.road.cells.length > 0 ? { cells: b.road.cells, tone: 'road' } : null },
    { id: 'castle', count: b.castle.cells.length, points: b.castle.points, items: [], highlight: b.castle.cells.length > 0 ? { cells: b.castle.cells, tone: 'castle' } : null },
    {
      id: 'quests', count: qs.filter((q) => q.round !== null).length, points: qs.reduce((t, q) => t + q.points, 0),
      items: qs.map((q) => ({ kind: 'quest', id: q.id, round: q.round, points: q.round === null ? null : q.points, progress: questProgress(q.id, g.layout, pieces) })),
      highlight: null,
    },
    {
      id: 'loose', count: b.loose.length, points: -b.loose.length * TUNING2.LOOSE2, items: [],
      highlight: b.loose.length > 0 ? { cells: [...new Set(b.loose.map((l) => l.cell))].sort((x, y) => x - y), tone: 'gold' } : null,
    },
  ];
  return { hints: true, rows, ribbons: null };
}
