// Land geometry, placement legality and scoring (docs/PLAN.md 2.3, 2.6). Pure and fast: the engine, the bots,
// the UI (legal spots, live score) and the balance sim all use this one module.
import type { Dir, PlacedTile, Placement, RegionScore, Terrain, TileDef, TileId } from '../shared/types';
import { TERRAINS } from '../shared/types';

/** Lands live on a SPAN x SPAN board with the hut in the middle, so coordinates run -OFF..OFF. */
export const SPAN = 13;
export const OFF = 6;
export const HUT = 7;                               // cell code of the hut; terrains are 1..6 (index in TERRAINS + 1)
export const DX = [1, 0, -1, 0] as const;
export const DY = [0, 1, 0, -1] as const;
const CODE: Record<Terrain, number> = { bog: 1, wood: 2, moor: 3, lake: 4, grave: 5, garden: 6 };

export interface Grid {
  t: Int8Array;                                     // 0 empty, 1..6 terrain, 7 hut
  w: Int8Array;                                     // wisps
  minX: number; maxX: number; minY: number; maxY: number;   // bounding box of everything placed, hut included
  tiles: number;                                    // tiles placed
}

export const idx = (x: number, y: number): number => (y + OFF) * SPAN + (x + OFF);
export const inBoard = (x: number, y: number): boolean => x >= -OFF && x <= OFF && y >= -OFF && y <= OFF;
export const terrainCode = (t: Terrain): number => CODE[t];
export const terrainOf = (code: number): Terrain => TERRAINS[code - 1];

export function newGrid(): Grid {
  const g: Grid = { t: new Int8Array(SPAN * SPAN), w: new Int8Array(SPAN * SPAN), minX: 0, maxX: 0, minY: 0, maxY: 0, tiles: 0 };
  g.t[idx(0, 0)] = HUT;
  return g;
}

export function cloneGrid(g: Grid): Grid {
  return { t: g.t.slice(), w: g.w.slice(), minX: g.minX, maxX: g.maxX, minY: g.minY, maxY: g.maxY, tiles: g.tiles };
}

const at = (g: Grid, x: number, y: number): number => (inBoard(x, y) ? g.t[idx(x, y)] : -1);

/** True if a cell of terrain `code` at (x, y) would touch the hut or the same terrain; (sx, sy) is the tile's other half and is ignored. */
function touches(g: Grid, x: number, y: number, code: number, sx: number, sy: number): boolean {
  for (let d = 0; d < 4; d++) {
    const nx = x + DX[d], ny = y + DY[d];
    if (nx === sx && ny === sy) continue;
    const c = at(g, nx, ny);
    if (c === HUT || c === code) return true;
  }
  return false;
}

/** Why a spot is illegal, or null when it is legal. The UI shows these reasons. */
export type SpotProblem = 'off_board' | 'occupied' | 'too_wide' | 'no_match';

export function spotProblem(g: Grid, tile: TileDef, p: Placement, size: number): SpotProblem | null {
  const bx = p.x + DX[p.dir], by = p.y + DY[p.dir];
  if (!inBoard(p.x, p.y) || !inBoard(bx, by)) return 'off_board';
  if (g.t[idx(p.x, p.y)] !== 0 || g.t[idx(bx, by)] !== 0) return 'occupied';
  const minX = Math.min(g.minX, p.x, bx), maxX = Math.max(g.maxX, p.x, bx);
  const minY = Math.min(g.minY, p.y, by), maxY = Math.max(g.maxY, p.y, by);
  if (maxX - minX >= size || maxY - minY >= size) return 'too_wide';
  if (touches(g, p.x, p.y, CODE[tile.a.t], bx, by) || touches(g, bx, by, CODE[tile.b.t], p.x, p.y)) return null;
  return 'no_match';
}

export const canPlace = (g: Grid, tile: TileDef, p: Placement, size: number): boolean => spotProblem(g, tile, p, size) === null;

/** Every legal spot of a tile. A tile with two identical halves lists each physical spot once. */
export function legalPlacements(g: Grid, tile: TileDef, size: number): Placement[] {
  const out: Placement[] = [];
  const same = tile.a.t === tile.b.t && tile.a.w === tile.b.w;
  const x0 = Math.max(-OFF, g.maxX - size + 1), x1 = Math.min(OFF, g.minX + size - 1);
  const y0 = Math.max(-OFF, g.maxY - size + 1), y1 = Math.min(OFF, g.minY + size - 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (g.t[idx(x, y)] !== 0) continue;
      for (let d = 0; d < (same ? 2 : 4); d++) {
        const p: Placement = { x, y, dir: d as Dir };
        if (spotProblem(g, tile, p, size) === null) out.push(p);
      }
    }
  }
  return out;
}

export function hasLegalPlacement(g: Grid, tile: TileDef, size: number): boolean {
  return legalPlacements(g, tile, size).length > 0;
}

/** Puts a tile down without checking legality (callers check first). Mutates the grid. */
export function putTile(g: Grid, tile: TileDef, p: Placement): void {
  const bx = p.x + DX[p.dir], by = p.y + DY[p.dir];
  const ia = idx(p.x, p.y), ib = idx(bx, by);
  g.t[ia] = CODE[tile.a.t]; g.w[ia] = tile.a.w;
  g.t[ib] = CODE[tile.b.t]; g.w[ib] = tile.b.w;
  g.minX = Math.min(g.minX, p.x, bx); g.maxX = Math.max(g.maxX, p.x, bx);
  g.minY = Math.min(g.minY, p.y, by); g.maxY = Math.max(g.maxY, p.y, by);
  g.tiles++;
}

/** Removes a tile put by `putTile` when the caller kept the previous bounding box. Used by the bots to try spots without cloning. */
export function takeTile(g: Grid, p: Placement, box: [number, number, number, number]): void {
  const ia = idx(p.x, p.y), ib = idx(p.x + DX[p.dir], p.y + DY[p.dir]);
  g.t[ia] = 0; g.w[ia] = 0; g.t[ib] = 0; g.w[ib] = 0;
  [g.minX, g.maxX, g.minY, g.maxY] = box;
  g.tiles--;
}
export const boxOf = (g: Grid): [number, number, number, number] => [g.minX, g.maxX, g.minY, g.maxY];

export function gridOf(placed: readonly PlacedTile[], tileOf: (id: TileId) => TileDef): Grid {
  const g = newGrid();
  for (const p of placed) putTile(g, tileOf(p.tile), p);
  return g;
}

export interface RegionInfo { code: number; cells: number[]; size: number; wisps: number; open: number }   // open = distinct empty cells next to the region that may still be filled

/** Connected same-terrain regions. `size` (the land limit) is only used for `open`. */
export function regionsOf(g: Grid, size = 0): RegionInfo[] {
  const seen = new Uint8Array(SPAN * SPAN);
  const out: RegionInfo[] = [];
  const x0 = g.maxX - size + 1, x1 = g.minX + size - 1, y0 = g.maxY - size + 1, y1 = g.minY + size - 1;
  const mark = new Int16Array(SPAN * SPAN);
  let stamp = 0;
  for (let y = g.minY; y <= g.maxY; y++) {
    for (let x = g.minX; x <= g.maxX; x++) {
      const start = idx(x, y);
      const code = g.t[start];
      if (code === 0 || code === HUT || seen[start]) continue;
      stamp++;
      const cells: number[] = [start];
      seen[start] = 1;
      let wisps = 0, open = 0;
      for (let k = 0; k < cells.length; k++) {
        const c = cells[k];
        wisps += g.w[c];
        const cx = (c % SPAN) - OFF, cy = Math.floor(c / SPAN) - OFF;
        for (let d = 0; d < 4; d++) {
          const nx = cx + DX[d], ny = cy + DY[d];
          if (!inBoard(nx, ny)) continue;
          const n = idx(nx, ny);
          if (g.t[n] === code) { if (!seen[n]) { seen[n] = 1; cells.push(n); } }
          else if (size > 0 && g.t[n] === 0 && mark[n] !== stamp && nx >= x0 && nx <= x1 && ny >= y0 && ny <= y1) { mark[n] = stamp; open++; }
        }
      }
      out.push({ code, cells, size: cells.length, wisps, open });
    }
  }
  return out;
}

/** Region points only: the sum of size x wisps. */
export function scoreGrid(g: Grid): number {
  let total = 0;
  for (const r of regionsOf(g)) total += r.size * r.wisps;
  return total;
}

/** True when all 8 cells around the hut are filled (the «Затишна хата» bonus). */
export function isCosy(g: Grid): boolean {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (g.t[idx(dx, dy)] === 0) return false;
  return true;
}

export function regionScores(g: Grid): RegionScore[] {
  return regionsOf(g).map((r) => ({
    terrain: terrainOf(r.code),
    cells: r.cells.map((c) => [(c % SPAN) - OFF, Math.floor(c / SPAN) - OFF] as [number, number]),
    size: r.size, wisps: r.wisps, points: r.size * r.wisps,
  }));
}
