// The rules of «Шито-крито» (docs/PLAN.md 2, 4). Pure: no I/O, no clock, no randomness beyond the seed.
import { PIECES, RULES } from '../content/pieces.ts';
import type {
  GameState, Intent, IntentOutcome, LastAction, PieceDef, PlayerState, Result, Rules, Seat, SeatScore,
} from '../shared/types.ts';
import { anyFit, countFilled, fitsAt, hasSquare, LATKA_CELLS, orient, stamp } from './geometry.ts';

export interface Content { rules: Rules; pieces: readonly PieceDef[] }
export const CONTENT: Content = { rules: RULES, pieces: PIECES };

/** Score bands for the quilt title in the result (index into UK.quiltTitles). */
export const TITLE_MIN = [-999, 0, 10, 20, 30] as const;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function def(c: Content, id: string): PieceDef | undefined {
  return c.pieces.find((p) => p.id === id);
}

function newPlayer(c: Content, thread: number): PlayerState {
  return { pos: 0, thread, spiders: 0, rows: new Array<number>(c.rules.grid).fill(0), placed: [], passes: 0, latky: 0, arrivedSeq: null };
}

/**
 * A fresh game in phase 'play'. The circle is a seeded shuffle, turned so that the start piece is the last one:
 * the moth sits right after it. `first` defaults to a coin flip from the seed.
 */
export function newGame(c: Content, seed: number, opts: { first?: Seat; game?: number; now?: number } = {}): GameState {
  const rnd = mulberry32(seed);
  const ids = c.pieces.map((p) => p.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const k = ids.indexOf(c.rules.startPiece);
  const circle = k < 0 ? ids : ids.slice(k + 1).concat(ids.slice(0, k + 1));
  const coin: Seat = rnd() < 0.5 ? 0 : 1;
  const first = opts.first ?? coin;
  const second: Seat = first === 0 ? 1 : 0;
  const players: [PlayerState, PlayerState] = [newPlayer(c, c.rules.startThread), newPlayer(c, c.rules.startThread)];
  players[second].thread += c.rules.secondSeatThread;
  return {
    v: 1, seed, game: opts.game ?? 0, phase: 'play', circle, players, first, turn: first, pending: 0,
    latky: [...c.rules.latky], cat: null, last: null, seq: 0, again: [false, false], startedAt: opts.now ?? 0, finishedAt: null,
  };
}

export function holesOf(c: Content, p: Pick<PlayerState, 'rows'>): number {
  return c.rules.grid * c.rules.grid - countFilled(p.rows);
}

/** Thread (= steps) the player to move would get for passing. */
export function passGain(c: Content, s: GameState): number {
  const me = s.players[s.turn];
  const other = s.players[s.turn === 0 ? 1 : 0];
  return Math.min(c.rules.end, other.pos + 1) - me.pos;
}

/** Who acts after `seat` has moved: the one behind; on the same space the one who arrived later, that is `seat`. */
function nextTurn(s: GameState, seat: Seat): Seat {
  const other: Seat = seat === 0 ? 1 : 0;
  return s.players[seat].pos <= s.players[other].pos ? seat : other;
}

/** Moves the token, pays the bells, picks up bonus patches. Mutates the (already cloned) state. */
function advance(c: Content, s: GameState, seat: Seat, to: number, last: LastAction): void {
  const me = s.players[seat];
  const from = me.pos;
  me.pos = to;
  last.from = from; last.to = to;
  last.bells = c.rules.bells.filter((b) => from < b && b <= to).length;
  last.income = last.bells * (c.rules.bellBase + me.spiders);
  me.thread += last.income;
  const taken = s.latky.filter((b) => from < b && b <= to);
  if (taken.length > 0) {
    s.latky = s.latky.filter((b) => !taken.includes(b));
    const room = holesOf(c, me);
    last.latky = Math.min(taken.length, room);   // a full quilt has nowhere to put it
    me.latky += last.latky;
    s.pending = last.latky;
  }
  if (to >= c.rules.end && me.arrivedSeq === null) me.arrivedSeq = s.seq;
}

function settle(c: Content, s: GameState, seat: Seat, now: number): void {
  if (s.pending > 0) { s.turn = seat; return; }
  if (s.players[0].pos >= c.rules.end && s.players[1].pos >= c.rules.end) {
    s.phase = 'done';
    s.finishedAt = now;
    return;
  }
  s.turn = nextTurn(s, seat);
}

function claimCat(c: Content, s: GameState, seat: Seat, last: LastAction): void {
  if (s.cat !== null) return;
  if (hasSquare(s.players[seat].rows, c.rules.catSize, c.rules.grid)) { s.cat = seat; last.cat = true; }
}

function cloneState(s: GameState): GameState {
  return {
    ...s,
    circle: [...s.circle],
    players: [
      { ...s.players[0], rows: [...s.players[0].rows], placed: [...s.players[0].placed] },
      { ...s.players[1], rows: [...s.players[1].rows], placed: [...s.players[1].placed] },
    ],
    latky: [...s.latky],
    again: [...s.again],
  };
}

export function applyIntent(c: Content, state: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome {
  const R = c.rules;
  if (intent.t === 'again') {
    if (state.phase !== 'done') return { ok: false, error: 'bad_phase' };
    const s = cloneState(state);
    s.again[seat] = intent.on === true;
    s.seq++;
    if (s.again[0] && s.again[1]) {
      // rematch: a new circle, the loser of this game moves first
      const first: Seat = resultOf(c, state).winner === 0 ? 1 : 0;
      const seed = (Math.imul(state.seed ^ 0x9e3779b9, 0x85ebca6b) + state.game + 1) >>> 0;
      return { ok: true, state: newGame(c, seed, { first, game: state.game + 1, now }) };
    }
    return { ok: true, state: s };
  }
  if (state.phase !== 'play') return { ok: false, error: 'bad_phase' };
  if (state.turn !== seat) return { ok: false, error: 'not_your_turn' };

  const s = cloneState(state);
  const me = s.players[seat];
  const other = s.players[seat === 0 ? 1 : 0];
  s.seq++;
  const last: LastAction = { seq: s.seq, seat, kind: 'pass', piece: null, from: me.pos, to: me.pos, paid: 0, earned: 0, bells: 0, income: 0, latky: 0, cat: false };
  s.last = last;

  if (intent.t === 'patch') {
    if (s.pending <= 0) return { ok: false, error: 'no_patch' };
    const o = orient(LATKA_CELLS, 0, false);
    if (!fitsAt(me.rows, o, intent.x, intent.y, R.grid)) return { ok: false, error: 'no_fit' };
    me.rows = stamp(me.rows, o, intent.x, intent.y);
    me.placed.push({ piece: 'latka', rot: 0, flip: false, x: intent.x, y: intent.y, seq: s.seq });
    s.pending--;
    last.kind = 'patch';
    claimCat(c, s, seat, last);
    settle(c, s, seat, now);
    return { ok: true, state: s };
  }

  if (s.pending > 0) return { ok: false, error: 'patch_first' };

  if (intent.t === 'pass') {
    const to = Math.min(R.end, other.pos + 1);
    const steps = to - me.pos;
    me.thread += steps;
    me.passes++;
    last.earned = steps;
    advance(c, s, seat, to, last);
    settle(c, s, seat, now);
    return { ok: true, state: s };
  }

  if (intent.t === 'buy') {
    const idx = s.circle.indexOf(intent.piece);
    const d = def(c, intent.piece);
    if (!d || idx < 0 || idx >= R.window) return { ok: false, error: 'not_for_sale' };
    if (me.thread < d.cost) return { ok: false, error: 'no_thread' };
    if (![0, 1, 2, 3].includes(intent.rot) || typeof intent.flip !== 'boolean') return { ok: false, error: 'no_fit' };
    const o = orient(d.cells, intent.rot, intent.flip);
    if (!fitsAt(me.rows, o, intent.x, intent.y, R.grid)) return { ok: false, error: 'no_fit' };
    me.thread -= d.cost;
    me.rows = stamp(me.rows, o, intent.x, intent.y);
    me.spiders += d.spiders;
    me.placed.push({ piece: d.id, rot: intent.rot, flip: intent.flip, x: intent.x, y: intent.y, seq: s.seq });
    // the moth lands where the patch was: everything it flew over goes to the far end of the line
    s.circle = s.circle.slice(idx + 1).concat(s.circle.slice(0, idx));
    last.kind = 'buy'; last.piece = d.id; last.paid = d.cost;
    claimCat(c, s, seat, last);
    advance(c, s, seat, Math.min(R.end, me.pos + d.time), last);
    settle(c, s, seat, now);
    return { ok: true, state: s };
  }
  return { ok: false, error: 'unknown' };
}

/** The pieces for sale and whether the player to move can take each of them. */
export function offersOf(c: Content, s: GameState): { piece: string; affordable: boolean; fits: boolean }[] {
  const me = s.players[s.turn];
  return s.circle.slice(0, c.rules.window).map((id) => {
    const d = def(c, id)!;
    return { piece: id, affordable: me.thread >= d.cost, fits: anyFit(me.rows, d, c.rules.grid) };
  });
}

export function scoreOf(c: Content, s: GameState, seat: Seat): SeatScore {
  const p = s.players[seat];
  const holes = holesOf(c, p);
  const holePenalty = holes * c.rules.holePenalty;
  const cat = s.cat === seat ? c.rules.catBonus : 0;
  return {
    thread: p.thread, holes, holePenalty, cat, total: p.thread + cat - holePenalty,
    spiders: p.spiders, patches: p.placed.length, passes: p.passes,
  };
}

/** Final result. Higher total wins; equal totals go to the seat named by rules.tieTo (the second mover). */
export function resultOf(c: Content, s: GameState): Result {
  const a = scoreOf(c, s, 0);
  const b = scoreOf(c, s, 1);
  const second: Seat = s.first === 0 ? 1 : 0;
  let winner: Seat = c.rules.tieTo === 'second' ? second : s.first;
  let decidedBy: Result['decidedBy'] = 'tie';
  if (a.total !== b.total) { winner = a.total > b.total ? 0 : 1; decidedBy = 'score'; }
  const title = (t: number): number => {
    let i = 0;
    for (let k = 0; k < TITLE_MIN.length; k++) if (t >= TITLE_MIN[k]) i = k;
    return i;
  };
  const minutes = s.finishedAt === null ? 0 : Math.max(0, Math.round((s.finishedAt - s.startedAt) / 60000));
  return { scores: [a, b], winner, decidedBy, titles: [title(a.total), title(b.total)], minutes };
}
