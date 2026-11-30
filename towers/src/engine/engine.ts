// The game of «Лиса гора» around the core rules (docs/PLAN.md 2, 6): phases, intents, the log, the result.
// Pure: no I/O, no clock, no randomness beyond the seed.
import { RULES } from '../content/powers.ts';
import type {
  Cell, EndReason, GameOptions, GameState, GameView, Intent, IntentOutcome, PowerId, Result, Seat, Step, StepDone, TurnRecord, WitchIx,
} from '../shared/types.ts';
import { CELLS, encodeTurn, genTurns, isWin, makePos, NB, play, POWER_IDS, PUMPKIN, RULE_PARAMS, stepsOf, usesCharm, type Pos, type RuleParams } from './core.ts';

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

const other = (s: Seat): Seat => (s === 0 ? 1 : 0);

/**
 * A fresh game. Without charms it starts in 'setup'; with charms in 'pick': `RULES.pickOffer` charms from the seed lie on the
 * table, the second player picks first. `first` defaults to a coin flip from the seed.
 */
export function newGame(seed: number, o: { powers?: boolean; first?: Seat; game?: number; now?: number; pool?: readonly PowerId[] } = {}): GameState {
  const rnd = mulberry32(seed);
  const first: Seat = o.first ?? (rnd() < 0.5 ? 0 : 1);
  const opts: GameOptions = { powers: o.powers ?? false };
  const ids = [...(o.pool ?? POWER_IDS)];
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return {
    v: 1, seed, game: o.game ?? 0, opts, phase: opts.powers ? 'pick' : 'setup',
    board: new Array<number>(CELLS).fill(0), witches: [[-1, -1], [-1, -1]], powers: [null, null],
    offer: opts.powers ? ids.slice(0, RULES.pickOffer) : [],
    first, turn: opts.powers ? other(first) : first, charges: [0, 0], web: [-1, -1], turnNo: 0, log: [], seq: 0,
    winner: null, endReason: null, again: [false, false], nextPowers: opts.powers, startedAt: o.now ?? 0, finishedAt: null,
  };
}

export function posOf(s: Pick<GameState, 'board' | 'witches' | 'powers' | 'charges' | 'web'>): Pos {
  return makePos(s.board, s.witches, s.powers, s.charges, s.web);
}

/** Every legal complete turn of the seat to move, as step lists. Empty outside the play phase. */
export function legalTurns(s: Pick<GameState, 'phase' | 'board' | 'witches' | 'powers' | 'charges' | 'web' | 'turn'>, rp: RuleParams = RULE_PARAMS): number[] {
  return s.phase === 'play' ? genTurns(posOf(s), s.turn, [], rp) : [];
}

/** A step the player may take next. `charm` marks the step that spends the charm (shown only while the charm switch is on). */
export interface NextStep extends Step { charm: boolean }
export interface TurnOptions {
  next: NextStep[];    // every step that may follow the steps taken so far (no duplicates)
  canEnd: boolean;     // the steps taken so far are a complete legal turn
  wins: boolean;       // ...and that turn wins
}

/** What the player may do after `prefix` (the UI's highlights and the «Готово» button). `turns` comes from legalTurns. */
export function turnOptions(turns: readonly number[], prefix: readonly Step[]): TurnOptions {
  const pre = encodeTurn(prefix);
  const n = prefix.length;
  const mask = (1 << (9 * n)) - 1;
  const kinds = [null, 'move', 'build', 'butt', 'raze', 'web'] as const;
  const out: TurnOptions = { next: [], canEnd: false, wins: false };
  const plain = new Map<number, boolean>();      // step code -> some turn through it does not spend the charm
  let prefixPlain = false;                       // some turn through the prefix does not spend the charm
  for (const t of turns) {
    if ((stepsOf(t) & mask) !== pre) continue;
    if (!usesCharm(t)) prefixPlain = true;
    const b = n < 3 ? (t >> (9 * n)) & 511 : 0;
    if (b === 0) { out.canEnd = true; out.wins = isWin(t); continue; }
    plain.set(b, (plain.get(b) ?? false) || !usesCharm(t));
  }
  for (const [b, isPlain] of plain) {
    out.next.push({ k: kinds[b >> 6] as Step['k'], w: ((b >> 5) & 1) as WitchIx, c: b & 31, charm: prefixPlain && !isPlain });
  }
  return out;
}

/** Board and witches after some steps of `seat` (for the local preview of a turn in progress). Steps must be legal. */
export function afterSteps(s: Pick<GameState, 'board' | 'witches' | 'powers' | 'charges' | 'web'>, seat: Seat, steps: readonly Step[]): { board: number[]; witches: [[Cell, Cell], [Cell, Cell]]; done: StepDone[] } {
  const p = posOf(s);
  const done = runSteps(p, seat, steps);
  return { board: [...p.b], witches: [[p.w[0], p.w[1]], [p.w[2], p.w[3]]], done };
}

function runSteps(p: Pos, seat: Seat, steps: readonly Step[]): StepDone[] {
  const done: StepDone[] = [];
  for (const st of steps) {
    const wi = seat * 2 + st.w;
    const from = p.w[wi];
    if (st.k === 'move') {
      done.push({ k: 'move', w: st.w, from, to: st.c, fromLevel: p.b[from], toLevel: p.b[st.c], jump: !NB[from].includes(st.c) });
    } else if (st.k === 'build') {
      done.push({ k: 'build', w: st.w, at: st.c, level: p.b[st.c] + 1, self: st.c === from, far: st.c !== from && !NB[from].includes(st.c) });
    } else if (st.k === 'raze') {
      done.push({ k: 'raze', w: st.w, at: st.c, level: p.b[st.c] - 1 });
    } else if (st.k === 'web') {
      done.push({ k: 'web', w: st.w, at: st.c });
    } else {
      const to = st.c + (st.c - from);
      done.push({ k: 'butt', w: st.w, victim: (p.o[st.c] & 1) as WitchIx, from: st.c, to, fromLevel: p.b[st.c], toLevel: p.b[to] });
    }
    play(p, seat, encodeTurn([st]));
  }
  return done;
}

function validSteps(x: unknown): x is Step[] {
  if (!Array.isArray(x) || x.length < 1 || x.length > 3) return false;
  return x.every((s) => s !== null && typeof s === 'object'
    && (s.k === 'move' || s.k === 'build' || s.k === 'butt' || s.k === 'raze' || s.k === 'web') && (s.w === 0 || s.w === 1)
    && Number.isInteger(s.c) && s.c >= 0 && s.c < CELLS);
}

function finish(s: GameState, winner: Seat, reason: EndReason, now: number): void {
  s.phase = 'done'; s.winner = winner; s.endReason = reason; s.finishedAt = now;
  s.again = [false, false]; s.nextPowers = s.opts.powers;
}

/** Applies one intent of `seat`. Never mutates `state`. */
export function applyIntent(state: GameState, seat: Seat, intent: Intent, now = 0, rp: RuleParams = RULE_PARAMS): IntentOutcome {
  const s: GameState = structuredClone(state);
  const bad = (error: Extract<IntentOutcome, { ok: false }>['error']): IntentOutcome => ({ ok: false, error });
  if (intent === null || typeof intent !== 'object') return bad('unknown');

  if (intent.t === 'again' || intent.t === 'mode') {
    if (s.phase !== 'done') return bad('bad_phase');
    s.seq++;
    if (intent.t === 'mode') { s.nextPowers = intent.powers === true; s.again = [false, false]; return { ok: true, state: s }; }
    s.again[seat] = intent.on === true;
    if (s.again[0] && s.again[1]) {
      const loser = other(s.winner as Seat);
      const next = newGame((Math.imul(s.seed, 1664525) + 1013904223) >>> 0, { powers: s.nextPowers, first: loser, game: s.game + 1, now });
      next.seq = s.seq;
      return { ok: true, state: next };
    }
    return { ok: true, state: s };
  }

  if (intent.t === 'resign') {
    if (s.phase !== 'play') return bad('bad_phase');
    s.seq++;
    finish(s, other(seat), 'resign', now);
    return { ok: true, state: s };
  }

  if (s.phase === 'done') return bad('bad_phase');
  if (s.turn !== seat) return bad('not_your_turn');

  if (intent.t === 'pick') {
    if (s.phase !== 'pick') return bad('bad_phase');
    const k = s.offer.indexOf(intent.power);
    if (k < 0) return bad('not_on_offer');
    s.seq++;
    s.powers[seat] = intent.power;
    s.charges[seat] = rp.uses[intent.power];
    s.offer.splice(k, 1);
    if (s.powers[other(seat)] === null) s.turn = other(seat);
    else { s.phase = 'setup'; s.turn = s.first; s.offer = []; }
    return { ok: true, state: s };
  }

  if (intent.t === 'place') {
    if (s.phase !== 'setup') return bad('bad_phase');
    const c = intent.c;
    if (!Number.isInteger(c) || c < 0 || c >= CELLS || s.witches[0].includes(c) || s.witches[1].includes(c)) return bad('bad_cell');
    s.seq++;
    const w = (s.witches[seat][0] < 0 ? 0 : 1) as WitchIx;
    s.witches[seat][w] = c;
    s.log.push({ n: s.log.length + 1, seat, steps: [{ k: 'place', w, to: c }], win: false, charm: false });
    const placed = s.log.length;
    if (placed < RULES.setupOrder.length) s.turn = RULES.setupOrder[placed] === 0 ? s.first : other(s.first);
    else {
      s.phase = 'play'; s.turn = s.first;
      if (genTurns(posOf(s), s.turn, [], rp).length === 0) finish(s, other(s.turn), 'stuck', now);
    }
    return { ok: true, state: s };
  }

  if (intent.t === 'turn') {
    if (s.phase !== 'play') return bad('bad_phase');
    if (!validSteps(intent.steps)) return bad('illegal_turn');
    const p = posOf(s);
    const code = encodeTurn(intent.steps);
    const found = genTurns(p, seat, [], rp).find((t) => stepsOf(t) === code);
    if (found === undefined) return bad('illegal_turn');
    s.seq++;
    const done = runSteps(p, seat, intent.steps);
    s.board = [...p.b];
    s.witches = [[p.w[0], p.w[1]], [p.w[2], p.w[3]]];
    s.web = [p.web[0], p.web[1]];
    if (usesCharm(found)) s.charges[seat]--;
    s.turnNo++;
    const rec: TurnRecord = { n: s.log.length + 1, seat, steps: done, win: isWin(found), charm: usesCharm(found) };
    s.log.push(rec);
    if (isWin(found)) {
      finish(s, seat, 'climb', now);
      return { ok: true, state: s };
    }
    s.turn = other(seat);
    if (genTurns(posOf(s), s.turn, [], rp).length === 0) finish(s, seat, 'stuck', now);
    return { ok: true, state: s };
  }
  return bad('unknown');
}

export function resultOf(s: GameState): Result | null {
  if (s.phase !== 'done' || s.winner === null || s.endReason === null) return null;
  let floors = 0, pumpkins = 0;
  for (const b of s.board) { floors += Math.min(b, 3); if (b === PUMPKIN) pumpkins++; }
  const minutes = s.finishedAt === null ? 0 : Math.max(0, Math.round((s.finishedAt - s.startedAt) / 60000));
  return { winner: s.winner, reason: s.endReason, turns: s.turnNo, floors, pumpkins, minutes };
}

/** What a phone receives. Nothing is hidden. */
export function viewFor(s: GameState, seat: Seat): GameView {
  return {
    v: 1, game: s.game, opts: { ...s.opts }, phase: s.phase, you: seat, turn: s.turn, yourTurn: s.phase !== 'done' && s.turn === seat,
    first: s.first, board: [...s.board], witches: [[...s.witches[0]], [...s.witches[1]]] as GameView['witches'],
    powers: [...s.powers] as GameView['powers'], offer: [...s.offer], charges: [...s.charges] as [number, number], web: [...s.web] as [number, number], turnNo: s.turnNo,
    log: s.log.map((r) => ({ ...r, steps: r.steps.map((x) => ({ ...x })) })), last: s.log.length ? s.log[s.log.length - 1] : null,
    seq: s.seq, again: [...s.again] as [boolean, boolean], nextPowers: s.nextPowers, result: resultOf(s),
  };
}
