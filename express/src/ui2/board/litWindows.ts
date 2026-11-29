// Which castle windows glow (classic rules): the castle stands on the nine central cells, and a window glows when its cell is filled
// (the centre scores one point per filled cell). Pure.
import { CENTRE_CELLS } from '../../shared/constants2';
import type { Placed2 } from '../../shared/types2';

export function filledCentreCells(pieces: readonly Placed2[]): number[] {
  const filled = new Set(pieces.map((p) => p.cell));
  return CENTRE_CELLS.filter((c) => filled.has(c));
}
