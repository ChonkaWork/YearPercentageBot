// Builds hand-made game states for tests: put cards where you want them, the rest goes to the deck.
import { CARDS, RULES, TASK_IDS, taskOf } from '../content/cards.ts';
import type { CardId, GameState, Intent, Seat, TaskId } from '../shared/types.ts';
import { applyIntent, newGame } from './engine.ts';

export interface Scene {
  row?: CardId[];                       // oldest first
  mine?: CardId[];                      // seat 0's fire
  theirs?: CardId[];                    // seat 1's fire
  tasks?: (TaskId | null)[];            // open jobs
  next?: CardId[];                      // the cards that come from the deck next, in this order
  nextTask?: TaskId;                    // the job that will be laid open next
  deckLeft?: number;                    // the rest of the deck counts as gone from the game
  done?: [TaskId[], TaskId[]];
  turn?: Seat;
  opener?: Seat;
  flipsLeft?: number;
}

export function scene(o: Scene): GameState {
  const s = newGame(RULES, 1, { first: o.opener ?? 0, now: 0 });
  const row = o.row ?? []; const mine = o.mine ?? []; const theirs = o.theirs ?? []; const next = o.next ?? [];
  const used = new Set([...row, ...mine, ...theirs, ...next]);
  if (used.size !== row.length + mine.length + theirs.length + next.length) throw new Error('scene: a card is used twice');
  const rest = CARDS.filter((c) => !used.has(c));
  const deckLeft = o.deckLeft ?? rest.length + next.length;
  const fill = rest.slice(0, Math.max(0, deckLeft - next.length));
  const done = o.done ?? [[], []];
  const tasks = o.tasks ?? ['t16', 't15', 't14'];
  const pile = TASK_IDS.filter((t) => !tasks.includes(t) && !done[0].includes(t) && !done[1].includes(t) && t !== o.nextTask);
  if (o.nextTask) pile.push(o.nextTask);
  const camp = (home: CardId[], d: TaskId[]) => ({ home: home.slice(), score: d.reduce((n, t) => n + taskOf(t).points, 0), done: d.slice() });
  const turn = o.turn ?? 0;
  return { ...s, deck: [...fill, ...next.slice().reverse()].slice(0, deckLeft), gone: rest.slice(fill.length), row: row.slice(), tasks: tasks.slice(),
    pile: tasks.includes(null) ? [] : pile, camps: [camp(mine, done[0]), camp(theirs, done[1])], turn, turnNo: turn === s.opener ? 11 : 12,
    flipsLeft: o.flipsLeft ?? 1, lastRound: deckLeft === 0, log: [], seq: 0 };
}

/** Applies an intent that must be legal. */
export function must(s: GameState, seat: Seat, intent: Intent, now = 0): GameState {
  const r = applyIntent(RULES, s, seat, intent, now);
  if (!r.ok) throw new Error(`${JSON.stringify(intent)}: ${r.error}`);
  return r.state;
}
