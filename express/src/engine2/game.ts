// Game state machine of «Нічний рейс» (classic rules). Pure; `applyIntent2` never mutates and never throws.
import { hash32, mulberry32 } from '../shared/rng';
import type { Rot, Seat } from '../shared/types';
import type {
  Action2, BasicKind, Dice2, DieIndex, Expansions, Game2State, Intent2, IntentError2, Kind2, LakeDieKind, Layout2, Placed2, Player2,
  RiverKind, TransferKind,
} from '../shared/types2';
import {
  LAKE_DIE_FACES, RIVER_DIE_FACES, roundsFor, ROUTE_FACES, SPECIALS_PER_GAME, SPECIAL_DIE_FACES,
} from '../shared/constants2';
import { withAutoFill } from './lakes';
import { fixedLayout } from './layout';
import { canPlace2, hasLegalAction2, kindsForDie2, usedDice2 } from './legal';
import { canonOrient, isSpecial, KINDS2 } from './pieces';
import { decideWinner2, finalScores } from './scoring';

const SPECIAL_DIE: TransferKind[] = (Object.entries(SPECIAL_DIE_FACES) as [TransferKind, number][]).flatMap(([k, n]) => Array<TransferKind>(n).fill(k));

const facesOf = <K extends string>(counts: Record<K, number>): K[] => (Object.entries(counts) as [K, number][]).flatMap(([k, n]) => Array<K>(n).fill(k));
const RIVER_DIE: RiverKind[] = facesOf<RiverKind>(RIVER_DIE_FACES);
const LAKE_DIE: LakeDieKind[] = facesOf<LakeDieKind>(LAKE_DIE_FACES);
export const NO_EXPANSIONS: Expansions = { rivers: false, lakes: false };
/** Rounds of a game: 7, or 6 with any expansion. */
export const roundsOf = (g: { expansions: Expansions }): number => roundsFor(g.expansions);

/**
 * Stateless: the same roll for both players, from the game seed and the round. Three route dice, then the special die. The expansion
 * dice come from their own random streams, so the base dice of a seed are the same with or without an expansion.
 */
export function rollRound2(seed: number, round: number, exp: Expansions = NO_EXPANSIONS): Dice2 {
  const rng = mulberry32(hash32(seed, 2, round));
  const route = (): BasicKind => ROUTE_FACES[Math.floor(rng() * ROUTE_FACES.length)];
  const routes: [BasicKind, BasicKind, BasicKind] = [route(), route(), route()];
  const dice: Dice2 = { routes, special: SPECIAL_DIE[Math.floor(rng() * SPECIAL_DIE.length)] };
  if (exp.rivers) {
    const r = mulberry32(hash32(seed, 3, round));
    dice.rivers = [RIVER_DIE[Math.floor(r() * RIVER_DIE.length)], RIVER_DIE[Math.floor(r() * RIVER_DIE.length)]];
  }
  if (exp.lakes) {
    const r = mulberry32(hash32(seed, 4, round));
    dice.lakes = [LAKE_DIE[Math.floor(r() * LAKE_DIE.length)], LAKE_DIE[Math.floor(r() * LAKE_DIE.length)]];
  }
  return dice;
}

export const freshPlayer2 = (): Player2 => ({
  pieces: [], pending: [], pendingCount: 0, done: false, specialsUsed: [], skipped: 0, ready: false,
});

/** Overrides are for tests and debug. */
export function newGame2(o: { seed: number; layout?: Layout2; expansions?: Expansions }): Game2State {
  const expansions: Expansions = { rivers: o.expansions?.rivers === true, lakes: o.expansions?.lakes === true };
  return {
    v: 2, rules: 'night', expansions, seed: o.seed, layout: o.layout ?? fixedLayout(), round: 1, phase: 'place',
    dice: rollRound2(o.seed, 1, expansions), players: [freshPlayer2(), freshPlayer2()], final: null, winner: null,
  };
}

type Result = { ok: true; state: Game2State } | { ok: false; error: IntentError2 };
const fail = (error: IntentError2): Result => ({ ok: false, error });

const isInt = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;
const kindSet = new Set<string>(KINDS2);

function withPlayer(g: Game2State, seat: Seat, p: Player2): Game2State {
  const players: [Player2, Player2] = seat === 0 ? [p, g.players[1]] : [g.players[0], p];
  return { ...g, players };
}

function endRound(g: Game2State): Game2State {
  const adv = (p: Player2): Player2 => ({ ...p, pending: [], pendingCount: 0, done: false });
  const players: [Player2, Player2] = [adv(g.players[0]), adv(g.players[1])];
  if (g.round >= roundsOf(g)) return { ...g, players, phase: 'sealed' };
  const round = g.round + 1;
  return { ...g, players, round, dice: rollRound2(g.seed, round, g.expansions) };
}

function place(g: Game2State, seat: Seat, a: Action2, p: Player2): Result {
  const chk = canPlace2(g.layout, p.pieces, a.kind, a.cell, a.rot, a.flip);
  if (chk !== 'ok') return fail(chk);
  const c = canonOrient(a.kind, a.rot, a.flip);
  const piece: Placed2 = { cell: a.cell, kind: a.kind, rot: c.rot, flip: c.flip, round: g.round };
  const stored: Action2 = a.t === 'die'
    ? { t: 'die', die: a.die, kind: a.kind, cell: a.cell, rot: c.rot, flip: c.flip }
    : { t: 'special', kind: a.kind, cell: a.cell, rot: c.rot, flip: c.flip };
  const next: Player2 = {
    ...p, pieces: withAutoFill([...p.pieces, piece], g.round), pending: [...p.pending, stored], pendingCount: p.pending.length + 1,
    specialsUsed: a.t === 'special' ? [...p.specialsUsed, a.kind] : p.specialsUsed,
  };
  return { ok: true, state: withPlayer(g, seat, next) };
}

function act(g: Game2State, seat: Seat, a: Action2): Result {
  const p = g.players[seat];
  if (!a || typeof a !== 'object' || !isInt(a.cell, 0, 48) || !isInt(a.rot, 0, 3) || typeof a.flip !== 'boolean'
    || typeof a.kind !== 'string' || !kindSet.has(a.kind)) return fail('bad_intent');
  if (a.t === 'die') {
    if (!isInt(a.die, 0, 7)) return fail('bad_intent');
    if (usedDice2(p)[a.die]) return fail('die_used');
    if (!kindsForDie2(g.dice, a.die as DieIndex).includes(a.kind as never)) return fail('bad_kind');
    return place(g, seat, { t: 'die', die: a.die as DieIndex, kind: a.kind as never, cell: a.cell, rot: a.rot as Rot, flip: a.flip }, p);
  }
  if (a.t !== 'special') return fail('bad_intent');
  if (!isSpecial(a.kind as Kind2)) return fail('bad_kind');
  if (p.pending.some((x) => x.t === 'special')) return fail('special_round');
  if (p.specialsUsed.length >= SPECIALS_PER_GAME) return fail('special_limit');
  if (p.specialsUsed.includes(a.kind)) return fail('special_used');
  return place(g, seat, { t: 'special', kind: a.kind, cell: a.cell, rot: a.rot as Rot, flip: a.flip }, p);
}

function undo(g: Game2State, seat: Seat, all: boolean): Result {
  const p = g.players[seat];
  if (p.pending.length === 0) return fail('nothing_to_undo');
  const drop = all ? p.pending : p.pending.slice(-1);
  const cells = new Set(drop.map((a) => a.cell));
  const specials = drop.filter((a) => a.t === 'special').map((a) => a.kind);
  const pending = all ? [] : p.pending.slice(0, -1);
  const next: Player2 = {
    ...p, pieces: withAutoFill(p.pieces.filter((q) => !(cells.has(q.cell) && q.round === g.round)), g.round), pending, pendingCount: pending.length,
    specialsUsed: p.specialsUsed.filter((k) => !specials.includes(k)),
  };
  return { ok: true, state: withPlayer(g, seat, next) };
}

function done(g: Game2State, seat: Seat): Result {
  const p = g.players[seat];
  const used = usedDice2(p);
  let skipped = 0;
  for (const d of [0, 1, 2, 3] as const) {          // the expansion dice may always be skipped
    if (used[d]) continue;
    if (hasLegalAction2(g, seat, d)) return fail('must_place');
    skipped++;
  }
  const next = withPlayer(g, seat, { ...p, done: true, skipped: p.skipped + skipped });
  return { ok: true, state: next.players[0].done && next.players[1].done ? endRound(next) : next };
}

export function applyIntent2(g: Game2State, seat: Seat, intent: Intent2): Result {
  try {
    if (!intent || typeof intent !== 'object' || (seat !== 0 && seat !== 1)) return fail('bad_intent');
    const p = g.players[seat];
    switch (intent.t) {
      case 'ready': {
        if (g.phase !== 'sealed') return fail('wrong_phase');
        if (p.ready) return { ok: true, state: g };
        const s = withPlayer(g, seat, { ...p, ready: true });
        if (!(s.players[0].ready && s.players[1].ready)) return { ok: true, state: s };
        const final = finalScores(s);
        return { ok: true, state: { ...s, final, winner: decideWinner2(final), phase: 'over' } };
      }
      case 'act': case 'undo': case 'reset': case 'done':
        if (g.phase !== 'place') return fail('wrong_phase');
        if (p.done) return fail('already_done');
        if (intent.t === 'act') return act(g, seat, intent.action);
        if (intent.t === 'done') return done(g, seat);
        return undo(g, seat, intent.t === 'reset');
      default: return fail('bad_intent');
    }
  } catch {
    return fail('bad_intent');
  }
}

/** Hides the other seat's pieces of the current round while the phase is `place` (PLAN-V2 2.9). */
export function redactFor2(g: Game2State, seat: Seat): Game2State {
  if (g.phase !== 'place') return g;
  const o = seat === 0 ? 1 : 0;
  const p = g.players[o];
  const hidden = p.pending.filter((a) => a.t === 'special').map((a) => a.kind);
  const redacted: Player2 = {
    ...p, pieces: p.pieces.filter((q) => q.round !== g.round), pending: [],
    specialsUsed: p.specialsUsed.filter((k) => !hidden.includes(k as never)),
  };
  return withPlayer(g, o, redacted);
}
