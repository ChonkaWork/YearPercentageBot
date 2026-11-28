import type {
  Action, BoardState, Dice, Dir, GameState, MapDef, PieceKind, PlacedPiece, PlayerState, Rot, Seat,
} from '../shared/types';
import { CELLS, mapIndex, neighbour, pieceGrid } from './board';
import type { MapIndex } from './board';
import { PIECE_KINDS, distinctRots, exitMask, isTunnel, opposite } from './pieces';

export type DieIndex = 0 | 1 | 2 | 3;

/** True when exit d of a piece standing on `cell` is connected (rule 3 of 1.4 for one exit). */
export function exitConnected(mi: MapIndex, grid: (PlacedPiece | null)[], cell: number, d: Dir): boolean {
  const n = neighbour(cell, d);
  if (n === null) return false;
  if (mi.station[n] || mi.depot === n) return true;
  const p = grid[n];
  return !!p && (exitMask(p.kind, p.rot) & (1 << opposite(d))) !== 0;
}

function terrainAllows(kind: PieceKind, terrain: 'plain' | 'lake' | 'forest', willow: boolean): boolean {
  if (isTunnel(kind)) return terrain === 'forest' || terrain === 'plain'; // plain incl. willow
  if (willow) return false;
  if (kind === 'bridge') return terrain === 'lake' || terrain === 'plain';
  return terrain === 'plain';
}

/** Internal canPlace on prepared lookups. */
export function canPlaceFast(
  mi: MapIndex, grid: (PlacedPiece | null)[], willows: readonly number[], kind: PieceKind, cell: number, rot: Rot,
): boolean {
  if (cell < 0 || cell >= CELLS || !Number.isInteger(cell)) return false;
  if (grid[cell] || mi.station[cell] || mi.depot === cell) return false;
  const willow = willows.includes(cell);
  if (!terrainAllows(kind, mi.terrain[cell], willow)) return false;
  const mask = exitMask(kind, rot);
  for (let d = 0; d < 4; d++) {
    if (mask & (1 << d) && exitConnected(mi, grid, cell, d as Dir)) return true;
  }
  return false;
}

export function canPlace(map: MapDef, board: BoardState, kind: PieceKind, cell: number, rot: Rot): boolean {
  if (!PIECE_KINDS.includes(kind) || ![0, 1, 2, 3].includes(rot)) return false;
  return canPlaceFast(mapIndex(map), pieceGrid(board), board.willows, kind, cell, rot);
}

export function kindsForDie(dice: Dice, die: DieIndex): PieceKind[] {
  if (die < 3) return [dice.track[die as 0 | 1 | 2]];
  switch (dice.magic) {
    case 'bridge': return ['bridge'];
    case 'tunnel': return ['tunnelS', 'tunnelC'];
    case 'wand': return PIECE_KINDS.slice();
    case 'owl': return Array.from(new Set<PieceKind>(dice.track));
    default: return [];
  }
}

export function usedDice(p: PlayerState, dice: Dice): boolean[] {
  const used = [false, false, false, dice.magic === 'willow'];
  for (const a of p.pending) used[a.die] = true;
  return used;
}

function flooCells(mi: MapIndex, board: BoardState): number[] {
  const out: number[] = [];
  for (let c = 0; c < CELLS; c++) if (mi.station[c] && !board.floo.includes(c)) out.push(c);
  return out;
}

/** Every legal action for one die (distinct rotations only). [] when the die is used, the phase is wrong or the player is done. */
export function legalActions(g: GameState, seat: Seat, die: DieIndex): Action[] {
  const p = g.players[seat];
  if (g.phase !== 'place' || p.done || usedDice(p, g.dice)[die]) return [];
  const map = g.maps[seat];
  const mi = mapIndex(map);
  const out: Action[] = [];
  if (die === 3 && g.dice.magic === 'floo') {
    for (const cell of flooCells(mi, p.board)) out.push({ t: 'floo', die: 3, cell });
    return out;
  }
  const grid = pieceGrid(p.board);
  for (const kind of kindsForDie(g.dice, die)) {
    for (const rot of distinctRots(kind)) {
      for (let cell = 0; cell < CELLS; cell++) {
        if (canPlaceFast(mi, grid, p.board.willows, kind, cell, rot)) out.push({ t: 'piece', die, kind, cell, rot });
      }
    }
  }
  return out;
}

export function hasLegalAction(g: GameState, seat: Seat, die: DieIndex): boolean {
  const p = g.players[seat];
  if (g.phase !== 'place' || p.done || usedDice(p, g.dice)[die]) return false;
  const mi = mapIndex(g.maps[seat]);
  if (die === 3 && g.dice.magic === 'floo') return flooCells(mi, p.board).length > 0;
  const grid = pieceGrid(p.board);
  for (const kind of kindsForDie(g.dice, die)) {
    for (const rot of distinctRots(kind)) {
      for (let cell = 0; cell < CELLS; cell++) {
        if (canPlaceFast(mi, grid, p.board.willows, kind, cell, rot)) return true;
      }
    }
  }
  return false;
}

/** Cells on the target seat's map where the opponent may plant a willow (1.5), ascending. */
export function legalWillowCells(g: GameState, targetSeat: Seat): number[] {
  const map = g.maps[targetSeat];
  const board = g.players[targetSeat].board;
  const mi = mapIndex(map);
  const grid = pieceGrid(board);
  const banned = new Set<number>();
  for (let d = 0; d < 4; d++) {
    const n = neighbour(mi.depot, d as Dir);
    if (n !== null) banned.add(n);
  }
  const out: number[] = [];
  for (let c = 0; c < CELLS; c++) {
    if (mi.terrain[c] !== 'plain' || mi.station[c] || mi.depot === c || grid[c]) continue;
    if (board.willows.includes(c) || banned.has(c)) continue;
    out.push(c);
  }
  return out;
}
