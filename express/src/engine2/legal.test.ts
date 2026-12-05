import { describe, expect, it } from 'vitest';
import type { Rot } from '../shared/types';
import type { Action2, Dice2, Game2State, Kind2 } from '../shared/types2';
import { fixedLayout } from './layout';
import { newGame2 } from './game';
import { canPlace2, hasLegalAction2, kindsForDie2, legalActions2, legalSpecials2, specialsLeft, usedDice2 } from './legal';
import { orientsOf, SPECIAL_KINDS } from './pieces';
import { piecesOf } from './testkit';

const L = fixedLayout();
const can = (specs: Parameters<typeof piecesOf>[0], kind: Kind2, cell: number, rot: Rot, flip = false) =>
  canPlace2(L, piecesOf(specs), kind, cell, rot, flip);

// Exits: top 1 road, 3 rail, 5 road; right 13 rail, 27 road, 41 rail; bottom 43 road, 45 rail, 47 road; left 7 rail, 21 road, 35 rail.

describe('canPlace2: the placing rule', () => {
  it('rejects an occupied cell', () => {
    expect(can([['railS', 24, 0]], 'railS', 24, 0)).toBe('occupied');
  });
  it('reports no_link for a piece touching nothing', () => {
    expect(can([], 'railS', 24, 0)).toBe('no_link');
    expect(can([['railS', 8, 1]], 'railS', 24, 0)).toBe('no_link');
  });
  it('reports no_link when it touches only blank sides or an end of the other net', () => {
    expect(can([['railS', 24, 0]], 'railS', 25, 0)).toBe('no_link');   // blank side of the neighbour
    expect(can([['railS', 24, 1]], 'roadS', 25, 1)).toBe('no_link');   // a rail end meets a road end
  });
  it('reports no_link when it touches only the plain map edge', () => {
    expect(can([], 'railS', 14, 1)).toBe('no_link');
    expect(can([], 'railC', 0, 1)).toBe('no_link');
  });
  it('accepts a link from a board exit of the same net', () => {
    expect(can([], 'roadS', 1, 0)).toBe('ok');
    expect(can([], 'railS', 35, 1)).toBe('ok');
  });
  it('accepts a link from a neighbour end of the same net', () => {
    expect(can([['railS', 24, 1]], 'railS', 25, 1)).toBe('ok');
    expect(can([['roadC', 24, 1]], 'roadS', 31, 0)).toBe('ok');   // roadC rot1 has ends E,S; 31 is south of 24
  });
  it('counts a piece of the same round as placed', () => {
    const board = piecesOf([['railS', 35, 1, false, 3]]);
    expect(canPlace2(L, board, 'railS', 36, 1, false)).toBe('ok');
  });
});

describe('canPlace2: mismatched ends no longer stop a placement when another end is joined', () => {
  it('allows a route beside an exit of the other type', () => {
    // railC at cell 1 (road exit on its north side): west end faces cell 0 (nothing), north end faces the road exit: not joined.
    // Cell 3 holds the rail exit: a rail piece there is joined through it and may also touch a road piece next door.
    expect(can([['roadS', 2, 1]], 'railS', 3, 0)).toBe('ok');          // joined to the rail exit; its west side meets a road end: not joined
    expect(can([], 'railS', 1, 0)).toBe('no_link');                   // only a road exit is here: nothing of its own type
    expect(can([['railS', 35, 1]], 'railC', 36, 3)).toBe('ok');
  });
  it('allows a piece whose side faces a neighbour end of the other net as long as one end is joined', () => {
    // road end on 25 facing west meets the rail end of the piece on 24; its other end joins a road piece on 32
    const board: Parameters<typeof piecesOf>[0] = [['railS', 24, 1], ['roadS', 32, 0]];
    expect(can(board, 'roadC', 25, 2)).toBe('ok');                    // ends S,W: S joins the road on 32, W meets rail
    expect(can([['railS', 24, 1]], 'roadC', 25, 2)).toBe('no_link');  // without the road neighbour nothing is joined
  });
  it('allows a route to be drawn next to an exit of the other type when it is joined elsewhere', () => {
    // cell 41 (right side, row 5) has a rail exit; a road route there must be joined through its other end
    expect(can([['roadS', 33, 1]], 'roadS', 34, 1)).toBe('ok');
    expect(can([['roadS', 40, 1]], 'roadS', 41, 1)).toBe('ok');       // joined to 40; its east end faces the rail exit: not joined
    expect(can([], 'roadS', 41, 1)).toBe('no_link');
  });
  it('treats every end of every group of a station piece', () => {
    expect(can([], 'via', 27, 0)).toBe('ok');                         // road E-W joins the road exit on the east side; rail N-S joins nothing
    expect(can([], 'via', 27, 1)).toBe('no_link');                    // rail E-W faces the road exit: nothing of its own type is joined
    expect(can([], 'stThrough', 24, 0)).toBe('no_link');
  });
});

describe('kindsForDie2: every die', () => {
  const dice = (o: Partial<Dice2>): Dice2 => ({ routes: ['railS', 'roadC', 'railT'], special: 'stS', ...o });
  it('gives each route die exactly its face', () => {
    const d = dice({ routes: ['roadT', 'railC', 'roadS'] });
    expect(kindsForDie2(d, 0)).toEqual(['roadT']);
    expect(kindsForDie2(d, 1)).toEqual(['railC']);
    expect(kindsForDie2(d, 2)).toEqual(['roadS']);
  });
  it('gives the special die its station or overpass', () => {
    for (const f of ['stS', 'stC', 'via'] as const) expect(kindsForDie2(dice({ special: f }), 3)).toEqual([f]);
  });
});

function fresh(d?: Partial<Dice2>): Game2State {
  const g = newGame2({ seed: 3, layout: L });
  return { ...g, dice: { ...g.dice, ...d } };
}

describe('legalActions2 and specials', () => {
  it('lists only ok actions, each orientation once, starting from the exits of the right net', () => {
    const g = fresh({ routes: ['railC', 'roadC', 'railS'] });
    const acts = legalActions2(g, 0, 0);
    expect(acts.length).toBeGreaterThan(0);
    const seen = new Set<string>();
    for (const a of acts) {
      expect(a.t).toBe('die');
      expect(canPlace2(L, [], a.kind, a.cell, a.rot as Rot, a.flip)).toBe('ok');
      const key = `${a.cell}:${a.kind}:${a.rot}:${a.flip}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      expect(orientsOf(a.kind).some((o) => o.rot === a.rot && o.flip === a.flip)).toBe(true);
    }
    // on an empty board only cells with a rail exit can link a rail piece
    expect(new Set(acts.map((a) => a.cell))).toEqual(new Set([3, 13, 41, 45, 35, 7]));
  });
  it('matches a brute-force search', () => {
    const g = fresh({ special: 'stC' });
    for (const die of [0, 1, 2, 3] as const) {
      let n = 0;
      for (const kind of kindsForDie2(g.dice, die)) {
        for (let c = 0; c < 49; c++) for (const o of orientsOf(kind)) if (canPlace2(L, [], kind, c, o.rot, o.flip) === 'ok') n++;
      }
      expect(legalActions2(g, 0, die)).toHaveLength(n);
      expect(hasLegalAction2(g, 0, die)).toBe(n > 0);
    }
  });
  it('gives nothing for a used die, a done player or another phase', () => {
    const g = fresh();
    const a = legalActions2(g, 0, 0)[0];
    const p = g.players[0];
    const used: Game2State = { ...g, players: [{ ...p, pending: [a], pendingCount: 1 }, g.players[1]] };
    expect(usedDice2(used.players[0])).toEqual([true, false, false, false, false, false, false, false]);
    expect(legalActions2(used, 0, 0)).toEqual([]);
    expect(hasLegalAction2(used, 0, 0)).toBe(false);
    expect(legalActions2({ ...g, players: [{ ...p, done: true }, g.players[1]] }, 0, 1)).toEqual([]);
    expect(legalActions2({ ...g, phase: 'sealed' }, 0, 1)).toEqual([]);
  });
  it('computes the specials left and what may be placed', () => {
    const g = fresh();
    const p = g.players[0];
    expect(specialsLeft(p)).toEqual({ kinds: SPECIAL_KINDS, thisRound: true });
    expect(specialsLeft({ ...p, specialsUsed: ['roadFork', 'stCorner'] }).kinds).toEqual(['railFork', 'roadCross', 'railCross', 'stThrough']);
    expect(specialsLeft({ ...p, specialsUsed: ['roadFork', 'stCorner', 'railCross'] })).toEqual({ kinds: [], thisRound: false });
    const sp: Extract<Action2, { t: 'special' }> = { t: 'special', kind: 'roadFork', cell: 35, rot: 0, flip: false };
    expect(specialsLeft({ ...p, specialsUsed: ['roadFork'], pending: [sp], pendingCount: 1 })).toMatchObject({ thisRound: false });
    const acts = legalSpecials2(g, 0);
    expect(acts.length).toBeGreaterThan(0);
    expect(acts.every((a) => a.t === 'special' && SPECIAL_KINDS.includes(a.kind))).toBe(true);
    expect(legalSpecials2({ ...g, players: [{ ...p, specialsUsed: ['roadFork', 'stCorner', 'railCross'] }, g.players[1]] }, 0)).toEqual([]);
  });
  it('allows a special in every round', () => {
    for (let round = 1; round <= 7; round++) expect(legalSpecials2({ ...fresh(), round }, 0).length).toBeGreaterThan(0);
  });
});
