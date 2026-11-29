// Game state machine of «Нічний рейс» (PLAN-V2 2.3-2.7, 4.3). Pure; `applyIntent2` never mutates and never throws.
import { hash32, mulberry32, pickWeighted } from '../shared/rng';
import type { Rot, Seat } from '../shared/types';
import type {
  Action2, Dice2, Game2State, Intent2, IntentError2, Kind2, Layout2, Placed2, Player2, QuestId, Shape,
} from '../shared/types2';
import { ROUNDS2 } from '../shared/constants2';
import { drawLayout } from './layout';
import { canPlace2, hasLegalAction2, kindsForDie2, usedDice2 } from './legal';
import { canonOrient, isSpecial, KINDS2 } from './pieces';
import { drawQuests, questFulfilled } from './quests';
import { decideWinner2, finalScores } from './scoring';
import { TUNING2 } from './tuning';

/** Stateless: the same roll for both players, from the game seed and the round. */
export function rollRound2(seed: number, round: number): Dice2 {
  const rng = mulberry32(hash32(seed, 2, round));
  const rail = pickWeighted(rng, TUNING2.RAIL_WEIGHTS);
  const road = pickWeighted(rng, TUNING2.ROAD_WEIGHTS);
  const free = pickWeighted<Shape>(rng, TUNING2.FREE_WEIGHTS);
  const magic = pickWeighted(rng, TUNING2.MAGIC2_WEIGHTS);
  return { rail, road, free, magic };
}

export const freshPlayer2 = (): Player2 => ({
  pieces: [], pending: [], pendingCount: 0, done: false, specialsUsed: [], questsDone: {}, skipped: 0, ready: false,
});

/** Overrides are for tests and debug. */
export function newGame2(o: { seed: number; layout?: Layout2; quests?: [QuestId, QuestId, QuestId] }): Game2State {
  const rng = mulberry32(hash32(o.seed, 2, 0));
  const layout = drawLayout(rng);
  const quests = drawQuests(rng);
  return {
    v: 2, rules: 'night', seed: o.seed, layout: o.layout ?? layout, quests: o.quests ?? quests, round: 1, phase: 'place',
    dice: rollRound2(o.seed, 1), players: [freshPlayer2(), freshPlayer2()], final: null, winner: null,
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
  const adv = (p: Player2): Player2 => {
    const questsDone = { ...p.questsDone };
    for (const id of g.quests) if (questsDone[id] === undefined && questFulfilled(id, g.layout, p.pieces)) questsDone[id] = g.round;
    return { ...p, questsDone, pending: [], pendingCount: 0, done: false };
  };
  const players: [Player2, Player2] = [adv(g.players[0]), adv(g.players[1])];
  if (g.round >= ROUNDS2) return { ...g, players, phase: 'sealed' };
  const round = g.round + 1;
  return { ...g, players, round, dice: rollRound2(g.seed, round) };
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
    ...p, pieces: [...p.pieces, piece], pending: [...p.pending, stored], pendingCount: p.pending.length + 1,
    specialsUsed: a.t === 'special' ? [...p.specialsUsed, a.kind] : p.specialsUsed,
  };
  return { ok: true, state: withPlayer(g, seat, next) };
}

function act(g: Game2State, seat: Seat, a: Action2): Result {
  const p = g.players[seat];
  if (!a || typeof a !== 'object' || !isInt(a.cell, 0, 48) || !isInt(a.rot, 0, 3) || typeof a.flip !== 'boolean'
    || typeof a.kind !== 'string' || !kindSet.has(a.kind)) return fail('bad_intent');
  if (a.t === 'die') {
    if (!isInt(a.die, 0, 3)) return fail('bad_intent');
    if (usedDice2(p)[a.die]) return fail('die_used');
    if (!kindsForDie2(g.dice, a.die).includes(a.kind as never)) return fail('bad_kind');
    return place(g, seat, { t: 'die', die: a.die, kind: a.kind as never, cell: a.cell, rot: a.rot as Rot, flip: a.flip }, p);
  }
  if (a.t !== 'special') return fail('bad_intent');
  if (!isSpecial(a.kind as Kind2)) return fail('bad_kind');
  if (p.pending.some((x) => x.t === 'special')) return fail('special_round');
  if (p.specialsUsed.length >= TUNING2.SPECIALS_PER_GAME) return fail('special_limit');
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
    ...p, pieces: p.pieces.filter((q) => !(cells.has(q.cell) && q.round === g.round)), pending, pendingCount: pending.length,
    specialsUsed: p.specialsUsed.filter((k) => !specials.includes(k)),
  };
  return { ok: true, state: withPlayer(g, seat, next) };
}

function done(g: Game2State, seat: Seat): Result {
  const p = g.players[seat];
  const used = usedDice2(p);
  let skipped = 0;
  for (const d of [0, 1, 2, 3] as const) {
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
