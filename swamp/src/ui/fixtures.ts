// Fixture games for ?fixture=name&debug: real engine states played by the toad, shown through a tiny static session.
import { chooseMove } from '../ai/bots';
import { applyIntent, newGame, turnOf } from '../engine/engine';
import { sightOf } from '../engine/sight';
import { viewFor } from '../engine/view';
import { gridOf, hasLegalPlacement } from '../engine/land';
import { tileOf } from '../content/tiles';
import { rng } from '../shared/rng';
import type { Session, Snapshot } from '../shared/session';
import type { GameState, Seat } from '../shared/types';

function started(seed: number): GameState {
  let s = newGame({ seed });
  for (const seat of [0, 1] as Seat[]) { const o = applyIntent(s, seat, { t: 'ready', on: true }, 0); if (o.ok) s = o.state; }
  return s;
}

/** Plays (the toad for both seats) until `stop` says so. */
function playUntil(s: GameState, stop: (s: GameState) => boolean): GameState {
  for (let guard = 0; guard < 80 && s.phase === 'play' && !stop(s); guard++) {
    const seat = turnOf(s) as Seat;
    const move = chooseMove('toad', sightOf(viewFor(s, seat), seat), rng(s.seq + 1));
    const o = applyIntent(s, seat, move, 1000 + s.seq);
    if (!o.ok) throw new Error(o.error);
    s = o.state;
  }
  return s;
}

/** Seed 3 reaches round 8 with seat 0 on turn and a free tile that has no legal spot in its land (found with a seed search). */
const noSpotState = (): GameState => playUntil(started(3), (s) => s.round >= 8 && s.order[s.pick] === 0 && s.row.some((r) => !r.by && !hasLegalPlacement(gridOf(s.lands[0], tileOf), tileOf(r.tile), 6)));

export const FIXTURES: Record<string, () => { state: GameState; seat: Seat }> = {
  setup: () => ({ state: newGame({ seed: 11 }), seat: 0 }),
  mid: () => ({ state: playUntil(started(11), (s) => s.round >= 4 && s.order[s.pick] === 0), seat: 0 }),
  partner: () => ({ state: playUntil(started(11), (s) => s.round >= 4 && s.order[s.pick] === 1), seat: 0 }),
  last: () => ({ state: playUntil(started(11), (s) => s.round === 8 && s.order[s.pick] === 0), seat: 0 }),
  nospot: () => ({ state: noSpotState(), seat: 0 }),
  done: () => ({ state: playUntil(started(11), () => false), seat: 0 }),
};

export function createFixtureSession(name: string): Session | null {
  const f = FIXTURES[name];
  if (!f) return null;
  const made = f();
  let state = made.state;
  const seat = made.seat;
  const subs = new Set<(s: Snapshot) => void>();
  const snapOf = (): Snapshot => ({
    status: 'game', link: 'online', mode: 'online', bot: null, code: '1111', seat, names: ['Оля', 'Андрій'], connected: [true, true],
    rooms: [], view: viewFor(state, seat), lastError: null,
  });
  let snap = snapOf();
  return {
    get: () => snap,
    subscribe: (fn) => { subs.add(fn); return () => { subs.delete(fn); }; },
    create: () => undefined, join: () => undefined,
    send: (intent) => {
      const o = applyIntent(state, seat, intent, Date.now());
      if (o.ok) state = o.state;
      snap = { ...snapOf(), lastError: o.ok ? null : o.error };
      subs.forEach((fn) => fn(snap));
    },
    leave: () => undefined, dispose: () => undefined,
  };
}
