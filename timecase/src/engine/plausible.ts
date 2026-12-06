// Is this thing from disk a usable GameState of this case? (docs/PLAN.md 8: another caseId or v, or a state that makes viewFor throw, is skipped.)
import type { CaseData, GameState } from '../shared/types.ts';
import { viewFor } from './view.ts';

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

export function plausibleGame(c: CaseData, g: unknown): g is GameState {
  if (!isObj(g) || g.v !== 1 || g.caseId !== c.id) return false;
  if (!['brief', 'play', 'final', 'done'].includes(g.phase as string)) return false;
  if (!Array.isArray(g.sides) || g.sides.length !== 2 || g.sides[0] === g.sides[1] || !g.sides.every((x) => x === 'past' || x === 'present')) return false;
  if (!Array.isArray(g.opened) || !Array.isArray(g.pins) || !isObj(g.hands) || !isObj(g.rosettes) || !isObj(g.drawer) || !isObj(g.marks) || !isObj(g.answers)) return false;
  try {
    viewFor(c, g as unknown as GameState, 0);
    viewFor(c, g as unknown as GameState, 1);
  } catch {
    return false;
  }
  return true;
}
