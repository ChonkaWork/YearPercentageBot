// Case checker (no dependencies): `node scripts/check-case.mjs`. Exit code 1 on any failed check; prints `case OK` otherwise.
// This file is the reference implementation of the solver (docs/PLAN.md 9); src/engine/solver.ts is its TypeScript port and
// src/engine/solver.test.ts asserts the same properties with vitest.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path = fileURLToPath(new URL('../src/content/case.json', import.meta.url));
const C = JSON.parse(readFileSync(path, 'utf8'));

/** Candidates left for every question, given the facts of the listed nodes. See docs/PLAN.md 9. */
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
      if (known !== undefined && known !== f.v) cand[f.q].delete(o);   // an unknown property never eliminates (open world)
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
const SIDES = ['past', 'present'];
const words = (t) => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const blockStrings = (b) => {
  if (b.k === 'cols') return b.cols.flat().flatMap(blockStrings);
  if (b.k === 'row') return b.cells;
  if (b.k === 'art') return Object.values(b.labels);
  if (b.k === 'h' || b.k === 'p' || b.k === 'stamp') return [b.text];
  return [];
};
const allBlocks = (bs) => bs.flatMap((b) => (b.k === 'cols' ? [b, ...allBlocks(b.cols.flat())] : [b]));
const docText = (n) => (n.doc ? n.doc.blocks.flatMap(blockStrings).join(' \n ') : '');
const fullText = (n) => `${n.title} \n ${n.text} \n ${docText(n)}`;
const sideNodes = (side) => C.nodes.filter((n) => n.side === side);
const has = (n, needle) => fullText(n).toLowerCase().includes(needle.toLowerCase());

// ---------- shape ----------
ok(new Set(ids).size === ids.length, 'duplicate node ids');
const codes = Object.keys(C.index.codes);
const itemIds = C.items.map((i) => i.id);
const flagOk = (f) => f === 'sync' || f === 'drawer.past' || f === 'drawer.present' || f === 'b'
  || (f.startsWith('stash:') && itemIds.includes(f.slice(6))) || (f.startsWith('lab:') && itemIds.includes(f.slice(4)))
  || (f.startsWith('idx:') && codes.includes(f.slice(4))) || (f.startsWith('node:') && !!byId[f.slice(5)]);
const condOk = (c, where) => { for (const f of [...(c.all ?? []), ...(c.any ?? []), ...(c.none ?? [])]) ok(flagOk(f), `${where}: unknown flag ${f}`); };
const INKS = ['print', 'type', 'loz', 'doc', 'clerk', 'pencil'];
const SIGNS = Object.keys(C.clock.signNames);
for (const n of C.nodes) {
  ok(SIDES.includes(n.side), `${n.id}: side`);
  ok(n.kind === 'card' || n.kind === 'doc', `${n.id}: kind`);
  ok((n.kind === 'doc') === !!n.doc, `${n.id}: doc nodes (and only they) carry a doc`);
  ok(n.id.startsWith(n.side === 'past' ? 'p_' : 'a_'), `${n.id}: id prefix`);
  const [kind, at] = n.at.split(':');
  ok(n.at === 'intro' || kind === 'part' || (kind === 'spot' && C.spots.some((s) => s.id === at && s.side === n.side)), `${n.id}: at ${n.at}`);
  if (n.when) condOk(n.when, n.id);
  if (n.when) for (const f of [...(n.when.all ?? []), ...(n.when.any ?? [])]) if (f.startsWith('node:')) ok(byId[f.slice(5)].side === n.side, `${n.id}: depends on a node of the other side`);
  const w = words(n.text);
  if (n.kind === 'card') ok(w >= 30 && w <= 75, `${n.id}: ${w} words`);
  else ok(w >= 3 && w <= 22, `${n.id}: caption ${w} words`);
  ok(words(n.pin) >= 4 && words(n.pin) <= 34, `${n.id}: pin ${words(n.pin)} words`);
  if (n.doc) for (const b of allBlocks(n.doc.blocks)) {
    if (b.when) condOk(b.when, `${n.id} block`);
    if (b.ink) ok(INKS.includes(b.ink), `${n.id}: ink ${b.ink}`);
    if (b.k === 'row') ok(b.cells.length === b.widths.length && b.widths.reduce((a, x) => a + x, 0) === 100, `${n.id}: row widths`);
    if (b.k === 'signs') ok(b.groups.flat().every((s) => SIGNS.includes(s)), `${n.id}: sign id`);
  }
  for (const f of n.facts) {
    if (f.k === 'is' || f.k === 'not') ok(C.questions.find((q) => q.id === f.q)?.options.some((o) => o.id === f.o), `${n.id}: fact option`);
    if (f.k === 'req') ok(C.questions.some((q) => q.id === f.q), `${n.id}: fact question`);
    if (f.k === 'alibi' || f.k === 'claim') ok(C.suspects.some((s) => s.id === f.o), `${n.id}: fact suspect`);
  }
}
for (const q of C.questions) ok(q.options.some((o) => o.id === q.answer), `question ${q.id}: answer`);
ok(C.questions.reduce((s, q) => s + q.points, 0) === 100, 'points must add to 100');
ok(JSON.stringify(C.questions.find((q) => q.id === 'who').options.map((o) => o.id)) === JSON.stringify(C.suspects.map((s) => s.id)), 'who options = suspects');
for (const m of C.milestones) { if (m.done) condOk(m.done, `milestone ${m.id}`); ok(m.hints.length === 3, `milestone ${m.id}: three hints`); }
ok(C.milestones.filter((m) => m.done === null).length === 1, 'exactly one milestone is never done');
for (const it of C.items) ok(byId[it.labNode]?.when?.all?.includes(`lab:${it.id}`), `item ${it.id}: lab node`);
for (const [code, node] of Object.entries(C.index.codes)) {
  ok(/^\d+$/.test(code) && code.length === C.index.digits, `index code ${code}`);
  const w = byId[node]?.when; ok(byId[node]?.side === 'present' && [...(w?.all ?? []), ...(w?.any ?? [])].includes(`idx:${code}`), `index code ${code}: node ${node}`);
}

// ---------- the clock ----------
const K = C.clock;
ok(K.signs.length === 12 && new Set(K.signs).size === 12, 'clock: twelve different signs');
ok(K.rosettes.length === 4 && [...K.order].sort().join() === '0,1,2,3', 'clock: rosette order is a permutation');
ok(K.legiblePresent.every((hh) => hh > 10), 'clock: a sign that survived in 2026 must not be a digit');
ok(K.target.m % 5 === 0 && K.start.m % 5 === 0 && (K.target.h !== K.start.h || K.target.m !== K.start.m), 'clock: hands');
const digitOf = (sign) => { const hour = K.signs.indexOf(sign) + 1; return hour === 10 ? '0' : hour <= 9 ? String(hour) : '?'; };

// ---------- reachability: every node opens when every action has been done ----------
const flags = new Set(['sync', 'drawer.past', 'drawer.present', 'b', ...itemIds.map((i) => `lab:${i}`), ...codes.map((c) => `idx:${c}`), ...itemIds.map((i) => `stash:${i}`)]);
const holds = (c, fl) => !c || ((c.all ?? []).every((f) => fl.has(f)) && (!c.any || c.any.some((f) => fl.has(f))));   // `none` is ignored here on purpose
for (let grew = true; grew;) { grew = false; for (const n of C.nodes) if (!flags.has(`node:${n.id}`) && holds(n.when, flags)) { flags.add(`node:${n.id}`); grew = true; } }
ok(ids.every((i) => flags.has(`node:${i}`)), `unreachable: ${ids.filter((i) => !flags.has(`node:${i}`))}`);
// before the hands have been moved, each side has exactly its briefing card and the dial
for (const side of SIDES) ok(sideNodes(side).filter((n) => !n.when).length === 2, `${side}: exactly two nodes before sync`);

// ---------- every puzzle needs both times ----------
for (const g of C.gates) for (const k of g.knowledge) ok(byId[k.node]?.side === k.side && has(byId[k.node], k.needle), `gate ${g.id}: «${k.needle}» is not in ${k.node}`);
const pad = (x) => String(x).padStart(2, '0');
const targetText = `${K.target.h}:${pad(K.target.m)}`;
ok(sideNodes('past').some((n) => has(n, targetText)), 'hour: the target time must be readable in 1936');
ok(!sideNodes('present').some((n) => has(n, targetText)), 'hour: the target time must not be written anywhere in 2026');
ok(K.inscriptions.present.under.join(' ').includes('О. Л.') && K.inscriptions.past.under.length === 0, 'hour: the underside speaks only in 2026');
const orderNames = K.order.map((i) => K.rosetteNames[K.rosettes[i]]).join(', ');
const rowNames = K.rosettes.map((r) => K.rosetteNames[r]).join(', ');
ok(sideNodes('present').some((n) => has(n, orderNames)) && !sideNodes('past').some((n) => has(n, orderNames)), 'rosettes: the order is known only in 2026');
ok(sideNodes('past').some((n) => has(n, rowNames)) && !sideNodes('present').some((n) => has(n, rowNames)), 'rosettes: the motifs are readable only in 1936');
const letter = C.nodes.find((n) => n.doc && allBlocks(n.doc.blocks).some((b) => b.k === 'signs'));
ok(letter && letter.side === 'present', 'signs: the ciphered letter is found in 2026');
const decoded = letter ? allBlocks(letter.doc.blocks).filter((b) => b.k === 'signs').flatMap((b) => b.groups.map((g) => g.map(digitOf).join(''))) : [];
ok(decoded.length === 3 && decoded.every((d) => codes.includes(d) && !d.includes('?')), `signs: the letter decodes to ${decoded}`);
for (const d of decoded) ok(C.nodes.every((n) => n.id === C.index.codes[d] || !`${fullText(n)} ${n.pin}`.includes(d)), `signs: ${d} is written in plain digits somewhere`);
const plainCodes = codes.filter((c) => !decoded.includes(c));
for (const c of plainCodes) {
  ok(sideNodes('past').some((n) => has(n, c)), `index: ${c} must be readable in 1936`);
  if (c === '1187') ok(sideNodes('present').every((n) => n.id === C.index.codes[c] || !`${fullText(n)} ${n.pin}`.includes(c)), 'index: 1187 is known in 2026 only after the lookup');
}

// ---------- the solver properties ----------
const past = sideNodes('past').map((n) => n.id);
const present = sideNodes('present').map((n) => n.id);
const all = solve(C, ids);
for (const q of C.questions) ok(all[q.id].length === 1 && all[q.id][0] === q.answer, `ALL: ${q.id} -> ${all[q.id]}`);
const ess = solve(C, C.nodes.filter((n) => n.essential).map((n) => n.id));
for (const q of C.questions) ok(ess[q.id].length === 1 && ess[q.id][0] === q.answer, `ESSENTIAL: ${q.id} -> ${ess[q.id]}`);
const onlyPast = solve(C, past);
const onlyPresent = solve(C, present);
ok(onlyPast.who.length === C.suspects.length, `PAST ONLY: who -> ${onlyPast.who}`);
ok(onlyPast.how.length > 1 && onlyPast.source.length > 1, 'PAST ONLY: how and source must stay open');
ok(onlyPresent.who.length > 1, `PRESENT ONLY: who -> ${onlyPresent.who}`);
ok(onlyPresent.when.length > 1 && onlyPresent.source.length > 1, 'PRESENT ONLY: when and source must stay open');
// what one side reaches with no help at all: nothing but looking around after the hands have moved (no gate passed)
const noHelp = (side) => {
  const fl = new Set(['sync']);
  for (let grew = true; grew;) { grew = false; for (const n of sideNodes(side)) if (!fl.has(`node:${n.id}`) && holds(n.when, fl)) { fl.add(`node:${n.id}`); grew = true; } }
  return sideNodes(side).filter((n) => fl.has(`node:${n.id}`)).map((n) => n.id);
};
const soloPresent = solve(C, noHelp('present'));
ok(soloPresent.who.length === C.suspects.length && soloPresent.how.length > 1 && soloPresent.why.length > 1, 'PRESENT WITHOUT HELP: everything must stay open');
const soloPast = solve(C, noHelp('past'));
ok(soloPast.who.length === C.suspects.length && soloPast.how.length > 1 && soloPast.why.length > 1 && soloPast.source.length === 4, 'PAST WITHOUT HELP: everything but «when» must stay open');
// the three routes
const without = (drop) => ids.filter((i) => !drop.includes(i));
const rx = ['a_rx1', 'a_rx2', 'a_rx3'];
const timeOnly = solve(C, without([...rx, 'a_clip58', 'p_draft', 'a_letter']));
ok(timeOnly.who.slice().sort().join() === 'doctor,vinkler', `TIME ROUTE: ${timeOnly.who}`);
const rxOnly = solve(C, without(['p_calendar', 'a_clip58']));
ok(rxOnly.who.slice().sort().join() === 'doctor,severyn', `PRESCRIPTION ROUTE: ${rxOnly.who}`);
const findOnly = solve(C, ['p_journal', 'a_clip58']);
ok(findOnly.who.join() === 'doctor', `BOTTLE ROUTE: ${findOnly.who}`);
ok(solve(C, without(['p_journal'])).who.join() === 'doctor' && solve(C, ['a_clip58']).who.length === 4, 'BOTTLE ROUTE: needs the journal of 1936');
ok(solve(C, without(['p_venena'])).source.length === 2 && solve(C, without(['a_lab_heart'])).source.length === 3, 'SOURCE: needs the laboratory and the poison cabinet');
// every self-reported alibi is refuted somewhere
const facts = C.nodes.flatMap((n) => n.facts);
for (const f of facts) if (f.k === 'claim') ok(facts.some((r) => r.k === 'refute' && r.claim === f.id), `claim ${f.id} is never refuted`);
ok(facts.some((f) => f.k === 'claim' && f.o === C.questions.find((q) => q.id === 'who').answer), 'the culprit must have lied about the evening');

// ---------- size ----------
const load = (side) => sideNodes(side).reduce((s, n) => s + words(n.text) + words(docText(n)), 0);
const stats = { nodes: { past: past.length, present: present.length }, docs: { past: sideNodes('past').filter((n) => n.doc).length, present: sideNodes('present').filter((n) => n.doc).length }, words: { past: load('past'), present: load('present') } };
ok(stats.words.past + stats.words.present <= 3600, `too much to read: ${stats.words.past + stats.words.present} words`);

if (errors.length) { console.error(errors.map((e) => 'FAIL ' + e).join('\n')); process.exit(1); }
console.log(JSON.stringify(stats));
console.log('all:', JSON.stringify(all));
console.log('past only:', JSON.stringify(onlyPast));
console.log('present only:', JSON.stringify(onlyPresent));
console.log('case OK');
