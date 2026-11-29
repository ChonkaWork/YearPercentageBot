// The tile set as typed data. Tiles are public, so the UI imports this directly.
import raw from './tiles.json';
import type { TileDef, TileId, TileSet } from '../shared/types';

export const TILE_SET = raw as TileSet;
export const TILES: readonly TileDef[] = TILE_SET.tiles;
const BY_ID = new Map<TileId, TileDef>(TILES.map((t) => [t.id, t]));

export function tileOf(id: TileId): TileDef {
  const t = BY_ID.get(id);
  if (!t) throw new Error(`unknown tile ${id}`);
  return t;
}
