// The case as typed data (docs/PLAN.md 6). Imported ONLY by the hub, the engine tests and src/session/localSession.ts (a lazy chunk):
// the online client bundle must not contain case text (docs/PLAN.md 7.11, checked by src/content/bundle.test.ts).
import raw from './case.json';
import type { CaseData } from '../shared/types.ts';

/** A structural check of the loaded case (the full validation is scripts/check-case.mjs). Throws on a damaged file. */
export function checkCaseShape(c: CaseData): CaseData {
  const bad = (m: string): never => { throw new Error(`case.json: ${m}`); };
  if (c.v !== 1 || typeof c.id !== 'string') bad('v/id');
  for (const k of ['suspects', 'spots', 'items', 'gates', 'nodes', 'questions', 'milestones', 'intro'] as const) if (!Array.isArray(c[k])) bad(k);
  if (new Set(c.nodes.map((n) => n.id)).size !== c.nodes.length) bad('duplicate node ids');
  for (const n of c.nodes) if ((n.side !== 'past' && n.side !== 'present') || (n.kind === 'doc') !== !!n.doc) bad(`node ${n.id}`);
  if (c.nodes.filter((n) => n.auto).length !== 2) bad('two auto nodes');
  if (c.clock.signs.length !== 12 || c.clock.rosettes.length !== 4 || c.clock.order.length !== 4) bad('clock');
  for (const q of c.questions) if (!q.options.some((o) => o.id === q.answer)) bad(`question ${q.id}`);
  if (c.scoring.stars.length === 0 || c.scoring.hintCosts.length !== 3) bad('scoring');
  return c;
}

export const CASE: CaseData = checkCaseShape(raw as unknown as CaseData);
