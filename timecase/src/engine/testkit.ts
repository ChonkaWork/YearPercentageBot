// Scripted games for tests (engine, view, score, localSession, hub). Not used by the UI.
import type { CaseData, GameState, Intent, Seat, Side } from '../shared/types.ts';
import { nextStep } from '../game/solution.ts';
import { applyIntent, newGame } from './engine.ts';
import { viewFor } from './view.ts';

export interface Step { seat: Seat; intent: Intent }

/** Applies the steps in order; throws on the first rejected one. `now` advances 1 s per step. */
export function run(c: CaseData, state: GameState, steps: Step[], now = 1_000_000): GameState {
  let s = state;
  steps.forEach((st, i) => {
    const r = applyIntent(c, s, st.seat, st.intent, now + i * 1000);
    if (!r.ok) throw new Error(`step ${i} ${JSON.stringify(st)} rejected: ${r.error}`);
    s = r.state;
  });
  return s;
}

/** The scripted solution as a list of steps, found by letting each seat do `nextStep(view)` in turn (seat 0 first). */
export function scriptedSteps(c: CaseData, sides: [Side, Side] = ['past', 'present'], limit = 400): Step[] {
  let s = newGame(c, sides);
  const steps: Step[] = [];
  for (let guard = 0; guard < limit; guard++) {
    let moved = false;
    for (const seat of [0, 1] as const) {
      const intent = nextStep(viewFor(c, s, seat));
      if (!intent) continue;
      const r = applyIntent(c, s, seat, intent, 2_000_000 + steps.length * 1000);
      if (!r.ok) throw new Error(`scripted step ${JSON.stringify({ seat, intent })} rejected: ${r.error}`);
      s = r.state;
      steps.push({ seat, intent });
      moved = true;
      break;
    }
    if (!moved) return steps;
  }
  throw new Error('the scripted solution did not end');
}

/** The scripted solution played to the end. */
export function scriptedDone(c: CaseData, sides?: [Side, Side]): GameState {
  return run(c, newGame(c, sides), scriptedSteps(c, sides), 2_000_000);
}
