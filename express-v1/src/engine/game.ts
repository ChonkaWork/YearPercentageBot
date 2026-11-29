import { ROUNDS } from '../shared/constants';
import { TUNING } from './tuning';
import { hash32, mulberry32, pickWeighted } from '../shared/rng';
import type {
  Action, BoardState, Dice, GameState, Intent, IntentError, MagicFace, MapPair, PieceKind, PlayerState,
  Seat, TrackFace,
} from '../shared/types';
import { CELLS, emptyBoard, mapIndex } from './board';
import { hasLegalAction, kindsForDie, legalWillowCells, usedDice } from './legal';
import type { DieIndex } from './legal';
import { canPlace } from './legal';
import { PIECE_KINDS } from './pieces';
import { drawOrders, orderFulfilled } from './orders';
import { decideWinner, finalScore, scoreRound } from './scoring';

/** Magic die of one round before the floo cap (the pre-fix roll, kept so every other face stays as it was). */
function rawRoll(seed: number, round: number): Dice {
  const rng = mulberry32(hash32(seed, round));
  const track: TrackFace[] = [];
  for (let i = 0; i < 3; i++) track.push(pickWeighted(rng, TUNING.TRACK_WEIGHTS));
  const magic = pickWeighted(rng, TUNING.MAGIC_WEIGHTS);
  return { track: track as Dice['track'], magic };
}

function rollMagic(seed: number, round: number, flooSeen: boolean): MagicFace {
  const raw = rawRoll(seed, round).magic;
  if (raw !== 'floo' || !flooSeen) return raw;
  const rest: Partial<Record<MagicFace, number>> = { ...TUNING.MAGIC_WEIGHTS };
  delete rest.floo;
  return pickWeighted(mulberry32(hash32(seed, round, 0xf100)), rest as Record<Exclude<MagicFace, 'floo'>, number>);
}

/**
 * Pure and stateless per call. The floo face may come up at most once per game: when an earlier round of this game already
 * showed floo, the magic die re-rolls from a derived seed among the other faces. Both seats share the dice, so it stays symmetric.
 */
export function rollRound(seed: number, round: number): Dice {
  let flooSeen = false;
  for (let r = 1; r < round; r++) if (rollMagic(seed, r, flooSeen) === 'floo') flooSeen = true;
  return { track: rawRoll(seed, round).track, magic: rollMagic(seed, round, flooSeen) };
}

function freshPlayer(): PlayerState {
  return { board: emptyBoard(), pending: [], done: false, willowPick: null, rounds: [], ordersDone: {}, skipped: 0 };
}

/** `sameMap`: both seats play the same map (the pair's A, or B when `swap`); otherwise seat 0 and 1 get the pair's two maps. */
export function newGame(o: { seed: number; pair: MapPair; swap: boolean; sameMap?: boolean }): GameState {
  const rng = mulberry32(hash32(o.seed, 0));
  const orders = drawOrders(rng);
  const dice = rollRound(o.seed, 1);
  const g: GameState = {
    v: 1,
    seed: o.seed,
    pairId: o.pair.id,
    maps: o.sameMap ? (o.swap ? [o.pair.b, o.pair.b] : [o.pair.a, o.pair.a]) : o.swap ? [o.pair.b, o.pair.a] : [o.pair.a, o.pair.b],
    orders,
    round: 1,
    phase: dice.magic === 'willow' ? 'willow' : 'place',
    dice,
    players: [freshPlayer(), freshPlayer()],
    final: null,
    winner: null,
  };
  return settleWillow(g);
}

type Result = { ok: true; state: GameState } | { ok: false; error: IntentError };
const fail = (error: IntentError): Result => ({ ok: false, error });
const ok = (state: GameState): Result => ({ ok: true, state });

const other = (s: Seat): Seat => (s === 0 ? 1 : 0);

function withPlayer(g: GameState, seat: Seat, p: PlayerState): GameState {
  const players: [PlayerState, PlayerState] = seat === 0 ? [p, g.players[1]] : [g.players[0], p];
  return { ...g, players };
}

/** If both players have picked (or cannot pick), plant the willows and enter the place phase. */
function settleWillow(g: GameState): GameState {
  if (g.phase !== 'willow') return g;
  const resolved = (s: Seat): boolean => g.players[s].willowPick !== null || legalWillowCells(g, other(s)).length === 0;
  if (!resolved(0) || !resolved(1)) return g;
  const players = g.players.map((p, s) => {
    const pickOnMe = g.players[other(s as Seat)].willowPick;
    const board: BoardState = pickOnMe === null ? p.board : { ...p.board, willows: [...p.board.willows, pickOnMe] };
    return { ...p, board, willowPick: null };
  }) as [PlayerState, PlayerState];
  return { ...g, players, phase: 'place' };
}

const isInt = (x: unknown, lo: number, hi: number): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

/** Shape check of an action; returns null when malformed. */
function parseAction(a: unknown): Action | null {
  if (!isObj(a) || !isInt(a.die, 0, 3) || !isInt(a.cell, 0, CELLS - 1)) return null;
  if (a.t === 'floo') return { t: 'floo', die: a.die as 3, cell: a.cell };
  if (a.t === 'piece') {
    if (typeof a.kind !== 'string' || !PIECE_KINDS.includes(a.kind as PieceKind) || !isInt(a.rot, 0, 3)) return null;
    return { t: 'piece', die: a.die as DieIndex, kind: a.kind as PieceKind, cell: a.cell, rot: a.rot as 0 | 1 | 2 | 3 };
  }
  return null;
}

export function applyIntent(g: GameState, seat: Seat, intent: Intent): Result {
  try {
    return apply(g, seat, intent);
  } catch {
    return fail('bad_intent');
  }
}

function apply(g: GameState, seat: Seat, intent: Intent): Result {
  if (seat !== 0 && seat !== 1) return fail('bad_intent');
  if (!isObj(intent)) return fail('bad_intent');
  const p = g.players[seat];
  switch (intent.t) {
    case 'willow': {
      if (!isInt(intent.cell, 0, CELLS - 1)) return fail('bad_intent');
      if (g.phase !== 'willow') return fail('wrong_phase');
      if (p.willowPick !== null) return fail('already_done');
      if (!legalWillowCells(g, other(seat)).includes(intent.cell)) return fail('illegal_cell');
      return ok(settleWillow(withPlayer(g, seat, { ...p, willowPick: intent.cell })));
    }
    case 'act': {
      if (g.phase !== 'place') return fail('wrong_phase');
      if (p.done) return fail('already_done');
      const a = parseAction(intent.action);
      if (!a) return fail('bad_intent');
      if (usedDice(p, g.dice)[a.die]) return fail('die_used');
      const map = g.maps[seat];
      if (a.t === 'floo') {
        if (a.die !== 3 || g.dice.magic !== 'floo') return fail('bad_kind');
        if (!mapIndex(map).station[a.cell] || p.board.floo.includes(a.cell)) return fail('illegal_cell');
        const board = { ...p.board, floo: [...p.board.floo, a.cell] };
        return ok(withPlayer(g, seat, { ...p, board, pending: [...p.pending, a] }));
      }
      if (!kindsForDie(g.dice, a.die).includes(a.kind)) return fail('bad_kind');
      if (!canPlace(map, p.board, a.kind, a.cell, a.rot)) return fail('illegal_cell');
      const board = { ...p.board, pieces: [...p.board.pieces, { cell: a.cell, kind: a.kind, rot: a.rot, round: g.round }] };
      return ok(withPlayer(g, seat, { ...p, board, pending: [...p.pending, a] }));
    }
    case 'undo':
    case 'reset': {
      if (g.phase !== 'place') return fail('wrong_phase');
      if (p.done) return fail('already_done');
      if (p.pending.length === 0) return fail('nothing_to_undo');
      const drop = intent.t === 'undo' ? [p.pending[p.pending.length - 1]] : p.pending;
      let pieces = p.board.pieces, floo = p.board.floo;
      for (const a of drop) {
        if (a.t === 'floo') floo = floo.filter((c) => c !== a.cell);
        else pieces = pieces.filter((q) => q.cell !== a.cell);
      }
      const pending = intent.t === 'undo' ? p.pending.slice(0, -1) : [];
      return ok(withPlayer(g, seat, { ...p, board: { ...p.board, pieces, floo }, pending }));
    }
    case 'done': {
      if (g.phase !== 'place') return fail('wrong_phase');
      if (p.done) return fail('already_done');
      const used = usedDice(p, g.dice);
      let unused = 0;
      for (let d = 0; d < 4; d++) {
        if (used[d]) continue;
        if (hasLegalAction(g, seat, d as DieIndex)) return fail('must_place');
        unused++;
      }
      const next = withPlayer(g, seat, { ...p, done: true, skipped: p.skipped + unused });
      return ok(next.players[0].done && next.players[1].done ? endRound(next) : next);
    }
    default:
      return fail('bad_intent');
  }
}

function endRound(g: GameState): GameState {
  // 1-2: record newly fulfilled orders for both players first, then score.
  const withOrders = g.players.map((p, s) => {
    const ordersDone = { ...p.ordersDone };
    for (const id of g.orders) {
      if (ordersDone[id] === undefined && orderFulfilled(id, g.maps[s], p.board)) ordersDone[id] = g.round;
    }
    return { ...p, ordersDone };
  }) as [PlayerState, PlayerState];
  const scored: GameState = { ...g, players: withOrders };
  // 3: push scores, clear the round state.
  const players = withOrders.map((p, s) => ({
    ...p, rounds: [...p.rounds, scoreRound(scored, s as Seat)], pending: [], done: false, willowPick: null,
  })) as unknown as [PlayerState, PlayerState];
  const after: GameState = { ...scored, players };
  if (g.round === ROUNDS) {
    const final: [ReturnType<typeof finalScore>, ReturnType<typeof finalScore>] = [finalScore(after, 0), finalScore(after, 1)];
    return { ...after, phase: 'over', final, winner: decideWinner(after) };
  }
  const round = g.round + 1;
  const dice = rollRound(g.seed, round);
  return settleWillow({ ...after, round, dice, phase: dice.magic === 'willow' ? 'willow' : 'place' });
}

/** Hides the other seat's pending willow pick (-1 = picked, hidden). */
export function redactFor(g: GameState, seat: Seat): GameState {
  const o = other(seat);
  const op = g.players[o];
  if (op.willowPick === null) return g;
  return withPlayer(g, o, { ...op, willowPick: -1 });
}
