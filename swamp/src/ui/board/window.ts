// The visible window of a land (docs/PLAN.md 4.1). Pure.
import type { Placement } from '../../shared/types';
import { DX, DY } from '../../engine/land';

export interface Box { minX: number; maxX: number; minY: number; maxY: number }
/** A square window in cell units: x, y is the top-left cell, side the number of cells. */
export interface Win { x: number; y: number; side: number }
export interface Range { x0: number; x1: number; y0: number; y1: number }

/** The cells a tile may still reach: the land has to stay inside a size x size square. */
export function allowedRange(box: Box, size: number): Range {
  return { x0: box.maxX - size + 1, x1: box.minX + size - 1, y0: box.maxY - size + 1, y1: box.minY + size - 1 };
}

export const inRange = (r: Range, x: number, y: number): boolean => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;

/** `want` (the box grown by 2) clipped to `allowed`, then padded to a square of at least size x size cells. */
export function boardWindow(box: Box, size: number): Win {
  const a = allowedRange(box, size);
  const x0 = Math.max(box.minX - 2, a.x0), x1 = Math.min(box.maxX + 2, a.x1);
  const y0 = Math.max(box.minY - 2, a.y0), y1 = Math.min(box.maxY + 2, a.y1);
  return square(x0, x1, y0, y1, size);
}

/** The land alone, padded to a square of `size` cells (the reveal and the thumbnails). */
export function landWindow(box: Box, size: number): Win {
  return square(box.minX, box.maxX, box.minY, box.maxY, size);
}

function square(x0: number, x1: number, y0: number, y1: number, min: number): Win {
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const side = Math.max(min, w, h);
  const ex = side - w, ey = side - h;
  return { x: x0 - Math.floor(ex / 2), y: y0 - Math.floor(ey / 2), side };
}

export const cellKey = (x: number, y: number): string => `${x},${y}`;

/** The two cells of a placement: half a first. */
export function cellsOf(p: Placement): [[number, number], [number, number]] {
  return [[p.x, p.y], [p.x + DX[p.dir], p.y + DY[p.dir]]];
}
