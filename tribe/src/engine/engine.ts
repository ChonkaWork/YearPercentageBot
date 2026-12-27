// The pure engine of «Два вогнища» (docs/PLAN.md 2 and 7). No I/O, no clock, no Math.random: everything random comes from
// the seed. `applyIntent` never mutates its input.
import { CARDS, RULES, TASK_IDS } from '../content/cards.ts';
import { shuffleWith, step } from '../shared/rng.ts';
import type { Camp, CardId, GameState, GameView, Intent, IntentError, IntentOutcome, LogEntry, Result, Rules, Seat, SeatScore } from '../shared/types.ts';
import { legalTurns, other, previewTurn, tableOf } from './rules.ts';

export { RULES };

type Entry = LogEntry extends infer E ? (E extends LogEntry ? Omit<E, 'seq' | 'turn' | 'seat'> : never) : never;

function write(rules: Rules, s: GameState, e: Entry): void {
  s.seq += 1;
  s.log.push({ ...e, seq: s.seq, seat: s.turn, turn: s.turnNo } as LogEntry);
  if (s.log.length > rules.logKeep) s.log.splice(0, s.log.length - rules.logKeep);
}

function cloneCamp(c: Camp): Camp { return { home: c.home.slice(), score: c.score, done: c.done.slice() }; }
function clone(s: GameState): GameState {
  return { ...s, deck: s.deck.slice(), pile: s.pile.slice(), row: s.row.slice(), tasks: s.tasks.slice(), gone: s.gone.slice(),
    camps: [cloneCamp(s.camps[0]), cloneCamp(s.camps[1])], log: s.log.slice(), again: [s.again[0], s.again[1]] };
}

export function newGame(rules: Rules, seed: number, opts: { first?: Seat; game?: number; now?: number } = {}): GameState {
  let rs = seed >>> 0;
  const coin = step(rs); rs = coin.a;
  const opener: Seat = opts.first ?? (coin.x < 0.5 ? 0 : 1);
  const deck = shuffleWith(CARDS, rs); rs = deck.a;
  const pile = shuffleWith(TASK_IDS, rs); rs = pile.a;
  const s: GameState = {
    v: 1, seed: seed >>> 0, rs, game: opts.game ?? 0, phase: 'play', turnNo: 0,
    deck: deck.items, pile: pile.items, row: [], tasks: [], gone: [],
    camps: [{ home: [], score: 0, done: [] }, { home: [], score: 0, done: [] }],
    opener, turn: opener, flipsLeft: 0, lastRound: false,
    log: [], seq: 0, again: [false, false], startedAt: opts.now ?? 0, finishedAt: null,
  };
  for (let i = 0; i < rules.openTasks; i++) s.tasks.push(s.pile.pop() ?? null);
  for (let i = 0; i < rules.rowStart; i++) s.row.push(s.deck.pop() as CardId);
  write(rules, s, { k: 'start', cards: s.row.slice() });
  beginTurn(rules, s);
  return s;
}

/** The next card of the deck walks onto the path; a ninth card pushes the oldest out of the game. */
function arrive(rules: Rules, s: GameState, look: boolean): void {
  const card = s.deck.pop() as CardId;
  s.row.push(card);
  write(rules, s, { k: 'arrive', card, look });
  if (s.row.length > rules.rowMax) {
    const cards = s.row.splice(0, s.row.length - rules.rowMax);
    s.gone.push(...cards);
    write(rules, s, { k: 'leave', cards });
  }
  if (s.deck.length === 0) { s.lastRound = true; write(rules, s, { k: 'last' }); }
}

function beginTurn(rules: Rules, s: GameState): void {
  s.turnNo += 1;
  s.flipsLeft = rules.flips;
  if (s.deck.length > 0) arrive(rules, s, false);
}

function endTurn(rules: Rules, s: GameState, now: number): void {
  if (s.lastRound && s.turn !== s.opener) {             // both have had equally many turns
    s.phase = 'done'; s.flipsLeft = 0; s.finishedAt = now; s.again = [false, false];
    return;
  }
  s.turn = other(s.turn);
  beginTurn(rules, s);
}

export function applyIntent(rules: Rules, state: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome {
  const fail = (error: IntentError): IntentOutcome => ({ ok: false, error });
  if (intent.t === 'again') {
    if (state.phase !== 'done') return fail('bad_phase');
    const s = clone(state);
    s.again[seat] = intent.on;
    if (s.again[0] && s.again[1]) {
      const first = other(resultOf(rules, state).winner);                       // the loser moves first
      const seed = (Math.imul(state.seed ^ 0x9e3779b9, 0x85ebca6b) + state.game + 1) >>> 0;
      return { ok: true, state: newGame(rules, seed, { first, game: state.game + 1, now }) };
    }
    return { ok: true, state: s };
  }
  if (intent.t !== 'flip' && intent.t !== 'call' && intent.t !== 'lure' && intent.t !== 'pass') return fail('unknown');
  if (state.phase !== 'play') return fail('bad_phase');
  if (state.turn !== seat) return fail('not_your_turn');
  if (intent.t === 'flip') {
    if (state.deck.length === 0) return fail('deck_empty');
    if (state.flipsLeft <= 0) return fail('no_flips');
    const s = clone(state);
    s.flipsLeft -= 1;
    arrive(rules, s, true);
    return { ok: true, state: s };
  }
  const out = previewTurn(rules, tableOf(state), seat, intent);
  if (!out.ok) return fail(out.error);
  const p = out.preview;
  const s = clone(state);
  const me = s.camps[seat];
  me.home = p.mine.slice();
  s.camps[other(seat)].home = p.theirs.slice();
  s.row = p.row.slice();
  if (p.cake) s.gone.push(p.cake);
  s.gone.push(...p.leave);
  if (intent.t === 'call') write(rules, s, { k: 'call', role: intent.role, cards: p.come });
  else if (intent.t === 'lure') write(rules, s, { k: 'lure', role: intent.role, card: p.come[0], cake: p.cake as CardId });
  else write(rules, s, { k: 'pass' });
  if (p.task !== null && p.slot !== null) {
    me.score += p.points;
    me.done.push(p.task);
    write(rules, s, { k: 'task', task: p.task, slot: p.slot, points: p.points, score: me.score, crew: p.crew });
  }
  if (p.back.length > 0) write(rules, s, { k: 'back', cards: p.back });
  if (p.leave.length > 0) write(rules, s, { k: 'leave', cards: p.leave });
  if (p.slot !== null) {
    const next = s.pile.pop() ?? null;
    s.tasks[p.slot] = next;
    if (next !== null) write(rules, s, { k: 'open', task: next, slot: p.slot });
  }
  endTurn(rules, s, now);
  return { ok: true, state: s };
}

/** Every legal intent of a seat right now (without `again`). Accepts a state or a view. */
export function legalIntents(rules: Rules, s: GameState | GameView, seat: Seat): Intent[] {
  if (s.phase !== 'play' || s.turn !== seat) return [];
  const t = 'you' in s ? s : tableOf(s);
  return legalTurns(rules, { ...t, flipsLeft: s.flipsLeft }, seat);
}

/** Every card of the state, wherever it is: always the 64 of the game, each once (tests, the sim and `plausibleGame`). */
export function allCards(s: GameState): CardId[] {
  return [...s.deck, ...s.row, ...s.gone, ...s.camps[0].home, ...s.camps[1].home];
}

const TITLE_BANDS = [10, 20, 30, 40];     // below 10 → 0, below 20 → 1, ... 40 and more → 4 (UK.titles)

export function resultOf(_rules: Rules, s: GameState): Result {
  const side = (c: Camp): SeatScore => ({ score: c.score, tasks: c.done.slice(), people: c.home.length });
  const scores: [SeatScore, SeatScore] = [side(s.camps[0]), side(s.camps[1])];
  let winner: Seat = other(s.opener);
  let decidedBy: Result['decidedBy'] = 'second';
  if (scores[0].score !== scores[1].score) { winner = scores[0].score > scores[1].score ? 0 : 1; decidedBy = 'points'; }
  else if (scores[0].people !== scores[1].people) { winner = scores[0].people > scores[1].people ? 0 : 1; decidedBy = 'people'; }
  const title = (n: number): number => TITLE_BANDS.filter((t) => n >= t).length;
  const minutes = s.finishedAt === null ? 0 : Math.max(1, Math.round((s.finishedAt - s.startedAt) / 60000));
  return { scores, winner, decidedBy, turns: s.turnNo, titles: [title(scores[0].score), title(scores[1].score)], minutes };
}
