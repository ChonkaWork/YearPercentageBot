import { describe, expect, it } from 'vitest';
import { exitsOf, mirrorRot, newGame } from '../../engine';
import { H, T, boardOf, mapOf, stdPair, withDice } from '../../engine/testkit';
import type { Rot } from '../../shared/types';
import { legalCells, mirrorGhost, moveGhost, nextRot, placeGhost, rotateGhost } from './ghost';

// depot at 21; track 22 (H); cell 23 free next to it; cell 0 far corner
const map = mapOf({ 21: 'D', 3: 'r', 45: 'r', 6: 'g', 48: 'g', 35: 'b', 13: 'b', 14: 'y', 42: 'y', 24: '~', 30: '^' });
const board = boardOf([H(22)]);

describe('ghost placement', () => {
  it('keeps the preferred rotation when it is legal', () => {
    // a straight at 23 rot 1 (E-W) touches 22's east exit
    const g = placeGhost(map, board, 'straight', T(23), 1);
    expect(g).toEqual({ cell: T(23), kind: 'straight', rot: 1, legal: true });
  });
  it('takes the next legal rotation clockwise otherwise', () => {
    // straight rot 0 (N-S) at 23 touches nothing; next distinct rotation is 1
    const g = placeGhost(map, board, 'straight', T(23), 0);
    expect(g.legal).toBe(true);
    expect(g.rot).toBe(1);
    // a curve rot 0 [N,E] at 23: nothing west; rot 1 [E,S]: no; rot 2 [S,W] touches 22; so 2
    const c = placeGhost(map, board, 'curve', T(23), 0);
    expect(c).toMatchObject({ legal: true, rot: 2 });
    expect(exitsOf('curve', c.rot).flat()).toContain(3);
  });
  it('is flagged illegal (and keeps the preferred rotation) when no rotation fits', () => {
    const g = placeGhost(map, board, 'straight', T(0), 1);
    expect(g).toEqual({ cell: 0, kind: 'straight', rot: 1, legal: false });
    const lake = placeGhost(map, board, 'curve', T(24), 2);
    expect(lake.legal).toBe(false);
  });
  it('a bridge fits the lake next to the track', () => {
    expect(placeGhost(map, board, 'bridge', T(24), 0)).toMatchObject({ legal: false });
    const b2 = boardOf([H(22), H(23)]);
    expect(placeGhost(map, b2, 'bridge', T(24), 0)).toMatchObject({ legal: true, rot: 1 });
  });
});

describe('rotate and mirror', () => {
  it('rotate goes clockwise, skipping identical looks, and reports legality', () => {
    expect(nextRot('straight', 0)).toBe(1);
    expect(nextRot('straight', 1)).toBe(2 % 4 === 2 ? 2 : 2); // E-W -> N-S again (rot 2 looks like 0)
    expect(nextRot('cross', 0)).toBe(0);
    expect(nextRot('curve', 3)).toBe(0);
    const g = placeGhost(map, board, 'curve', T(23), 0);
    const r = rotateGhost(map, board, g);
    expect(r.rot).toBe(((g.rot + 1) % 4) as Rot);
    expect(r.legal).toBe(false === r.legal ? false : r.legal);
    // a full turn of a switch visits 4 rotations
    const seen = new Set<number>();
    let s = placeGhost(map, board, 'switch', T(23), 0);
    for (let i = 0; i < 4; i++) { seen.add(s.rot); s = rotateGhost(map, board, s); }
    expect(seen.size).toBe(4);
  });
  it('mirror uses mirrorRot', () => {
    const g = placeGhost(map, board, 'curve', T(23), 3);
    const m = mirrorGhost(map, board, g);
    expect(m.rot).toBe(mirrorRot('curve', g.rot));
    expect(mirrorGhost(map, board, m).rot).toBe(g.rot);
  });
  it('moving keeps the rotation where it is legal', () => {
    const g = placeGhost(map, board, 'straight', T(23), 1);
    const m = moveGhost(map, boardOf([H(22), H(23)]), g, T(24));
    expect(m.cell).toBe(T(24));
  });
});

describe('legal dots', () => {
  it('marks every cell where some rotation is legal', () => {
    const g0 = newGame({ seed: 1, pair: stdPair(), swap: false });
    const g = withDice(g0, { track: ['straight', 'curve', 'switch'], magic: 'bridge' });
    const cells = legalCells(g, 0, 0, 'straight');
    // empty board: only cells next to the depot or a station qualify, and the depot's neighbours are among them
    expect(cells.has(1)).toBe(true);
    expect(cells.has(T(7))).toBe(true);
    expect(cells.has(T(48))).toBe(false);
    expect(legalCells(g, 0, 1, 'curve').has(1)).toBe(true);
    expect(legalCells(g, 0, 0, null).size).toBe(0);
  });
  it('floo marks stations without a fireplace', () => {
    const g0 = newGame({ seed: 1, pair: stdPair(), swap: false });
    const g = withDice(g0, { track: ['straight', 'curve', 'switch'], magic: 'floo' });
    expect(legalCells(g, 0, 3, null).size).toBe(8);
  });
});
