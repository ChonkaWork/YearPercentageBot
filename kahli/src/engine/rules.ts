// Pure helpers shared by the engine, the bots and the UI (docs/PLAN.md 5). They work on a Board, so they accept
// the state's boards and the view's boards alike. The UI must use these for every preview: then a preview always
// equals what the engine does.
import { COLORS, type Board, type Bonus, type Color, type ColorCount, type IntentError, type PickPreview, type PlaceRequest,
  type Rules, type Source, type Target, type TileScore } from '../shared/types.ts';

export function zeroCount(): ColorCount { return { green: 0, ochre: 0, terra: 0, cobalt: 0, cream: 0 }; }
export function countOf(tiles: readonly Color[]): ColorCount { const c = zeroCount(); for (const t of tiles) c[t] += 1; return c; }
export function sumCount(c: ColorCount): number { return c.green + c.ochre + c.terra + c.cobalt + c.cream; }

export function emptyBoard(rules: Rules): Board {
  return {
    shelves: rules.shelves.map(() => ({ color: null, n: 0 })),
    wall: rules.shelves.map(() => [null, null, null, null, null]),
    floor: [], score: 0, gained: 0, lost: 0,
  };
}

/** The column of a kind in a row of the painted stove. */
export function wallCol(rules: Rules, row: number, color: Color): number { return rules.layout[row].indexOf(color); }
export function rowHas(board: Board, row: number, color: Color): boolean { return board.wall[row].includes(color); }

/** Free variant: the columns of `row` where `color` may go: the cell is empty and the column does not hold this kind yet. */
export function freeCols(board: Board, row: number, color: Color): number[] {
  const out: number[] = [];
  for (let c = 0; c < 5; c++) {
    if (board.wall[row][c] !== null) continue;
    let clash = false;
    for (let r = 0; r < 5; r++) if (board.wall[r][c] === color) clash = true;
    if (!clash) out.push(c);
  }
  return out;
}

/** Why `color` cannot go onto shelf `i`, or null when it can. The same rule in both variants. */
export function shelfError(rules: Rules, board: Board, i: number, color: Color): IntentError | null {
  const sh = board.shelves[i];
  if (!sh) return 'bad_target';
  if (sh.n >= rules.shelves[i]) return 'shelf_full';
  if (sh.color !== null && sh.color !== color) return 'shelf_color';
  if (rowHas(board, i, color)) return 'row_has';
  return null;
}

/** The shelves that accept this kind now. Going straight to the shards is always allowed and is not listed. */
export function legalShelves(rules: Rules, board: Board, color: Color): number[] {
  const out: number[] = [];
  for (let i = 0; i < rules.shelves.length; i++) if (shelfError(rules, board, i, color) === null) out.push(i);
  return out;
}

/** The penalty for `n` taken shard slots (a positive number). */
export function floorPenalty(rules: Rules, n: number): number {
  let p = 0;
  for (let i = 0; i < Math.min(n, rules.floor.length); i++) p += rules.floor[i];
  return p;
}

/** How many tiles of a kind a source holds. */
export function tilesAt(table: { trays: Color[][]; center: ColorCount }, from: Source, color: Color): number {
  if (from === 'center') return table.center[color];
  const tray = table.trays[from];
  return tray ? tray.filter((t) => t === color).length : 0;
}

/**
 * What a pick would do to `board`. Assumes the pick is legal (see `shelfError`).
 * Order of things, as in the engine: the rooster takes its shard slot first, then the tiles go onto the shelf
 * from its free end, and what does not fit goes to the shards; what finds no shard slot goes to the box.
 */
export function previewPick(rules: Rules, table: { trays: Color[][]; center: ColorCount; rooster: 'center' | 0 | 1 },
  board: Board, from: Source, color: Color, to: Target): PickPreview {
  const n = tilesAt(table, from, color);
  const slots = rules.floor.length;
  const rooster = from === 'center' && table.rooster === 'center';
  let floorN = board.floor.length;
  const roosterBroke = rooster && floorN < slots;
  if (roosterBroke) floorN += 1;
  const room = to === 'floor' ? 0 : rules.shelves[to] - board.shelves[to].n;
  const placed = Math.min(n, room);
  const rest = n - placed;
  const broke = Math.min(rest, slots - floorN);
  return {
    n, placed, broke, spilled: rest - broke, rooster, roosterBroke,
    completes: to !== 'floor' && placed === room && placed > 0,
    penaltyBefore: floorPenalty(rules, board.floor.length),
    penaltyAfter: floorPenalty(rules, floorN + broke),
  };
}

/** How a tile at wall[row][col] scores, counting the cell itself. */
export function scoreAt(wall: (Color | null)[][], row: number, col: number): TileScore {
  let h = 1;
  for (let c = col - 1; c >= 0 && wall[row][c] !== null; c--) h += 1;
  for (let c = col + 1; c < 5 && wall[row][c] !== null; c++) h += 1;
  let v = 1;
  for (let r = row - 1; r >= 0 && wall[r][col] !== null; r--) v += 1;
  for (let r = row + 1; r < 5 && wall[r][col] !== null; r++) v += 1;
  const points = h === 1 && v === 1 ? 1 : (h > 1 ? h : 0) + (v > 1 ? v : 0);
  return { h, v, points };
}

export function completeRows(wall: (Color | null)[][]): number { return wall.filter((row) => row.every((t) => t !== null)).length; }

export function bonusOf(rules: Rules, wall: (Color | null)[][]): Bonus {
  const rows = completeRows(wall);
  let cols = 0;
  for (let c = 0; c < 5; c++) if (wall.every((row) => row[c] !== null)) cols += 1;
  let colors = 0;
  for (const k of COLORS) {
    let n = 0;
    for (const row of wall) for (const t of row) if (t === k) n += 1;
    if (n === 5) colors += 1;
  }
  return { rows, cols, colors, points: rows * rules.bonusRow + cols * rules.bonusCol + colors * rules.bonusColor };
}

/** Free variant: the topmost full shelf of a board and the columns its tile may take (possibly none). */
export function nextFullShelf(rules: Rules, board: Board): PlaceRequest | null {
  for (let i = 0; i < rules.shelves.length; i++) {
    const sh = board.shelves[i];
    if (sh.color !== null && sh.n === rules.shelves[i]) return { row: i, color: sh.color, cols: freeCols(board, i, sh.color) };
  }
  return null;
}

/**
 * Free variant: can this row still be completed? True when the kinds it lacks can be spread over its empty cells
 * so that no column gets a kind it already holds. (On the painted stove every row can always be completed.)
 */
export function rowCompletable(board: Board, row: number): boolean {
  const missing = COLORS.filter((k) => !board.wall[row].includes(k));
  const cols: number[] = [];
  for (let c = 0; c < 5; c++) if (board.wall[row][c] === null) cols.push(c);
  const ok = (k: Color, c: number): boolean => board.wall.every((r) => r[c] !== k);
  const fit = (i: number, used: number): boolean => {
    if (i === missing.length) return true;
    for (let j = 0; j < cols.length; j++) if (!(used & (1 << j)) && ok(missing[i], cols[j]) && fit(i + 1, used | (1 << j))) return true;
    return false;
  };
  return fit(0, 0);
}
