import { describe, expect, it } from 'vitest';
import { allowedRange, boardWindow, landWindow } from './window';

const box = (minX: number, maxX: number, minY: number, maxY: number) => ({ minX, maxX, minY, maxY });

describe('boardWindow', () => {
  it('a lone hut: the box grown by 2 is 5 cells, padded to 6x6 with the odd cell right and bottom', () => {
    const w = boardWindow(box(0, 0, 0, 0), 6);
    expect(w).toEqual({ x: -2, y: -2, side: 6 });
  });

  it('a land of 2x1 grows by 2 and pads to 6', () => {
    const w = boardWindow(box(0, 1, 0, 0), 6);
    expect(w.side).toBe(6);
    expect(w.x).toBe(-2);
    expect(w.y).toBe(-2);
  });

  it('is clipped to the cells that can still be reached (6x6 limit)', () => {
    const b = box(-1, 4, 0, 3);          // 6 wide: x is pinned to -1..4
    const a = allowedRange(b, 6);
    expect(a.x0).toBe(-1);
    expect(a.x1).toBe(4);
    const w = boardWindow(b, 6);
    expect(w.side).toBe(8);              // y: want -2..5 is 8 tall, so x is padded with one fog cell each side
    expect(w.y).toBe(-2);
    expect(w.x).toBe(-2);
  });

  it('is never bigger than 8x8 for a legal land and always contains the land', () => {
    for (let bw = 1; bw <= 6; bw++) {
      for (let bh = 1; bh <= 6; bh++) {
        for (let minX = -(bw - 1); minX <= 0; minX++) {
          for (let minY = -(bh - 1); minY <= 0; minY++) {
            const b = box(minX, minX + bw - 1, minY, minY + bh - 1);
            const w = boardWindow(b, 6);
            expect(w.side).toBeLessThanOrEqual(8);
            expect(w.side).toBeGreaterThanOrEqual(6);
            expect(w.x).toBeLessThanOrEqual(b.minX);
            expect(w.x + w.side - 1).toBeGreaterThanOrEqual(b.maxX);
            expect(w.y).toBeLessThanOrEqual(b.minY);
            expect(w.y + w.side - 1).toBeGreaterThanOrEqual(b.maxY);
          }
        }
      }
    }
  });
});

describe('landWindow', () => {
  it('pads the bounding box to 6x6 and splits the extra cells evenly', () => {
    expect(landWindow(box(0, 3, 0, 5), 6)).toEqual({ x: -1, y: 0, side: 6 });
    expect(landWindow(box(-5, 0, -5, 0), 6)).toEqual({ x: -5, y: -5, side: 6 });
  });
});
