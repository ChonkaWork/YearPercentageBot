// Case checker (no dependencies): `node scripts/check-case.mjs`. Exit code 1 on any failed check.
// The same checks live in src/engine/solver.test.ts (vitest); this script is the reference implementation of the solver.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path = fileURLToPath(new URL('../src/content/case.json', import.meta.url));
const C = JSON.parse(readFileSync(path, 'utf8'));

/** Candidates left for every question, given the facts of the listed nodes. Pure fixpoint, see docs/PLAN.md 7. */
export function solve(c, nodeIds) {
  const have = new Set(nodeIds);
  const facts = c.nodes.filter((n) => have.has(n.id)).flatMap((n) => n.facts);
  const cand = Object.fromEntries(c.questions.map((q) => [q.id, new Set(q.options.map((o) => o.id))]));
  const props = {};                                   // `${q}/${o}/${p}` -> value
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
  return Object.fromEntries(Object.entries(cand).map(([q, s]) => [q, [...s]]));
}

const errors = [];
const ok = (cond, msg) => { if (!cond) errors.push(msg); };
const ids = C.nodes.map((n) => n.id);
const byId = Object.fromEntries(C.nodes.map((n) => [n.id, n]));
const words = (t) => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

// --- shape ---
ok(new Set(ids).size === ids.length, 'duplicate node ids');
for (const n of C.nodes) {
  ok(n.role === 'scout' || n.role === 'scribe', `${n.id}: role`);
  ok(C.places.some((p) => p.id === n.place && p.role === n.role), `${n.id}: place`);
  for (const u of n.unlocks) ok(byId[u] && !byId[u].start, `${n.id}: unlocks ${u}`);
  const w = words(n.text);
  ok(w >= 30 && w <= 75, `${n.id}: ${w} words`);
  ok(words(n.pin) <= 26, `${n.id}: pin too long`);
  for (const f of n.facts) {
    if (f.k === 'is' || f.k === 'not') ok(C.questions.find((q) => q.id === f.q)?.options.some((o) => o.id === f.o), `${n.id}: fact option`);
    if (f.k === 'req') ok(C.questions.some((q) => q.id === f.q), `${n.id}: fact question`);
  }
}
for (const m of C.milestones) for (const id of m.needs) ok(byId[id], `milestone ${m.id}: ${id}`);
for (const q of C.questions) ok(q.options.some((o) => o.id === q.answer), `question ${q.id}: answer`);
ok(C.questions.reduce((s, q) => s + q.points, 0) + C.scoring.dawnBonus === 100, 'points must add to 100');

// --- reachability: every node opens through the unlock graph ---
const reach = new Set(C.nodes.filter((n) => n.start).map((n) => n.id));
for (let grew = true; grew;) { grew = false; for (const id of [...reach]) for (const u of byId[id].unlocks) if (!reach.has(u)) { reach.add(u); grew = true; } }
ok(reach.size === ids.length, `unreachable: ${ids.filter((i) => !reach.has(i))}`);
// every locked node: the answer is told by a node of the OTHER role that is opened before it
for (const n of C.nodes.filter((x) => x.lock)) {
  const sources = C.nodes.filter((s) => s.unlocks.includes(n.id));
  ok(sources.length > 0 && sources.every((s) => s.role !== n.role), `${n.id}: a locked node must be unlocked by the other role`);
  const needle = n.lock.kind === 'code' ? n.lock.answer : n.lock.options.find((o) => o.id === n.lock.answer).text.toLowerCase().slice(0, 8);
  ok(sources.some((s) => s.text.toLowerCase().includes(needle)), `${n.id}: lock answer is not in the unlocking clue`);
}

// --- the solver checks ---
const all = solve(C, ids);
for (const q of C.questions) ok(all[q.id].length === 1 && all[q.id][0] === q.answer, `ALL: ${q.id} -> ${all[q.id]}`);
const ess = solve(C, C.nodes.filter((n) => n.essential).map((n) => n.id));
for (const q of C.questions) ok(ess[q.id].length === 1 && ess[q.id][0] === q.answer, `ESSENTIAL: ${q.id} -> ${ess[q.id]}`);
const half = (role) => solve(C, C.nodes.filter((n) => n.role === role).map((n) => n.id));
const A = half('scout'), B = half('scribe');
for (const q of ['who', 'when', 'how']) {
  ok(A[q].length > 1, `SCOUT ALONE resolves ${q}`);
  ok(B[q].length > 1, `SCRIBE ALONE resolves ${q}`);
}
ok(A.who.length === 4 && B.who.length === 4, 'one half alone must not remove any suspect');
// each suspect falls only to a pair of facts from both halves: removing either half of the pair brings the suspect back
const without = (drop) => solve(C, ids.filter((i) => !drop.includes(i)));
// two independent routes lead to the culprit (time + alibis, office access); without both, «who» stays open
ok(without(['a_tracks', 'a_board', 'a_drawer']).who.length > 1, 'who without the scout halves of both routes');
ok(without(['b_weather', 'b_register']).who.length > 1, 'who without the scribe halves of both routes');
ok(without(['a_board', 'a_drawer']).who.length === 2, 'the time route alone must leave exactly mirabel and skryp');
ok(without(['a_board', 'a_drawer']).who.includes('mirabel'), 'mirabel must survive without the office');
ok(without(['b_register']).who.includes('mirabel'), 'mirabel must survive without the register');
// the claim of the culprit is refuted
const claims = C.nodes.flatMap((n) => n.facts).filter((f) => f.k === 'claim');
const refuted = new Set(C.nodes.flatMap((n) => n.facts).filter((f) => f.k === 'refute').map((f) => f.claim));
for (const cl of claims) ok(refuted.has(cl.id), `claim ${cl.id} is never refuted`);

// --- budget and reading load ---
const cost = (list) => list.reduce((s, n) => s + n.cost, 0);
const essential = C.nodes.filter((n) => n.essential);
const report = {
  nodes: { scout: C.nodes.filter((n) => n.role === 'scout').length, scribe: C.nodes.filter((n) => n.role === 'scribe').length },
  words: { scout: C.nodes.filter((n) => n.role === 'scout').reduce((s, n) => s + words(n.text), 0), scribe: C.nodes.filter((n) => n.role === 'scribe').reduce((s, n) => s + words(n.text), 0) },
  cost: { all: cost(C.nodes), essential: cost(essential), budget: C.budget },
  all, scoutAlone: A, scribeAlone: B,
};
ok(report.cost.essential <= C.budget - 4, 'essential path leaves less than 4 spare marks');
ok(report.cost.all > C.budget, 'the budget must not pay for everything');
ok(Math.abs(report.words.scout - report.words.scribe) <= 150, 'reading load is unbalanced');

console.log(JSON.stringify(report, null, 1));
if (errors.length) { console.error('\nFAILED:\n- ' + errors.join('\n- ')); process.exit(1); }
console.log('\ncase OK');
