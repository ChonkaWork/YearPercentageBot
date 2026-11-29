// Fixture views behind `?debug&fixture=name` (docs/PLAN.md 12): hand-built or taken from the given engine and bots.
// The session answers intents with the real engine, so a fixture is also a playground. Loaded only with ?fixture.
import { botStep } from '../ai/bots';
import { newGame, applyIntent, applyIntentMut } from '../engine/engine';
import { viewFor } from '../engine/view';
import type { Session, Snapshot } from '../shared/session';
import type { GameState, Intent, Seat, Unit } from '../shared/types';
import { attach } from '../game/sessionHost';
import { useApp } from '../state/store';

export const FIXTURES = ['setup', 'recruit-early', 'recruit-full', 'bonus', 'battle-mid', 'battle-end', 'result'] as const;
export type FixtureName = (typeof FIXTURES)[number];

const SEED = 7;
export const BATTLE_FIXTURE_ROUND = 6;       // the round whose battle the battle fixtures show
export const BATTLE_FIXTURE_BEAT = 7;        // battle-mid is frozen at the start of this beat

function botTurn(s: GameState, seat: Seat): void {
  for (let i = 0; i < 200; i++) {
    const v = viewFor(s, seat);
    if (v.phase !== 'recruit' || v.me.ready) return;
    const intent = botStep(v, 'manager');
    if (applyIntentMut(s, seat, intent)) return;
  }
}

/** Plays two manager bots to the start of `round` (both have sent `seen` unless `keepBattle`). */
function playTo(seed: number, round: number, keepBattle = false): GameState {
  const s = newGame(seed);
  applyIntentMut(s, 0, { t: 'start', on: true });
  applyIntentMut(s, 1, { t: 'start', on: true });
  for (let guard = 0; guard < 60 && s.phase === 'recruit' && s.round < round; guard++) {
    botTurn(s, 0); botTurn(s, 1);
    if (s.round >= round && keepBattle) break;
    applyIntentMut(s, 0, { t: 'seen' }); applyIntentMut(s, 1, { t: 'seen' });
  }
  return s;
}

let uid = 9000;
const unit = (id: string, o: Partial<Unit> & { gold?: boolean } = {}): Unit => ({ uid: uid++, id, gold: false, atk: 0, hp: 0, kw: [], temp: [], ...o });

function craftFull(s: GameState, coinsOverride?: number): GameState {
  const p = s.players[0];
  p.floor = 4; p.upCost = 5; p.coins = coinsOverride ?? 7; s.players[1].ready = false; p.frozen = false; p.shredded = false; p.ready = false;
  p.board = [
    unit('jim', { atk: 5, hp: 4 }), unit('kevin', { atk: 2, hp: 3 }), unit('kevin', { atk: 2, hp: 3 }),
    unit('dwight', { gold: true, atk: 8, hp: 8 }), unit('darryl', { atk: 3, hp: 7, kw: ['taunt'] }),
    unit('karen', { atk: 6, hp: 7, kw: ['overtime'], temp: ['shield'] }), unit('chad', { atk: 5, hp: 6, kw: ['taunt', 'shield', 'reborn'] }),
  ];
  p.staff = ['kevin', 'jim', 'erin', 'hide', 'mose'];
  p.cards = ['dundie', 'party', 'sicknote'];
  p.hand = ['training', 'sicknote'];
  p.played = ['coffee', 'coffee', 'spam', 'bonus', 'client', 'reminder'];
  p.events = [{ card: 'reminder', ally: false }];
  p.bonus = null;
  s.round = 9;
  s.players[1].health = 27; s.players[0].health = 33;
  return s;
}

export function buildFixture(name: FixtureName): { state: GameState; battle?: { beat?: number; paused?: boolean; finished?: boolean } } {
  switch (name) {
    case 'setup': {
      const s = newGame(SEED, ['scranton', 'stamford']);
      s.start = [true, false];
      return { state: s };
    }
    case 'recruit-early': return { state: playTo(SEED, 1) };
    case 'recruit-full': {
      const c = new URLSearchParams(location.search).get('coins');
      return { state: craftFull(playTo(SEED, 8), c && /^\d+$/.test(c) ? Number(c) : undefined) };
    }
    case 'bonus': {
      const s = playTo(SEED, 5);
      s.players[0].bonus = ['dwight', 'angela', 'darryl'];
      return { state: s };
    }
    case 'battle-mid': return { state: playTo(SEED, BATTLE_FIXTURE_ROUND, true), battle: { beat: BATTLE_FIXTURE_BEAT, paused: true } };
    case 'battle-end': return { state: playTo(SEED, BATTLE_FIXTURE_ROUND, true), battle: { finished: true } };
    case 'result': {
      const s = playTo(SEED, 99);
      return { state: s };
    }
  }
}

/** A Session over a fixed game state; seat 0 is the human, intents go through the real engine, the other seat stays put. */
export function createFixtureSession(name: string): Session | null {
  if (!(FIXTURES as readonly string[]).includes(name)) return null;
  const f = buildFixture(name as FixtureName);
  let state = f.state;
  const subs = new Set<(s: Snapshot) => void>();
  let lastError: string | null = null;
  const snap = (): Snapshot => ({
    status: 'game', link: 'local', code: null, seat: 0, names: ['Ти', 'Оля'], connected: [true, true], rooms: [],
    view: viewFor(state, 0), lastError,
  });
  let cur = snap();
  const emit = (): void => { cur = snap(); for (const fn of [...subs]) fn(cur); };
  useApp.setState({ fixtureBattle: f.battle ?? null });
  return {
    get: () => cur,
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    create() { /* already in the game */ },
    join() { /* already in the game */ },
    send(intent: Intent) {
      const r = applyIntent(state, 0, intent);
      if (r.ok) { state = r.state; lastError = null; } else lastError = r.error;
      emit();
    },
    leave() { /* nothing to leave */ },
    dispose() { subs.clear(); },
  };
}

export function swapFixture(name: string): void {
  const s = createFixtureSession(name);
  if (s) attach(s, 'fixture');
}
