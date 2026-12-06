// TypeScript port of the reference solver in scripts/check-case.mjs (docs/PLAN.md 9).
import type { CaseData } from '../shared/types.ts';

/** Candidates left for every question, given only the facts of the listed nodes. */
export function solve(c: CaseData, nodeIds: string[]): Record<string, string[]> {
  const have = new Set(nodeIds);
  const facts = c.nodes.filter((n) => have.has(n.id)).flatMap((n) => n.facts);
  const cand: Record<string, Set<string>> = Object.fromEntries(c.questions.map((q) => [q.id, new Set(q.options.map((o) => o.id))]));
  const props: Record<string, string> = {};
  for (const q of c.questions) for (const o of q.options) for (const [p, v] of Object.entries(o.props ?? {})) props[`${q.id}/${o.id}/${p}`] = v;
  for (const f of facts) if (f.k === 'is') props[`${f.q}/${f.o}/${f.p}`] = f.v;
  for (const f of facts) if (f.k === 'not') cand[f.q].delete(f.o);
  for (const f of facts) {
    if (f.k !== 'req') continue;
    for (const o of [...cand[f.q]]) {
      const known = props[`${f.q}/${o}/${f.p}`];
      if (known !== undefined && known !== f.v) cand[f.q].delete(o);
    }
  }
  if (cand.when.size === 1) {
    const slot = [...cand.when][0];
    for (const f of facts) if (f.k === 'alibi' && f.slots.includes(slot)) cand.who.delete(f.o);
  }
  return Object.fromEntries(Object.entries(cand).map(([q, set]) => [q, [...set]]));
}
