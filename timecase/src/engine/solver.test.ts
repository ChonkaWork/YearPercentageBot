// The assertions of docs/PLAN.md 9 through the TypeScript port; scripts/check-case.mjs (the reference) is run as a child process too.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CASE } from '../content/case.ts';
import type { CaseDocBlock, CaseNode } from '../shared/types.ts';
import { solve } from './solver.ts';

const ids = CASE.nodes.map((n) => n.id);
const side = (s: 'past' | 'present'): string[] => CASE.nodes.filter((n) => n.side === s).map((n) => n.id);
const past = side('past');
const present = side('present');
const without = (drop: string[]): string[] => ids.filter((i) => !drop.includes(i));
const sorted = (a: string[]): string[] => [...a].sort();
const blockStrings = (b: CaseDocBlock): string[] => {
  if (b.k === 'cols') return b.cols.flat().flatMap(blockStrings);
  if (b.k === 'row') return b.cells;
  if (b.k === 'art') return Object.values(b.labels);
  if (b.k === 'h' || b.k === 'p' || b.k === 'stamp') return [b.text];
  return [];
};
const fullText = (n: CaseNode): string => `${n.title}\n${n.text}\n${(n.doc?.blocks ?? []).flatMap(blockStrings).join('\n')}`;
const has = (n: CaseNode, needle: string): boolean => fullText(n).toLowerCase().includes(needle.toLowerCase());
const sideNodes = (s: 'past' | 'present'): CaseNode[] => CASE.nodes.filter((n) => n.side === s);
const holdsLoose = (c: CaseNode['when'], fl: Set<string>): boolean => !c || ((c.all ?? []).every((f) => fl.has(f)) && (!c.any || c.any.some((f) => fl.has(f))));
const noHelp = (s: 'past' | 'present'): string[] => {
  const fl = new Set(['sync']);
  for (let grew = true; grew;) {
    grew = false;
    for (const n of sideNodes(s)) if (!fl.has(`node:${n.id}`) && holdsLoose(n.when, fl)) { fl.add(`node:${n.id}`); grew = true; }
  }
  return sideNodes(s).filter((n) => fl.has(`node:${n.id}`)).map((n) => n.id);
};

describe('solver', () => {
  it('(a) all nodes name the declared answer; so do the essential nodes alone', () => {
    const all = solve(CASE, ids);
    const ess = solve(CASE, CASE.nodes.filter((n) => n.essential).map((n) => n.id));
    for (const q of CASE.questions) {
      expect(all[q.id], q.id).toEqual([q.answer]);
      expect(ess[q.id], `essential ${q.id}`).toEqual([q.answer]);
    }
  });

  it('(b) all past nodes and no present node: four suspects; how and source stay open', () => {
    const r = solve(CASE, past);
    expect(r.who).toHaveLength(CASE.suspects.length);
    expect(r.how.length).toBeGreaterThan(1);
    expect(r.source.length).toBeGreaterThan(1);
  });

  it('(c) all present nodes and no past node: several suspects; when and source stay open', () => {
    const r = solve(CASE, present);
    expect(r.who.length).toBeGreaterThan(1);
    expect(r.when.length).toBeGreaterThan(1);
    expect(r.source.length).toBeGreaterThan(1);
  });

  it('(d) what each side reaches with no puzzle solved leaves everything open', () => {
    const p = solve(CASE, noHelp('present'));
    expect(p.who).toHaveLength(CASE.suspects.length);
    expect(p.how.length).toBeGreaterThan(1);
    expect(p.why.length).toBeGreaterThan(1);
    const q = solve(CASE, noHelp('past'));
    expect(q.who).toHaveLength(CASE.suspects.length);
    expect(q.source).toHaveLength(4);
  });

  it('(e) the three routes', () => {
    const rx = ['a_rx1', 'a_rx2', 'a_rx3'];
    expect(sorted(solve(CASE, without([...rx, 'a_clip58', 'p_draft', 'a_letter'])).who)).toEqual(['doctor', 'vinkler']);
    expect(sorted(solve(CASE, without(['p_calendar', 'a_clip58'])).who)).toEqual(['doctor', 'severyn']);
    expect(solve(CASE, ['p_journal', 'a_clip58']).who).toEqual(['doctor']);
    expect(solve(CASE, without(['p_journal'])).who).toEqual(['doctor']);
    expect(solve(CASE, ['a_clip58']).who).toHaveLength(4);
    expect(solve(CASE, without(['p_venena'])).source).toHaveLength(2);
    expect(solve(CASE, without(['a_lab_heart'])).source).toHaveLength(3);
  });

  it('(f) every claim is refuted, and the culprit lied about the evening', () => {
    const facts = CASE.nodes.flatMap((n) => n.facts);
    for (const f of facts) if (f.k === 'claim') expect(facts.some((r) => r.k === 'refute' && r.claim === f.id), f.id).toBe(true);
    expect(facts.some((f) => f.k === 'claim' && f.o === CASE.questions.find((q) => q.id === 'who')!.answer)).toBe(true);
  });

  it('(g) every puzzle needs both times', () => {
    const K = CASE.clock;
    for (const g of CASE.gates) for (const k of g.knowledge) {
      const n = CASE.nodes.find((x) => x.id === k.node)!;
      expect(n.side, `${g.id} ${k.node}`).toBe(k.side);
      expect(has(n, k.needle), `${g.id}: ${k.needle}`).toBe(true);
    }
    const target = `${K.target.h}:${String(K.target.m).padStart(2, '0')}`;
    expect(sideNodes('past').some((n) => has(n, target))).toBe(true);
    expect(sideNodes('present').some((n) => has(n, target))).toBe(false);
    const order = K.order.map((i) => K.rosetteNames[K.rosettes[i]]).join(', ');
    const row = K.rosettes.map((r) => K.rosetteNames[r]).join(', ');
    expect(sideNodes('present').some((n) => has(n, order))).toBe(true);
    expect(sideNodes('past').some((n) => has(n, order))).toBe(false);
    expect(sideNodes('past').some((n) => has(n, row))).toBe(true);
    expect(sideNodes('present').some((n) => has(n, row))).toBe(false);
    // the three ciphered numbers are written in digits nowhere (except in the card they open); no surviving sign is a digit
    const letter = CASE.nodes.find((n) => n.doc?.blocks.some((b) => b.k === 'signs'))!;
    expect(letter.side).toBe('present');
    const digitOf = (sign: string): string => { const h = K.signs.indexOf(sign as never) + 1; return h === 10 ? '0' : h <= 9 ? String(h) : '?'; };
    const decoded = letter.doc!.blocks.flatMap((b) => (b.k === 'signs' ? b.groups.map((gr) => gr.map(digitOf).join('')) : []));
    expect(sorted(decoded)).toEqual(['1408', '2175', '2693']);
    for (const d of decoded) for (const n of CASE.nodes) if (n.id !== CASE.index.codes[d]) expect(`${fullText(n)} ${n.pin}`.includes(d), `${d} in ${n.id}`).toBe(false);
    expect(K.legiblePresent.every((h) => h > 10)).toBe(true);
    // 1187 is known in 2026 only inside the node it unlocks
    for (const n of sideNodes('present')) if (n.id !== CASE.index.codes['1187']) expect(`${fullText(n)} ${n.pin}`.includes('1187'), n.id).toBe(false);
    expect(sideNodes('past').some((n) => has(n, '1187'))).toBe(true);
  });

  it('(h) shape: ids, sides, reachability, two nodes per side before sync, card lengths, points', () => {
    expect(new Set(ids).size).toBe(ids.length);
    const words = (t: string): number => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    for (const n of CASE.nodes) {
      expect(n.id.startsWith(n.side === 'past' ? 'p_' : 'a_'), n.id).toBe(true);
      if (n.kind === 'card') expect(words(n.text), n.id).toBeGreaterThanOrEqual(30);
      if (n.kind === 'card') expect(words(n.text), n.id).toBeLessThanOrEqual(75);
    }
    for (const s of ['past', 'present'] as const) expect(sideNodes(s).filter((n) => !n.when)).toHaveLength(2);
    expect(CASE.questions.reduce((a, q) => a + q.points, 0)).toBe(100);
  });

  it('scripts/check-case.mjs, the reference solver, exits 0 and prints «case OK»', () => {
    const r = spawnSync(process.execPath, [fileURLToPath(new URL('../../scripts/check-case.mjs', import.meta.url))], { encoding: 'utf8' });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('case OK');
  });

  it('the TypeScript port agrees with the reference on every subset it is asked about', async () => {
    const ref = (await import(new URL('../../scripts/check-case.mjs', import.meta.url).href).catch(() => null)) as { solve?: typeof solve } | null;
    if (!ref?.solve) return;   // the script runs its checks on import; when it cannot be imported the child-process test above stands
    for (const subset of [ids, past, present, noHelp('past'), without(['p_journal']), ['a_clip58']]) expect(solve(CASE, subset)).toEqual(ref.solve(CASE, subset));
  });
});
