import { describe, expect, it } from 'vitest';
import type { Rot } from '../shared/types';
import type { Dice2, Game2State, Kind2 } from '../shared/types2';
import { fixtureLayout } from './layout';
import { newGame2 } from './game';
import { canPlace2, hasLegalAction2, kindsForDie2, legalActions2, legalSpecials2, specialsLeft, usedDice2 } from './legal';
import { DIE_KINDS, isSpecial, orientsOf, SPECIAL_KINDS } from './pieces';
import { piecesOf, usePlanDefaults2 } from './testkit';

usePlanDefaults2();
const L = fixtureLayout();
const can = (specs: Parameters<typeof piecesOf>[0], kind: Kind2, cell: number, rot: Rot, flip = false) =>
  canPlace2(L, piecesOf(specs), kind, cell, rot, flip);

describe('canPlace2: the placing rule', () => {
  it('rejects an occupied cell', () => {
    expect(can([['railS', 24, 0]], 'railS', 24, 0)).toBe('occupied');
  });
  it('rejects a mismatch against a neighbour exit of the other net', () => {
    // railS(E-W) on 24 faces east; a road piece on 25 with a west exit meets a rail exit
    expect(can([['railS', 24, 1]], 'roadS', 25, 1)).toBe('mismatch');
  });
  it('rejects a mismatch against a board exit of the other net', () => {
    expect(can([], 'railS', 2, 0)).toBe('mismatch');   // slot 0 at cell 2 is a road exit
    expect(can([], 'roadS', 4, 0)).toBe('mismatch');   // slot 1 at cell 4 is a rail exit
  });
  it('reports no_link for a piece touching nothing', () => {
    expect(can([], 'railS', 24, 0)).toBe('no_link');
    expect(can([['railS', 8, 1]], 'railS', 24, 0)).toBe('no_link');
  });
  it('reports no_link when it touches only blank sides', () => {
    // railS(N-S) on 24: its east side is blank, so a piece on 25 faces a blank side
    expect(can([['railS', 24, 0]], 'railS', 25, 0)).toBe('no_link');
  });
  it('reports no_link when it touches only the plain map edge', () => {
    expect(can([], 'railS', 14, 1)).toBe('no_link');   // west edge of cell 14 is plain, east points at an empty cell
    expect(can([], 'railC', 0, 1)).toBe('no_link');
  });
  it('accepts a link from a board exit of the same net', () => {
    expect(can([], 'roadS', 2, 0)).toBe('ok');
    expect(can([], 'railS', 35, 1)).toBe('ok');
  });
  it('accepts a link from a neighbour exit', () => {
    expect(can([['railS', 24, 1]], 'railS', 25, 1)).toBe('ok');
    expect(can([['roadC', 24, 1]], 'roadS', 31, 0)).toBe('ok');   // roadC rot1 exits E,S; 31 is south of 24
  });
  it('counts a piece of the same round as placed', () => {
    const board = piecesOf([['railS', 35, 1, false, 3]]);
    expect(canPlace2(L, board, 'railS', 36, 1, false)).toBe('ok');
  });
  it('allows a blank side that faces a board exit', () => {
    // road piece on cell 2 with a blank north side next to the cauldron exit, linked by its neighbour on 3
    expect(can([['roadS', 3, 1]], 'roadS', 2, 1)).toBe('ok');
  });
  it('allows an exit that points at an empty cell, a blank side or the plain edge', () => {
    expect(can([['railS', 24, 0]], 'railS', 31, 0)).toBe('ok');          // linked; its south exit points at empty 38
    expect(can([['railS', 35, 1]], 'railC', 36, 3)).toBe('ok');          // west linked, north points at empty 29
    expect(can([], 'roadC', 2, 3)).toBe('ok');                           // west exit toward empty 1, north board exit road
  });
  it('checks occupied before mismatch before no_link', () => {
    expect(can([['railS', 2, 0]], 'railS', 2, 0)).toBe('occupied');       // occupied and also a mismatch at the exit
    // one exit links, another mismatches: mismatch wins over ok
    expect(can([['railS', 24, 1], ['roadS', 26, 1]], 'railS', 25, 1)).toBe('mismatch');
    // mismatch with nothing linking: mismatch, not no_link
    expect(can([], 'railC', 2, 0)).toBe('mismatch');
  });
  it('treats a station piece by every exit of every group', () => {
    expect(can([], 'via', 27, 0)).toBe('ok');   // rail N-S over road E-W; the east exit is road slot 3
    expect(can([], 'via', 27, 1)).toBe('mismatch');   // rail E-W would meet the road exit
    expect(can([], 'duo', 24, 0)).toBe('no_link');
  });
});

describe('kindsForDie2: every die and face', () => {
  const dice = (o: Partial<Dice2>): Dice2 => ({ rail: 'railS', road: 'roadC', free: 'T', magic: 'stS', ...o });
  it('lists the rail and road dice', () => {
    for (const k of ['railS', 'railC', 'railT'] as const) expect(kindsForDie2(dice({ rail: k }), 0)).toEqual([k]);
    for (const k of ['roadS', 'roadC', 'roadT'] as const) expect(kindsForDie2(dice({ road: k }), 1)).toEqual([k]);
  });
  it('lets the free die choose rail or road of its shape', () => {
    expect(kindsForDie2(dice({ free: 'S' }), 2)).toEqual(['railS', 'roadS']);
    expect(kindsForDie2(dice({ free: 'C' }), 2)).toEqual(['railC', 'roadC']);
    expect(kindsForDie2(dice({ free: 'T' }), 2)).toEqual(['railT', 'roadT']);
  });
  it('gives one kind for the fixed magic faces', () => {
    for (const f of ['stS', 'stC', 'via'] as const) expect(kindsForDie2(dice({ magic: f }), 3)).toEqual([f]);
  });
  it('lets the owl take the union of dice 0-2 without duplicates', () => {
    expect(kindsForDie2(dice({ magic: 'owl', rail: 'railS', road: 'roadC', free: 'T' }), 3)).toEqual(['railS', 'roadC', 'railT', 'roadT']);
    expect(kindsForDie2(dice({ magic: 'owl', rail: 'railS', road: 'roadS', free: 'S' }), 3)).toEqual(['railS', 'roadS']);
    expect(kindsForDie2(dice({ magic: 'owl', rail: 'railC', road: 'roadS', free: 'C' }), 3)).toEqual(['railC', 'roadS', 'roadC']);
  });
  it('lets the wand take the nine non-special kinds', () => {
    const k = kindsForDie2(dice({ magic: 'wand' }), 3);
    expect(k).toHaveLength(9);
    expect(new Set(k).size).toBe(9);
    expect(k.every((x) => !isSpecial(x))).toBe(true);
    expect(k).toEqual(DIE_KINDS);
  });
});

function fresh(dice?: Partial<Dice2>): Game2State {
  const g = newGame2({ seed: 3, layout: L });
  return { ...g, dice: { ...g.dice, ...dice } };
}

describe('legalActions2 and specials', () => {
  it('lists only ok actions, each orientation once', () => {
    const g = fresh({ rail: 'railC' });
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
    // on an empty board only cells with a same-net board exit can link (rail exits: 4, 13, 46, 35, 7)
    expect(new Set(acts.map((a) => a.cell))).toEqual(new Set([4, 13, 46, 35, 7]));
  });
  it('matches a brute-force search', () => {
    const g = fresh({ magic: 'wand' });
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
    expect(usedDice2(used.players[0])).toEqual([true, false, false, false]);
    expect(legalActions2(used, 0, 0)).toEqual([]);
    expect(hasLegalAction2(used, 0, 0)).toBe(false);
    expect(legalActions2({ ...g, players: [{ ...p, done: true }, g.players[1]] }, 0, 1)).toEqual([]);
    expect(legalActions2({ ...g, phase: 'sealed' }, 0, 1)).toEqual([]);
  });
  it('computes the specials left and what may be placed', () => {
    const g = fresh();
    const p = g.players[0];
    expect(specialsLeft(p)).toEqual({ kinds: SPECIAL_KINDS, thisRound: true });
    expect(specialsLeft({ ...p, specialsUsed: ['kingsX', 'duo'] }).kinds).toEqual(['kazan', 'weave', 'twinRail', 'twinRoad']);
    expect(specialsLeft({ ...p, specialsUsed: ['kingsX', 'duo', 'weave'] })).toEqual({ kinds: [], thisRound: false });
    const sp: Placed2Action = { t: 'special', kind: 'kingsX', cell: 35, rot: 0, flip: false };
    expect(specialsLeft({ ...p, specialsUsed: ['kingsX'], pending: [sp], pendingCount: 1 })).toMatchObject({ thisRound: false });
    const acts = legalSpecials2(g, 0);
    expect(acts.length).toBeGreaterThan(0);
    expect(acts.every((a) => a.t === 'special' && isSpecial(a.kind))).toBe(true);
    expect(legalSpecials2({ ...g, players: [{ ...p, specialsUsed: ['kingsX', 'duo', 'weave'] }, g.players[1]] }, 0)).toEqual([]);
  });
});
type Placed2Action = Extract<import('../shared/types2').Action2, { t: 'special' }>;
