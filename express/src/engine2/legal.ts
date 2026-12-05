// Placing rule and legal actions (classic rules). Pure.
import type { Dir, Rot, Seat } from '../shared/types';
import type { Action2, Dice2, DieIndex, DieKind, Game2State, Kind2, Layout2, Placed2, Player2, SpecialKind } from '../shared/types2';
import { grid2, neighbour2, opposite, shapeOf } from './board';
import { exitAt } from './layout';
import { SPECIALS_PER_GAME, SPECIALS_PER_ROUND } from '../shared/constants2';
import { isFreeKind, orientsOf, SPECIAL_KINDS } from './pieces';

export type PlaceCheck = 'ok' | 'occupied' | 'no_link';

/**
 * `occupied`, then `no_link`. Expansions: a river piece or a lake shape needs no joined end at all. A bridge needs one end joined, and
 * either its river part or its route part may be that end; a pier needs its stem joined to a route or its water side joined to a lake.
 * A route needs at least one end that joins a board exit of its own net or an end of the same net on an
 * already drawn route. Ends that face anything else (the other net, a blank side, an empty cell) do not stop a placement; they are
 * simply not joined, and cost an error at the end of the game (`routeErrors`).
 */
export function canPlace2(layout: Layout2, pieces: Placed2[], kind: Kind2, cell: number, rot: Rot, flip: boolean): PlaceCheck {
  return checkIn(layout, grid2(pieces), kind, cell, rot, flip);
}

function checkIn(layout: Layout2, at: (Placed2 | null)[], kind: Kind2, cell: number, rot: Rot, flip: boolean): PlaceCheck {
  if (at[cell]) return 'occupied';
  if (isFreeKind(kind)) return 'ok';
  const facing = shapeOf(kind, rot, flip).facing;
  for (let d = 0; d < 4; d++) {
    const net = facing[d];
    if (net === null) continue;
    const be = exitAt(layout, cell, d as Dir);
    if (be && be.net === net) return 'ok';
    const n = neighbour2(cell, d as Dir);
    if (n === null) continue;
    const np = at[n];
    if (np && shapeOf(np.kind, np.rot, np.flip).facing[opposite(d)] === net) return 'ok';
  }
  return 'no_link';
}

/** The kinds a die can be drawn as: a die has exactly its face, the special die its transfer. Empty for an expansion die that is not rolled. */
export function kindsForDie2(dice: Dice2, die: DieIndex): DieKind[] {
  if (die < 3) return [dice.routes[die as 0 | 1 | 2]];
  if (die === 3) return [dice.special];
  if (die < 6) return dice.rivers ? [dice.rivers[die - 4]] : [];
  return dice.lakes ? [dice.lakes[die - 6]] : [];
}

/** Length 8: which dice this player has used this round (4 and 5 river dice, 6 and 7 lake dice). */
export function usedDice2(p: Player2): boolean[] {
  const used = [false, false, false, false, false, false, false, false];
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

function dieActions(g: Game2State, seat: Seat, die: DieIndex, first: boolean): Action2[] {
  const p = g.players[seat];
  if (g.phase !== 'place' || p.done || usedDice2(p)[die]) return [];
  return actionsFor(g, seat, kindsForDie2(g.dice, die), first,
    (kind, cell, rot, flip) => ({ t: 'die', die, kind: kind as DieKind, cell, rot, flip }));
}

/** Distinct orientations only. Empty when the die is used, the player is done or the phase is not `place`. */
export function legalActions2(g: Game2State, seat: Seat, die: DieIndex): Action2[] {
  return dieActions(g, seat, die, false);
}
export function hasLegalAction2(g: Game2State, seat: Seat, die: DieIndex): boolean {
  return dieActions(g, seat, die, true).length > 0;
}

/** `thisRound`: one special may still be placed this round. */
export function specialsLeft(p: Player2): { kinds: SpecialKind[]; thisRound: boolean } {
  const kinds = p.specialsUsed.length >= SPECIALS_PER_GAME ? [] : SPECIAL_KINDS.filter((k) => !p.specialsUsed.includes(k));
  const placedNow = p.pending.filter((a) => a.t === 'special').length;
  return { kinds, thisRound: kinds.length > 0 && placedNow < SPECIALS_PER_ROUND };
}

export function legalSpecials2(g: Game2State, seat: Seat): Action2[] {
  const p = g.players[seat];
  if (g.phase !== 'place' || p.done) return [];
  const sl = specialsLeft(p);
  if (!sl.thisRound) return [];
  return actionsFor(g, seat, sl.kinds, false, (kind, cell, rot, flip) => ({ t: 'special', kind: kind as SpecialKind, cell, rot, flip }));
}
