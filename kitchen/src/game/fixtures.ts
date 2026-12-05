// Static sessions over real engine states, for layout work and the layout spec: `?fixture=roll|decide|buy|market|rich|lastchance|done` with ?debug.
import { chooseIntent } from '../ai/bots';
import { UK } from '../content/uk';
import { applyIntent, CONTENT, newGame, throwDice } from '../engine/engine';
import { viewFor } from '../engine/view';
import type { Session, Snapshot } from '../shared/session';
import type { GameState, Intent, LandmarkId, Seat } from '../shared/types';

export const FIXTURES = ['roll', 'decide', 'buy', 'market', 'rich', 'lastchance', 'extra', 'done'] as const;
export type FixtureName = typeof FIXTURES[number];

const NOW = 1_700_000_000_000;

function step(s: GameState, intent: Intent, seat: Seat): GameState {
  const r = applyIntent(CONTENT, s, seat, intent, NOW);
  if (!r.ok) throw new Error(`fixture: ${intent.t} rejected: ${r.error}`);
  return r.state;
}

/** Both seats play with the greedy bot until `stop` holds. */
function play(s: GameState, stop: (s: GameState) => boolean): GameState {
  let n = s;
  for (let guard = 0; guard < 1500 && n.phase === 'play' && !stop(n); guard++) n = step(n, chooseIntent(CONTENT, n, n.turn, 'greedy'), n.turn);
  return n;
}

/** A mid-game table where seat 0 is about to throw. */
function midGame(): GameState {
  return play(newGame(CONTENT, 21, { first: 0, now: NOW }), (s) => s.turnNo >= 16 && s.turn === 0 && s.step === 'roll' && !s.extra);
}

export function fixtureState(name: FixtureName): GameState {
  const s = midGame();
  switch (name) {
    case 'roll': return s;
    case 'decide': {
      const n: GameState = { ...s, marks: [[...s.marks[0].filter((m) => m !== 'stove' && m !== 'recipe'), 'stove', 'recipe'], s.marks[1]] };
      return step(n, { t: 'roll', dice: 2 }, 0);
    }
    case 'buy':
    case 'market': {
      const n = step(s, { t: 'roll', dice: 1 }, 0);
      return { ...n, coins: [name === 'buy' ? 4 : 14, n.coins[1]] };
    }
    case 'extra': {
      // the stove and the chef's table; the next two-dice throw is a double
      let seed = 1;
      while (throwDice(seed, s.throws + 1, 2)[0] !== throwDice(seed, s.throws + 1, 2)[1]) seed++;
      return { ...s, seed, marks: [['stove', 'table'], s.marks[1]], coins: [8, s.coins[1]] };
    }
    case 'rich': {
      const cards = { ...s.cards[0] };
      for (const id of ['herbs', 'hens', 'cheese', 'apiary', 'bakery', 'coffee', 'varenyky', 'borshch', 'kiosk', 'truck', 'sweets', 'blogger', 'inspector', 'banquet']) cards[id] = (cards[id] ?? 0) + (id === 'blogger' || id === 'inspector' || id === 'banquet' ? 1 : 2);
      const marks0: LandmarkId[] = ['stove', 'terrace', 'recipe', 'table'];
      return { ...s, cards: [cards, s.cards[1]], marks: [marks0, ['stove', 'terrace']], coins: [37, 14], supply: { ...s.supply } };
    }
    case 'lastchance': {
      return { ...s, first: 1, lastChance: true, marks: [['stove', 'terrace', 'recipe', 'table'], ['stove', 'terrace', 'recipe', 'table', 'star']], coins: [20, 9] };
    }
    case 'done': return play(s, () => false);
  }
}

export function createFixtureSession(name: FixtureName, who: string): Session {
  let state = fixtureState(name);
  const names: [string, string] = [who, UK.botNameGreedy];
  const subs = new Set<(s: Snapshot) => void>();
  let lastError: string | null = null;
  const build = (): Snapshot => ({
    status: 'game', link: 'local', mode: 'bot', botLevel: 'greedy', code: null, seat: 0, names, connected: [true, true], rooms: [],
    view: viewFor(CONTENT, state, 0), lastError,
  });
  let snap = build();
  return {
    get: () => snap,
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    create() { /* static */ },
    join() { /* static */ },
    send(intent) {
      const r = applyIntent(CONTENT, state, 0, intent, NOW);
      if (r.ok) { state = r.state; lastError = null; } else lastError = r.error;
      snap = build();
      for (const fn of [...subs]) fn(snap);
    },
    leave() { /* static */ },
    dispose() { subs.clear(); },
  };
}
