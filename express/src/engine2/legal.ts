// Placing rule and legal actions (PLAN-V2 2.3, 2.5). Pure.
import type { Dir, Rot, Seat } from '../shared/types';
import type { Action2, Dice2, DieKind, Game2State, Kind2, Layout2, Placed2, Player2, SpecialKind } from '../shared/types2';
import { grid2, neighbour2, opposite, shapeOf } from './board';
import { exitAt } from './layout';
import { DIE_KINDS, orientsOf, SPECIAL_KINDS } from './pieces';
import { TUNING2 } from './tuning';

export type PlaceCheck = 'ok' | 'occupied' | 'mismatch' | 'no_link';

/** `occupied`, then `mismatch`, then `no_link` (PLAN-V2 2.5). Nothing else is checked. */
export function canPlace2(layout: Layout2, pieces: Placed2[], kind: Kind2, cell: number, rot: Rot, flip: boolean): PlaceCheck {
  return checkIn(layout, grid2(pieces), kind, cell, rot, flip);
}

function checkIn(layout: Layout2, at: (Placed2 | null)[], kind: Kind2, cell: number, rot: Rot, flip: boolean): PlaceCheck {
  if (at[cell]) return 'occupied';
  const facing = shapeOf(kind, rot, flip).facing;
  let linked = false;
  for (let d = 0; d < 4; d++) {
    const net = facing[d];
    if (net === null) continue;
    const be = exitAt(layout, cell, d as Dir);
    if (be) {
      if (be.net !== net) return 'mismatch';
      linked = true;
    }
    const n = neighbour2(cell, d as Dir);
    if (n === null) continue;
    const np = at[n];
    if (!np) continue;
    const back = shapeOf(np.kind, np.rot, np.flip).facing[opposite(d)];
    if (back === null) continue;
    if (back !== net) return 'mismatch';
    linked = true;
  }
  return linked ? 'ok' : 'no_link';
}

const uniq = (a: DieKind[]): DieKind[] => a.filter((k, i) => a.indexOf(k) === i);

export function kindsForDie2(dice: Dice2, die: 0 | 1 | 2 | 3): DieKind[] {
  const free = (): DieKind[] => [`rail${dice.free}` as DieKind, `road${dice.free}` as DieKind];
  switch (die) {
    case 0: return [dice.rail];
    case 1: return [dice.road];
    case 2: return free();
    default:
      if (dice.magic === 'owl') return uniq([dice.rail, dice.road, ...free()]);
      if (dice.magic === 'wand') return DIE_KINDS.slice();
      return [dice.magic];
  }
}

/** Length 4: which dice this player has used this round. */
export function usedDice2(p: Player2): boolean[] {
  const used = [false, false, false, false];
  for (const a of p.pending) if (a.t === 'die') used[a.die] = true;
  return used;
}

function actionsFor(g: Game2State, seat: Seat, kinds: Kind2[], first: boolean, mk: (kind: Kind2, cell: number, rot: Rot, flip: boolean) => Action2): Action2[] {
  const at = grid2(g.players[seat].pieces);
  const out: Action2[] = [];
  for (const kind of kinds) {
    const orients = orientsOf(kind);
    for (let cell = 0; cell < 49; cell++) {
      for (const o of orients) {
        if (checkIn(g.layout, at, kind, cell, o.rot, o.flip) === 'ok') {
          out.push(mk(kind, cell, o.rot, o.flip));
          if (first) return out;
        }
      }
    }
  }
  return out;
}

function dieActions(g: Game2State, seat: Seat, die: 0 | 1 | 2 | 3, first: boolean): Action2[] {
  const p = g.players[seat];
  if (g.phase !== 'place' || p.done || usedDice2(p)[die]) return [];
  return actionsFor(g, seat, kindsForDie2(g.dice, die), first,
    (kind, cell, rot, flip) => ({ t: 'die', die, kind: kind as DieKind, cell, rot, flip }));
}

/** Distinct orientations only. Empty when the die is used, the player is done or the phase is not `place`. */
export function legalActions2(g: Game2State, seat: Seat, die: 0 | 1 | 2 | 3): Action2[] {
  return dieActions(g, seat, die, false);
}
export function hasLegalAction2(g: Game2State, seat: Seat, die: 0 | 1 | 2 | 3): boolean {
  return dieActions(g, seat, die, true).length > 0;
}

/** `thisRound`: one special may still be placed this round. */
export function specialsLeft(p: Player2): { kinds: SpecialKind[]; thisRound: boolean } {
  const kinds = p.specialsUsed.length >= TUNING2.SPECIALS_PER_GAME ? [] : SPECIAL_KINDS.filter((k) => !p.specialsUsed.includes(k));
  const placedNow = p.pending.filter((a) => a.t === 'special').length;
  return { kinds, thisRound: kinds.length > 0 && placedNow < TUNING2.SPECIALS_PER_ROUND };
}

export function legalSpecials2(g: Game2State, seat: Seat): Action2[] {
  const p = g.players[seat];
  if (g.phase !== 'place' || p.done) return [];
  const sl = specialsLeft(p);
  if (!sl.thisRound) return [];
  return actionsFor(g, seat, sl.kinds, false, (kind, cell, rot, flip) => ({ t: 'special', kind: kind as SpecialKind, cell, rot, flip }));
}
