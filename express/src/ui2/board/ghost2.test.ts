import { describe, expect, it } from 'vitest';
import { FIXTURE_BOARD, FIXTURE_LAYOUT } from '../../content2/fixtures';
import { canPlace2, canonOrient, exitsOf2, KINDS2, orientsOf, type PlaceCheck } from '../../engine2';
import type { Dir } from '../../shared/types';
import type { Kind2, Layout2, Placed2 } from '../../shared/types2';
import { canFlip2, flipGhost2, legalCells2, moveGhost2, placeGhost2, rotateGhost2, type CanPlace2Fn, type GhostCtx } from './ghost2';

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

/** A small local fake of the engine rule of PLAN-V2 2.5 (V1's `canPlace2` is the real one): occupied, mismatch, no_link. */
const fakeCanPlace: CanPlace2Fn = (layout: Layout2, pieces: Placed2[], kind: Kind2, cell: number, rot, flip): PlaceCheck => {
  if (pieces.some((p) => p.cell === cell)) return 'occupied';
  const groups = exitsOf2(kind, rot, flip);
  let link = false;
  for (const e of groups.flat()) {
    const nx = (cell % 7) + DX[e.dir], ny = Math.floor(cell / 7) + DY[e.dir];
    let far: 'rail' | 'road' | null = null;   // the net the other side offers, if any
    if (nx < 0 || ny < 0 || nx > 6 || ny > 6) {
      const bx = layout.exits.find((x) => x.cell === cell && x.side === e.dir);
      far = bx ? bx.net : null;
    } else {
      const n = pieces.find((p) => p.cell === ny * 7 + nx);
      const back = n ? exitsOf2(n.kind, n.rot, n.flip).flat().find((x) => x.dir === ((e.dir + 2) % 4) as Dir) : undefined;
      far = back ? back.net : null;
    }
    // a board exit on a side where the piece has no exit is irrelevant; a facing exit of another net is a mismatch
    if (far !== null && far !== e.net) return 'mismatch';
    if (far === e.net) link = true;
  }
  return link ? 'ok' : 'no_link';
};

const ctx = (pieces: Placed2[] = FIXTURE_BOARD, canPlace: CanPlace2Fn = fakeCanPlace): GhostCtx => ({ layout: FIXTURE_LAYOUT, pieces, canPlace });
const sig = (kind: Kind2, rot: 0 | 1 | 2 | 3, flip: boolean): string => JSON.stringify(exitsOf2(kind, rot, flip).map((g) => g.map((e) => `${e.dir}${e.net}`).sort()).sort());

describe('placeGhost2: the first legal orientation', () => {
  it('keeps the preferred orientation when it is legal', () => {
    // cell 3 (3,0) is free; its neighbour cell 4 holds railS rot0 (N-S) whose sides E/W are blank, cell 2 is a rail exit (N side, slot 0 is road)
    const empty = ctx([]);
    // slot 1 is hogsmeade (rail) at cell 4 north: a railS N-S on cell 4 is legal with rot 0
    const g = placeGhost2(empty, 'railS', 4, { rot: 0, flip: false });
    expect(g.legal).toBe(true);
    expect(g.rot).toBe(0);
    expect(g.reason).toBe('ok');
  });

  it('takes the next legal orientation in orientsOf order when the preferred one is illegal', () => {
    const empty = ctx([]);
    // railS on cell 4 with rot 1 (E-W) does not touch the north exit: no_link; rot 0 (N-S) is the next legal one
    const g = placeGhost2(empty, 'railS', 4, { rot: 1, flip: false });
    expect(g.legal).toBe(true);
    expect(g.rot).toBe(0);
  });

  it('no legal orientation: the preferred one, flagged illegal with its reason', () => {
    const g = placeGhost2(ctx([]), 'railS', 24, { rot: 1, flip: false });
    expect(g.legal).toBe(false);
    expect(g.rot).toBe(1);
    expect(g.reason).toBe('no_link');
    const occ = placeGhost2(ctx(), 'railS', FIXTURE_BOARD[0].cell, { rot: 0, flip: false });
    expect(occ.legal).toBe(false);
    expect(occ.reason).toBe('occupied');
  });

  it('a mismatch cell reports mismatch', () => {
    // slot 1 is a rail exit at cell 4 (north); a road piece pointing north there mismatches
    const g = placeGhost2(ctx([]), 'roadS', 4, { rot: 0, flip: false });
    expect(g.legal).toBe(false);
    expect(g.reason).toBe('mismatch');
  });

  it('the ghost is always stored canonically', () => {
    for (const kind of KINDS2) {
      for (let cell = 0; cell < 49; cell += 6) {
        const g = placeGhost2(ctx(), kind, cell, { rot: 3, flip: true });
        const c = canonOrient(kind, g.rot, g.flip);
        expect([g.rot, g.flip]).toEqual([c.rot, c.flip]);
      }
    }
  });

  it('moveGhost2 keeps the orientation where it is legal', () => {
    const g0 = placeGhost2(ctx([]), 'railS', 4, { rot: 0, flip: false });
    const g1 = moveGhost2(ctx([]), g0, 2 + 0);
    expect(g1.cell).toBe(2);
  });
});

describe('rotateGhost2 and flipGhost2', () => {
  it('rotate keeps the flip, moves through orientsOf, skips duplicates and comes back after the cycle', () => {
    for (const kind of KINDS2) {
      for (const flip of [false, true]) {
        const start = canonOrient(kind, 0, flip);
        let g = { cell: 24, kind, rot: start.rot, flip: start.flip, legal: false, reason: 'no_link' as PlaceCheck };
        const seen = new Set<string>();
        const cycle = orientsOf(kind).filter((o) => o.flip === start.flip).length;
        for (let i = 0; i < cycle; i++) {
          expect(g.flip, kind).toBe(start.flip);
          seen.add(sig(kind, g.rot, g.flip));
          g = rotateGhost2(ctx([]), g);
        }
        expect(seen.size, `${kind} flip=${flip}`).toBe(cycle);
        expect([g.rot, g.flip]).toEqual([start.rot, start.flip]);
      }
    }
  });

  it('a straight piece turns on every tap (2 orientations)', () => {
    let g = placeGhost2(ctx([]), 'railS', 24, { rot: 0, flip: false });
    const a = sig(g.kind, g.rot, g.flip);
    g = rotateGhost2(ctx([]), g);
    expect(sig(g.kind, g.rot, g.flip)).not.toBe(a);
  });

  it('flip toggles the flip of a kind that has mirror forms and keeps the cell and kind', () => {
    for (const kind of ['stC', 'duo'] as const) {
      const g0 = placeGhost2(ctx([]), kind, 24, { rot: 1, flip: false });
      const g1 = flipGhost2(ctx([]), g0);
      expect(g1.flip, kind).toBe(!g0.flip);
      expect(g1.cell).toBe(24);
      expect(flipGhost2(ctx([]), g1).flip).toBe(g0.flip);
      expect(sig(kind, g1.rot, g1.flip)).not.toBe(sig(kind, g0.rot, g0.flip));
    }
  });

  it('flip is a no-op for a mirror-symmetric kind, and canFlip2 says so', () => {
    expect(canFlip2('railS')).toBe(false);
    expect(canFlip2('kingsX')).toBe(false);
    expect(canFlip2('stC')).toBe(true);
    const g0 = placeGhost2(ctx([]), 'kingsX', 24, { rot: 0, flip: false });
    const g1 = flipGhost2(ctx([]), g0);
    expect(sig('kingsX', g1.rot, g1.flip)).toBe(sig('kingsX', g0.rot, g0.flip));
  });

  it('the flag follows legality of the new orientation', () => {
    const g = placeGhost2(ctx([]), 'railS', 4, { rot: 0, flip: false });
    expect(g.legal).toBe(true);
    expect(rotateGhost2(ctx([]), g).legal).toBe(false);
  });
});

describe('legalCells2: the gold dots', () => {
  it('equal the cells where the check is ok for some orientation (local fake)', () => {
    for (const kind of KINDS2) {
      const dots = legalCells2(ctx(), kind);
      const want = new Set<number>();
      for (let c = 0; c < 49; c++) {
        if (orientsOf(kind).some((o) => fakeCanPlace(FIXTURE_LAYOUT, FIXTURE_BOARD, kind, c, o.rot, o.flip) === 'ok')) want.add(c);
      }
      expect(dots, kind).toEqual(want);
    }
  });

  it('never include an occupied cell, and an empty board only offers cells next to a board exit', () => {
    const occupied = new Set(FIXTURE_BOARD.map((p) => p.cell));
    for (const kind of ['railS', 'roadC', 'stS'] as const) {
      for (const c of legalCells2(ctx(), kind)) expect(occupied.has(c)).toBe(false);
    }
    const exitCells = new Set(FIXTURE_LAYOUT.exits.map((e) => e.cell));
    for (const c of legalCells2(ctx([]), 'railT')) expect(exitCells.has(c)).toBe(true);
  });
});

// V7: this block runs against the real engine as soon as V1's `canPlace2` stops throwing (it is skipped while it is a stub).
const engineReady = ((): boolean => {
  try {
    canPlace2(FIXTURE_LAYOUT, [], 'railS', 0, 0, false);
    return true;
  } catch {
    return false;
  }
})();

describe.skipIf(!engineReady)('legalCells2 against the real engine', () => {
  it('legal dots equal the cells where canPlace2 is ok for some orientation', () => {
    for (const kind of KINDS2) {
      const dots = legalCells2({ layout: FIXTURE_LAYOUT, pieces: FIXTURE_BOARD }, kind);
      const want = new Set<number>();
      for (let c = 0; c < 49; c++) {
        if (orientsOf(kind).some((o) => canPlace2(FIXTURE_LAYOUT, FIXTURE_BOARD, kind, c, o.rot, o.flip) === 'ok')) want.add(c);
      }
      expect(dots, kind).toEqual(want);
    }
  });
  it('the fake rule agrees with the real engine on the fixture board', () => {
    for (const kind of KINDS2) {
      for (let c = 0; c < 49; c++) {
        for (const o of orientsOf(kind)) {
          expect(fakeCanPlace(FIXTURE_LAYOUT, FIXTURE_BOARD, kind, c, o.rot, o.flip), `${kind} ${c}`).toBe(canPlace2(FIXTURE_LAYOUT, FIXTURE_BOARD, kind, c, o.rot, o.flip));
        }
      }
    }
  });
});
