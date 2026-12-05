// World layout shared by drawing, picking and animation (docs/PLAN.md 5.1). One cell = 1.0, Y up, board centred on the origin.
import type { Cell } from '../shared/types.ts';

/** Top of a tower with 0..3 floors. */
export const TOP = [0, 0.42, 0.78, 1.08] as const;
export const PUMPKIN_H = 0.47;
export const WITCH_H = 0.8;
export const PLATE_TOP = 0;
export const PLATE_BOTTOM = -0.06;
export const TARGET_Y = 0.45;

/** Cell (x, y) has its centre at world (x - 2, 0, 2 - y). */
export const cellX = (c: Cell): number => (c % 5) - 2;
export const cellZ = (c: Cell): number => 2 - Math.floor(c / 5);

/** The level a board value stands for as a number of floors: 4 (pumpkin) is three floors plus the pumpkin. */
export const floorsOf = (level: number): number => (level >= 4 ? 3 : level < 0 ? 0 : level);

/** Height of the surface a witch or a mark stands on. */
export const surfaceY = (level: number): number => TOP[floorsOf(level)] + (level >= 4 ? PUMPKIN_H : 0);

export const cellAt = (wx: number, wz: number): Cell | -1 => {
  const x = Math.floor(wx + 2.5);
  const y = Math.floor(2.5 - wz);
  return x < 0 || x > 4 || y < 0 || y > 4 ? -1 : x + 5 * y;
};

export const SEAT_COLOR = ['#e0b84a', '#a884f0'] as const;
export const MARK_COLOR = { move: '#7fd1a3', place: '#7fd1a3', build: '#f3d27a', charm: '#c9a8ff', witch: '#ffffff', last: '#ffffff' } as const;
