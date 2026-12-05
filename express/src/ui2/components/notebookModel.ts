// The model of the private notebook: my own board only, one row per category of the classic scoring, never a sum line. With `hints`
// off every value is null and only the rules and the scale remain. Pure.
import { scoreBoard } from '../../engine2';
import type { Seat } from '../../shared/types';
import type { Game2State } from '../../shared/types2';

export type NbCategory = 'networks' | 'road' | 'rail' | 'centre' | 'errors' | 'river' | 'lake';
export const NB_CATEGORIES: NbCategory[] = ['networks', 'road', 'rail', 'centre', 'errors'];
/** The rows of a game: the five classic ones, with the river and lake rows (before the errors) for the expansions that are on. */
export const nbCategoriesOf = (e: { rivers: boolean; lakes: boolean }): NbCategory[] =>
  ['networks', 'road', 'rail', 'centre', ...(e.rivers ? ['river' as const] : []), ...(e.lakes ? ['lake' as const] : []), 'errors'];

export interface NbItem { exits: number; points: number; cells: number[] }

export interface NbRow {
  id: NbCategory;
  /** Networks: how many. Lines: cell passages. Centre: filled cells. Errors: ends. Null with hints off. */
  count: number | null;
  /** What the category is worth now (errors are negative). */
  points: number | null;
  items: NbItem[];
  /** The counted cells that a tap on the row lights up on the board. */
  highlight: { cells: number[]; tone: 'rail' | 'road' | 'gold' | 'castle' | 'water' } | null;
  /** River: the bonus for both ends at the edge. */
  bonus?: number;
}

export interface NotebookModel {
  hints: boolean;
  rows: NbRow[];
}

const uniq = (cells: number[]): number[] => [...new Set(cells)].sort((x, y) => x - y);

export function notebookRows(g: Game2State, seat: Seat, hints: boolean): NotebookModel {
  if (!hints) {
    return { hints: false, rows: nbCategoriesOf(g.expansions).map((id) => ({ id, count: null, points: null, items: [], highlight: null })) };
  }
  const b = scoreBoard(g.layout, g.players[seat].pieces, g.expansions);
  const rows: NbRow[] = [
    {
      id: 'networks', count: b.networks.length, points: b.netPoints,
      items: b.networks.map((n) => ({ exits: n.exits.length, points: n.points, cells: n.cells })),
      highlight: b.networks.length > 0 ? { cells: uniq(b.networks.flatMap((n) => n.cells)), tone: 'gold' } : null,
    },
    { id: 'road', count: b.road.cells.length, points: b.road.points, items: [], highlight: b.road.cells.length > 0 ? { cells: uniq(b.road.cells), tone: 'road' } : null },
    { id: 'rail', count: b.rail.cells.length, points: b.rail.points, items: [], highlight: b.rail.cells.length > 0 ? { cells: uniq(b.rail.cells), tone: 'rail' } : null },
    { id: 'centre', count: b.centre.cells.length, points: b.centre.points, items: [], highlight: b.centre.cells.length > 0 ? { cells: b.centre.cells.slice(), tone: 'castle' } : null },
    ...(b.river ? [{
      id: 'river' as const, count: b.river.cells.length, points: b.river.points, items: [], bonus: b.river.bonus,
      highlight: b.river.cells.length > 0 ? { cells: uniq(b.river.cells), tone: 'water' as const } : null,
    }] : []),
    ...(b.lake ? [{
      id: 'lake' as const, count: b.lake.cells.length, points: b.lake.points, items: [],
      highlight: b.lake.cells.length > 0 ? { cells: uniq(b.lake.cells), tone: 'water' as const } : null,
    }] : []),
    {
      id: 'errors', count: b.errors.length, points: -b.errors.length, items: [],
      highlight: b.errors.length > 0 ? { cells: uniq(b.errors.map((l) => l.cell)), tone: 'gold' } : null,
    },
  ];
  return { hints: true, rows };
}
