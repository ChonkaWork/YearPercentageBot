// The case as typed data. Imported only by the hub, the engine tests and the local session (never by the online UI path).
import type { CaseData } from '../shared/types';
import raw from './case.json';

/** Throws on a structurally broken case; the deep checks live in scripts/check-case.mjs and the solver test. */
export function checkShape(c: unknown): CaseData {
  const d = c as CaseData;
  const ids = new Set(d?.nodes?.map((n) => n.id));
  const bad =
    d?.v !== 1 || !d.id || !Array.isArray(d.nodes) || !Array.isArray(d.questions) || !Array.isArray(d.milestones) ||
    ids.size !== d.nodes.length ||
    d.nodes.some((n) => n.unlocks.some((u) => !ids.has(u))) ||
    d.milestones.some((m) => m.needs.some((u) => !ids.has(u))) ||
    d.questions.some((q) => !q.options.some((o) => o.id === q.answer));
  if (bad) throw new Error('case.json has a wrong shape');
  return d;
}

export const CASE: CaseData = checkShape(raw);
