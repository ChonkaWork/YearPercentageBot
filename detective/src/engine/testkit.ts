// Scripted games for tests (engine, score, view, localSession, hub). Not used by the UI.
import type { CaseData, GameState, Intent, Seat } from '../shared/types';
import { applyIntent, newGame } from './engine';

export interface Step { seat: Seat; intent: Intent }

/** Applies the steps in order; throws on the first rejected one. `now` advances 1 s per step unless a number is given. */
export function run(c: CaseData, state: GameState, steps: Step[], now = 1_000_000): GameState {
  let s = state;
  steps.forEach((st, i) => {
    const r = applyIntent(c, s, st.seat, st.intent, now + i * 1000);
    if (!r.ok) throw new Error(`step ${i} ${JSON.stringify(st)} rejected: ${r.error}`);
    s = r.state;
  });
  return s;
}

export const readySteps = (): Step[] => [{ seat: 0, intent: { t: 'ready', on: true } }, { seat: 1, intent: { t: 'ready', on: true } }];

/** Opens every essential node in a valid order with the right lock values (both ready first). Costs exactly the essential path. */
export function goldenSteps(c: CaseData, roles: [string, string] = ['scout', 'scribe']): Step[] {
  let s = newGame(c, roles as GameState['roles']);
  const steps = readySteps();
  s = run(c, s, steps);
  for (;;) {
    const n = c.nodes.find((x) => x.essential && s.available.includes(x.id));
    if (!n) break;
    const seat: Seat = s.roles[0] === n.role ? 0 : 1;
    const intent: Intent = { t: 'open', node: n.id, ...(n.lock ? { value: n.lock.answer } : {}) };
    steps.push({ seat, intent });
    s = run(c, s, [{ seat, intent }]);
  }
  return steps;
}

/** Both vote final, give the correct answers, both lock. */
export function finishSteps(c: CaseData, answers: Record<string, string> = Object.fromEntries(c.questions.map((q) => [q.id, q.answer]))): Step[] {
  return [
    { seat: 0, intent: { t: 'final', on: true } }, { seat: 1, intent: { t: 'final', on: true } },
    ...c.questions.map((q): Step => ({ seat: 0, intent: { t: 'answer', q: q.id, option: answers[q.id] } })),
    { seat: 0, intent: { t: 'lock', on: true } }, { seat: 1, intent: { t: 'lock', on: true } },
  ];
}

/** Golden path played to `play` phase with all essential nodes open (spent === 22 for the shipped case). */
export function goldenState(c: CaseData, roles?: [string, string]): GameState {
  return run(c, newGame(c, roles as GameState['roles']), goldenSteps(c, roles));
}

/** Golden path through the final to `done` with the correct answers. */
export function goldenDone(c: CaseData, answers?: Record<string, string>): GameState {
  return run(c, goldenState(c), finishSteps(c, answers), 5_000_000);
}
