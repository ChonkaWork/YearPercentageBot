import { GRID } from '../shared/constants';
import type { BoardState, Dir, MapDef, PlacedPiece, StationDef, Terrain } from '../shared/types';

export interface CellInfo {
  terrain: Terrain;
  station: StationDef | null;
  depot: boolean;
  willow: boolean;
  piece: PlacedPiece | null;
  floo: boolean;
}

export const CELLS = GRID * GRID;

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

/** Neighbouring cell in direction d, or null off the board. */
export function neighbour(cell: number, d: Dir): number | null {
  const x = (cell % GRID) + DX[d];
  const y = Math.floor(cell / GRID) + DY[d];
  if (x < 0 || y < 0 || x >= GRID || y >= GRID) return null;
  return y * GRID + x;
}

export function emptyBoard(): BoardState {
  return { pieces: [], floo: [], willows: [] };
}

/** Immutable per-map lookup tables (cached by map identity). */
export interface MapIndex {
  terrain: Terrain[];
  station: (StationDef | null)[];
  depot: number;
}
const MAP_CACHE = new WeakMap<MapDef, MapIndex>();
export function mapIndex(map: MapDef): MapIndex {
  let m = MAP_CACHE.get(map);
  if (m) return m;
  const terrain: Terrain[] = [];
  const station: (StationDef | null)[] = new Array(CELLS).fill(null);
  for (let c = 0; c < CELLS; c++) {
    const ch = map.rows[Math.floor(c / GRID)]?.[c % GRID] ?? '.';
    terrain.push(ch === '~' ? 'lake' : ch === '^' ? 'forest' : 'plain');
  }
  for (const s of map.stations) station[s.cell] = s;
  m = { terrain, station, depot: map.depot };
  MAP_CACHE.set(map, m);
  return m;
}

/** Piece per cell for quick lookups. */
export function pieceGrid(board: BoardState): (PlacedPiece | null)[] {
  const g: (PlacedPiece | null)[] = new Array(CELLS).fill(null);
  for (const p of board.pieces) g[p.cell] = p;
  return g;
}

export function cellInfo(map: MapDef, board: BoardState, cell: number): CellInfo {
  const mi = mapIndex(map);
  let piece: PlacedPiece | null = null;
  for (const p of board.pieces) if (p.cell === cell) { piece = p; break; }
  return {
    terrain: mi.terrain[cell] ?? 'plain',
    station: mi.station[cell] ?? null,
    depot: mi.depot === cell,
    willow: board.willows.includes(cell),
    piece,
    floo: board.floo.includes(cell),
  };
}

export const hogwartsCell = (map: MapDef): number => {
  const s = map.stations.find((st) => st.place === 'hogwarts');
  return s ? s.cell : -1;
};
