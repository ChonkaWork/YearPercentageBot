import { describe, expect, it } from 'vitest';
import type { Action, Dice, GameState, PieceKind, Rot } from '../shared/types';
import {
  applyIntent as realApply, canPlace as realCanPlace, hasLegalAction, kindsForDie, legalActions, legalWillowCells as realWillow, redactFor, rollRound, usedDice,
} from './index';
import { exitMask } from './pieces';
import {
  T, TS, boardOf, clone, deepFreeze, finishRound, findSeed, game, must as realMust, readyToFinish, rotWith, stdMap, tIntent, withBoard, withDice,
} from './testkit';
import { GRID } from '../shared/constants';
import type { BoardState, GameState as GS, Intent, MapDef, Seat } from '../shared/types';

// Cells in this file are T-cells (the 7-wide drawing of the old board, see testkit `T`); these shims convert them to board indices.
const applyIntent = (g: GS, seat: Seat, i: Intent): ReturnType<typeof realApply> => realApply(g, seat, tIntent(i));
const must = (g: GS, seat: Seat, i: Intent): GS => realMust(g, seat, tIntent(i));
const canPlace = (m: MapDef, b: BoardState, k: PieceKind, cell: number, rot: Rot): boolean => realCanPlace(m, b, k, T(cell), rot);
const legalWillowCells = (g: GS, seat: Seat): number[] => realWillow(g, seat);

const ALL: PieceKind[] = ['straight', 'curve', 'switch', 'cross', 'dcurve', 'halt', 'bridge', 'tunnelS', 'tunnelC'];
// STD map (T-cells): depot 0; lakes 8 9 31; forest 17 18 36; stations 3 6 14 20 28 34 42 48.
const map = stdMap();
const empty = boardOf([]);
const dice = (track: Dice['track'], magic: Dice['magic']): Dice => ({ track, magic });
const act = (die: 0 | 1 | 2 | 3, kind: PieceKind, cell: number, rot: Rot): { t: 'act'; action: Action } =>
  ({ t: 'act', action: { t: 'piece', die, kind, cell, rot } as Action });

describe('legality', () => {
  it('terrain x kind', () => {
    // cell 8 lake (curve at 1 gives a connection from the W... use prefilled neighbour)
    const b = boardOf([['curve', 1, 2]]);
    for (const k of ALL) {
      // lake 8: connected through curve(1) S exit, so rot with N exit
      const lake = canPlace(map, b, k, 8, rotWith(k, 0));
      expect(lake, `lake ${k}`).toBe(k === 'bridge');
    }
    const b2 = boardOf([['straight', 10, 0]]); // N->3 station, S->17 forest
    for (const k of ALL) {
      const forest = canPlace(map, b2, k, 17, rotWith(k, 0));
      expect(forest, `forest ${k}`).toBe(k === 'tunnelS' || k === 'tunnelC');
    }
    for (const k of ALL) expect(canPlace(map, empty, k, 1, rotWith(k, 3)), `plain ${k}`).toBe(true);
  });

  it('willow cells behave like forest', () => {
    const b = boardOf([], { willows: [1] });
    for (const k of ALL) {
      expect(canPlace(map, b, k, 1, rotWith(k, 3)), k).toBe(k === 'tunnelS' || k === 'tunnelC');
    }
  });

  it('connection rule: depot, station, piece exit, blank side, edge', () => {
    expect(canPlace(map, empty, 'straight', 1, 1)).toBe(true); // W exit faces the depot
    expect(canPlace(map, empty, 'straight', 2, 1)).toBe(true); // E exit faces station 3
    expect(canPlace(map, empty, 'straight', 1, 0)).toBe(false); // N/S: edge and empty cell
    expect(canPlace(map, empty, 'curve', 1, 0)).toBe(false); // N,E: E faces empty cell 2
    expect(canPlace(map, empty, 'curve', 4, 3)).toBe(true); // N,W: W faces station 3
    // piece exit
    const b = boardOf([['straight', 1, 1]]); // exits E, W
    expect(canPlace(map, b, 'straight', 2, 1)).toBe(true); // also faces station 3 but W faces piece with E
    expect(canPlace(map, b, 'curve', 15, 0)).toBe(false);
    // blank side: piece at 1 is N,S only -> placing at 2 with exit W does not connect through it
    const blank = boardOf([['straight', 1, 0]]);
    expect(canPlace(map, blank, 'straight', 2, 1)).toBe(true); // via station 3 (E)
    expect(canPlace(map, blank, 'curve', 2, 3)).toBe(false); // N,W: W faces the blank side of 1, N is the edge
    const blank2 = boardOf([['straight', 22, 0]]); // N,S piece at (1,3)
    expect(canPlace(map, blank2, 'straight', 23, 1)).toBe(false); // W faces blank side of 22
    expect(canPlace(map, blank2, 'straight', 23, 0)).toBe(false);
    expect(canPlace(map, blank2, 'straight', 15, 0)).toBe(true); // S exit faces 22's N exit
    // board edge exits are fine when another exit connects
    expect(canPlace(map, empty, 'switch', 1, 3)).toBe(true); // exits W,N,E ... N at edge, W depot
  });

  it('pieces of the same round count and occupied cells are refused', () => {
    const b = boardOf([['straight', 1, 1]]);
    expect(canPlace(map, b, 'straight', 1, 1)).toBe(false); // occupied
    expect(canPlace(map, b, 'straight', 3, 1)).toBe(false); // station
    expect(canPlace(map, b, 'straight', 0, 1)).toBe(false); // depot
    // a piece placed earlier counts: cell 15 (S of 8 lake) has no other neighbour, so only piece 22 can connect it
    expect(canPlace(map, boardOf([['straight', 22, 0]]), 'straight', 15, 0)).toBe(true);
    expect(canPlace(map, empty, 'straight', 15, 0)).toBe(false);
  });

  it('rejects out of range input without throwing', () => {
    expect(canPlace(map, empty, 'straight', -1, 0)).toBe(false);
    expect(realCanPlace(map, empty, 'straight', GRID * GRID, 0)).toBe(false);
    expect(realCanPlace(map, empty, 'straight', GRID * GRID - 1, 0)).toBe(false); // the last cell has no neighbour that connects
    expect(canPlace(map, empty, 'straight', 1.5, 0)).toBe(false);
  });
});

describe('dice faces', () => {
  const D = (magic: Dice['magic'], track: Dice['track'] = ['straight', 'curve', 'switch']): GameState =>
    withDice(game(), dice(track, magic));

  it.each(['straight', 'curve', 'switch', 'halt', 'cross', 'dcurve'] as const)('track face %s', (face) => {
    const g = D('willow', [face, 'curve', 'curve']);
    expect(kindsForDie(g.dice, 0)).toEqual([face]);
    const r = rotWith(face, 3);
    const ok = applyIntent(g, 0, act(0, face, 1, r));
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.state.players[0].board.pieces).toEqual([{ cell: 1, kind: face, rot: r, round: 1 }]);
    expect(ok.state.players[1].board.pieces).toEqual([]);
    expect(applyIntent(ok.state, 0, act(0, face, 2, 1))).toEqual({ ok: false, error: 'die_used' });
    const wrong: PieceKind = face === 'cross' ? 'straight' : 'cross';
    expect(applyIntent(g, 0, act(0, wrong, 1, 0))).toEqual({ ok: false, error: 'bad_kind' });
    expect(applyIntent(g, 0, act(0, face, 40, 0))).toEqual({ ok: false, error: 'illegal_cell' });
    expect(applyIntent(g, 0, act(0, face, 3, 0))).toEqual({ ok: false, error: 'illegal_cell' }); // station
  });

  it('magic bridge: lake and plain, not forest', () => {
    const g = withBoard(D('bridge'), 0, boardOf([['curve', 1, 2], ['straight', 10, 0]]));
    expect(kindsForDie(g.dice, 3)).toEqual(['bridge']);
    expect(applyIntent(g, 0, act(3, 'bridge', 8, 0)).ok).toBe(true); // lake
    expect(applyIntent(g, 0, act(3, 'bridge', 2, 1)).ok).toBe(true); // plain
    expect(applyIntent(g, 0, act(3, 'bridge', 17, 0))).toEqual({ ok: false, error: 'illegal_cell' }); // forest
    expect(applyIntent(g, 0, act(3, 'straight', 2, 1))).toEqual({ ok: false, error: 'bad_kind' });
  });

  it('magic tunnel: forest, willow and plain, both shapes', () => {
    const g = withBoard(D('tunnel'), 0, boardOf([['straight', 10, 0]], { willows: [4] }));
    expect(kindsForDie(g.dice, 3)).toEqual(['tunnelS', 'tunnelC']);
    expect(applyIntent(g, 0, act(3, 'tunnelS', 17, 0)).ok).toBe(true); // forest
    expect(applyIntent(g, 0, act(3, 'tunnelC', 4, 3)).ok).toBe(true); // willow (W faces station 3)
    expect(applyIntent(g, 0, act(3, 'tunnelC', 2, 0)).ok).toBe(true); // plain, E faces station 3
    expect(applyIntent(g, 0, act(3, 'bridge', 2, 1))).toEqual({ ok: false, error: 'bad_kind' });
    expect(applyIntent(g, 0, act(3, 'tunnelC', 8, 0))).toEqual({ ok: false, error: 'illegal_cell' }); // lake
  });

  it('magic wand: any of the 9 kinds', () => {
    const g = D('wand');
    expect(kindsForDie(g.dice, 3).sort()).toEqual([...ALL].sort());
    for (const k of ALL) {
      const r = applyIntent(g, 0, act(3, k, 1, rotWith(k, 3)));
      expect(r.ok, k).toBe(true);
    }
  });

  it('magic owl: one more copy of a track face, with duplicates removed', () => {
    const g = D('owl', ['straight', 'straight', 'curve']);
    expect(kindsForDie(g.dice, 3)).toEqual(['straight', 'curve']);
    expect(applyIntent(g, 0, act(3, 'curve', 1, 3)).ok).toBe(true);
    expect(applyIntent(g, 0, act(3, 'straight', 1, 1)).ok).toBe(true);
    expect(applyIntent(g, 0, act(3, 'switch', 1, 3))).toEqual({ ok: false, error: 'bad_kind' });
  });

  it('magic floo: on a station, twice (illegal), on the depot (illegal), bad die', () => {
    const g = D('floo');
    expect(kindsForDie(g.dice, 3)).toEqual([]);
    const r = applyIntent(g, 0, { t: 'act', action: { t: 'floo', die: 3, cell: 3 } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.players[0].board.floo).toEqual([3]);
    expect(applyIntent(r.state, 0, { t: 'act', action: { t: 'floo', die: 3, cell: 6 } })).toEqual({ ok: false, error: 'die_used' });
    const g2 = withBoard(g, 0, boardOf([], { floo: [3] }));
    expect(applyIntent(g2, 0, { t: 'act', action: { t: 'floo', die: 3, cell: 3 } })).toEqual({ ok: false, error: 'illegal_cell' });
    expect(applyIntent(g, 0, { t: 'act', action: { t: 'floo', die: 3, cell: 0 } })).toEqual({ ok: false, error: 'illegal_cell' });
    expect(applyIntent(g, 0, { t: 'act', action: { t: 'floo', die: 3, cell: 1 } })).toEqual({ ok: false, error: 'illegal_cell' });
    expect(applyIntent(g, 0, { t: 'act', action: { t: 'floo', die: 0, cell: 3 } } as never)).toEqual({ ok: false, error: 'bad_kind' });
    expect(applyIntent(g, 0, act(3, 'straight', 1, 1))).toEqual({ ok: false, error: 'bad_kind' });
    const all = withBoard(g, 0, boardOf([], { floo: [3, 6, 14, 20, 28, 34, 42, 48] }));
    expect(hasLegalAction(all, 0, 3)).toBe(false);
    expect(legalActions(all, 0, 3)).toEqual([]);
  });

  it('magic willow face: no kinds, die counts as used', () => {
    const g = D('willow');
    expect(kindsForDie(g.dice, 3)).toEqual([]);
    expect(usedDice(g.players[0], g.dice)).toEqual([false, false, false, true]);
    expect(applyIntent(g, 0, act(3, 'straight', 1, 1))).toEqual({ ok: false, error: 'die_used' });
  });

  it('legalActions are all accepted and use distinct rotations', () => {
    const g = D('wand');
    for (const die of [0, 1, 2, 3] as const) {
      const acts = legalActions(g, 0, die);
      expect(acts.length).toBeGreaterThan(0);
      for (const a of acts) expect(realApply(g, 0, { t: 'act', action: a }).ok).toBe(true);
    }
    expect(legalActions(g, 0, 0).every((a) => a.t === 'piece' && a.kind === 'straight')).toBe(true);
    const sw = legalActions(withDice(g, dice(['cross', 'cross', 'cross'], 'willow')), 0, 0);
    expect(new Set(sw.map((a) => (a.t === 'piece' ? a.rot : -1)))).toEqual(new Set([0]));
    expect(exitMask('cross', 0)).toBe(15);
  });
});

describe('willow phase', () => {
  const seed = findSeed((m) => m === 'willow');
  const w = game({ seed });

  it('starts in phase willow', () => {
    expect(w.phase).toBe('willow');
    expect(w.dice.magic).toBe('willow');
    expect(rollRound(seed, 1)).toEqual(w.dice);
  });

  it('legal targets: plain, free, not next to the depot', () => {
    const cells = legalWillowCells(w, 1);
    expect(cells.length).toBe(GRID * GRID - 17); // minus the 15 map features and the 2 cells next to the depot
    for (const bad of TS([0, 1, 7, 3, 8, 9, 17, 36, 14])) expect(cells).not.toContain(bad);
    const taken = withBoard(w, 1, boardOf([['straight', 22, 0]], { willows: [23] }));
    expect(legalWillowCells(taken, 1)).not.toContain(T(22));
    expect(legalWillowCells(taken, 1)).not.toContain(T(23));
  });

  it('picks are hidden by redactFor, private picks stay visible to their owner, input untouched', () => {
    deepFreeze(w);
    const a = applyIntent(w, 0, { t: 'willow', cell: 24 });
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    deepFreeze(a.state);
    expect(a.state.phase).toBe('willow');
    expect(a.state.players[0].willowPick).toBe(T(24));
    expect(redactFor(a.state, 1).players[0].willowPick).toBe(-1);
    expect(redactFor(a.state, 0).players[0].willowPick).toBe(T(24));
    expect(a.state.players[0].willowPick).toBe(T(24));
    expect(redactFor(w, 0)).toEqual(w);
  });

  it('errors: twice, bad cell, wrong phase', () => {
    const a = must(w, 0, { t: 'willow', cell: 24 });
    expect(applyIntent(a, 0, { t: 'willow', cell: 25 })).toEqual({ ok: false, error: 'already_done' });
    expect(applyIntent(w, 1, { t: 'willow', cell: 1 })).toEqual({ ok: false, error: 'illegal_cell' });
    expect(applyIntent(w, 1, { t: 'willow', cell: 3 })).toEqual({ ok: false, error: 'illegal_cell' });
    expect(applyIntent(w, 1, { t: 'willow', cell: 99 })).toEqual({ ok: false, error: 'bad_intent' });
    expect(applyIntent(w, 0, act(0, 'straight', 1, 1))).toEqual({ ok: false, error: 'wrong_phase' });
    expect(applyIntent(w, 0, { t: 'done' })).toEqual({ ok: false, error: 'wrong_phase' });
    expect(applyIntent(w, 0, { t: 'undo' })).toEqual({ ok: false, error: 'wrong_phase' });
    expect(applyIntent(game(), 0, { t: 'willow', cell: 24 })).toEqual({ ok: false, error: 'wrong_phase' });
  });

  it('both willows appear at once on the OTHER map; the magic die is spent', () => {
    const a = must(w, 0, { t: 'willow', cell: 24 }); // on seat 1's map
    const b = must(a, 1, { t: 'willow', cell: 25 }); // on seat 0's map
    expect(b.phase).toBe('place');
    expect(b.players[1].board.willows).toEqual([T(24)]);
    expect(b.players[0].board.willows).toEqual([T(25)]);
    expect(b.players[0].willowPick).toBeNull();
    expect(b.players[1].willowPick).toBeNull();
    expect(usedDice(b.players[0], b.dice)[3]).toBe(true);
    expect(legalActions(b, 0, 3)).toEqual([]);
    // the willow cell only takes tunnels
    const tracks = withDice(b, dice(['straight', 'straight', 'straight'], 'willow'));
    const b2 = withBoard(tracks, 0, { ...tracks.players[0].board, pieces: [{ cell: T(26), kind: 'straight', rot: 1, round: 1 }] });
    expect(canPlace(map, b2.players[0].board, 'straight', 25, 1)).toBe(false);
    expect(canPlace(map, b2.players[0].board, 'tunnelS', 25, 1)).toBe(true);
  });

  it('a player with no legal target auto-passes', () => {
    const cells = legalWillowCells(w, 1);
    const full: BoardState = { pieces: cells.map((c) => ({ cell: c, kind: 'straight' as const, rot: 0 as Rot, round: 1 })), floo: [], willows: [] };
    const g = withBoard(w, 1, full); // seat 0 has no legal target on seat 1's map
    expect(legalWillowCells(g, 1)).toEqual([]);
    const r = must(g, 1, { t: 'willow', cell: 24 });
    expect(r.phase).toBe('place');
    expect(r.players[0].board.willows).toEqual([T(24)]);
    expect(r.players[1].board.willows).toEqual([]);
    expect(applyIntent(g, 0, { t: 'willow', cell: 24 })).toEqual({ ok: false, error: 'illegal_cell' });
  });

  it('the following round with willow starts in phase willow after the previous round ends', () => {
    const s = findSeed((m) => m !== 'willow');
    let g = game({ seed: s });
    for (let r = 1; r < 7 && g.phase === 'place'; r++) {
      g = finishRound(g);
      if (g.phase === 'willow') {
        expect(g.dice.magic).toBe('willow');
        return;
      }
    }
  });
});

describe('undo, reset, done', () => {
  const base = (): GameState => withDice(game(), dice(['straight', 'curve', 'curve'], 'wand'));

  it('undo is a stack, reset empties it', () => {
    let g = base();
    g = must(g, 0, act(0, 'straight', 1, 1));
    g = must(g, 0, act(1, 'curve', 2, 1)); // S,E? faces nothing; curve rot1 = E,S : E faces station 3
    g = must(g, 0, act(3, 'straight', 10, 0));
    expect(g.players[0].pending.map((a) => a.die)).toEqual([0, 1, 3]);
    const u = must(g, 0, { t: 'undo' });
    expect(u.players[0].pending.map((a) => a.die)).toEqual([0, 1]);
    expect(u.players[0].board.pieces.map((p) => p.cell)).toEqual([1, 2]);
    expect(usedDice(u.players[0], u.dice)).toEqual([true, true, false, false]);
    const r = must(g, 0, { t: 'reset' });
    expect(r.players[0].pending).toEqual([]);
    expect(r.players[0].board.pieces).toEqual([]);
    expect(applyIntent(r, 0, { t: 'undo' })).toEqual({ ok: false, error: 'nothing_to_undo' });
    expect(applyIntent(r, 0, { t: 'reset' })).toEqual({ ok: false, error: 'nothing_to_undo' });
  });

  it('undo of a fireplace removes it', () => {
    let g = withDice(game(), dice(['straight', 'curve', 'curve'], 'floo'));
    g = must(g, 0, { t: 'act', action: { t: 'floo', die: 3, cell: 3 } });
    expect(g.players[0].board.floo).toEqual([3]);
    expect(must(g, 0, { t: 'undo' }).players[0].board.floo).toEqual([]);
  });

  it('done needs every die with a legal action to be used', () => {
    const g = base();
    expect(applyIntent(g, 0, { t: 'done' })).toEqual({ ok: false, error: 'must_place' });
    const part = must(g, 0, act(0, 'straight', 1, 1));
    expect(applyIntent(part, 0, { t: 'done' })).toEqual({ ok: false, error: 'must_place' });
  });

  it('a die without a legal action is skipped with no penalty', () => {
    const g0 = withDice(game(), dice(['straight', 'curve', 'curve'], 'floo'));
    const g = withBoard(readyToFinish(g0), 0, boardOf([], { floo: [3, 6, 14, 20, 28, 34, 42, 48] }));
    const gg = { ...g, players: [{ ...g.players[0], pending: g.players[0].pending.filter((a) => a.die !== 3) }, g.players[1]] as GameState['players'] };
    const r = must(gg, 0, { t: 'done' });
    expect(r.players[0].done).toBe(true);
    expect(r.players[0].skipped).toBe(1);
    expect(r.round).toBe(1);
    // the other seat sees 'done' and the round does not end yet
    expect(r.players[1].done).toBe(false);
  });

  it('already_done after done; the round ends when both are done', () => {
    const g = readyToFinish(game());
    const a = must(g, 0, { t: 'done' });
    for (const i of [{ t: 'done' }, { t: 'undo' }, { t: 'reset' }, act(0, 'straight', 1, 1)] as const) {
      expect(applyIntent(a, 0, i as never)).toEqual({ ok: false, error: 'already_done' });
    }
    const b = must(a, 1, { t: 'done' });
    expect(b.round).toBe(2);
    expect(b.dice).toEqual(rollRound(b.seed, 2));
    expect(b.players[0].rounds).toHaveLength(1);
    expect(b.players[0].pending).toEqual([]);
    expect(b.players[0].done).toBe(false);
  });

  it('is pure and never mutates frozen input', () => {
    const g = deepFreeze(clone(base()));
    expect(applyIntent(g, 0, act(0, 'straight', 1, 1)).ok).toBe(true);
    expect(applyIntent(g, 0, { t: 'done' }).ok).toBe(false);
  });
});
