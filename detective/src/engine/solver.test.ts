import { describe, expect, it } from 'vitest';
import { CASE } from '../content/case';
import { solve } from './solver';

const C = CASE;
const ids = C.nodes.map((n) => n.id);
const byId = Object.fromEntries(C.nodes.map((n) => [n.id, n]));
const words = (t: string) => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const without = (drop: string[]) => solve(C, ids.filter((i) => !drop.includes(i)));
const half = (role: string) => solve(C, C.nodes.filter((n) => n.role === role).map((n) => n.id));
const cost = (list: typeof C.nodes) => list.reduce((s, n) => s + n.cost, 0);

describe('solver (port of check-case)', () => {
  it('all nodes and the essential nodes alone give the declared answers', () => {
    for (const set of [ids, C.nodes.filter((n) => n.essential).map((n) => n.id)]) {
      const r = solve(C, set);
      for (const q of C.questions) expect(r[q.id]).toEqual([q.answer]);
    }
  });
  it('one half alone is not enough', () => {
    for (const role of ['scout', 'scribe']) {
      const r = half(role);
      expect(r.who).toHaveLength(4);
      expect(r.when.length).toBeGreaterThan(1);
      expect(r.how.length).toBeGreaterThan(1);
    }
  });
  it('no facts leave every option', () => {
    const r = solve(C, []);
    for (const q of C.questions) expect(r[q.id]).toHaveLength(q.options.length);
  });
  it('route checks', () => {
    expect(without(['a_tracks', 'a_board', 'a_drawer']).who.length).toBeGreaterThan(1);
    expect(without(['b_weather', 'b_register']).who.length).toBeGreaterThan(1);
    const timeOnly = without(['a_board', 'a_drawer']).who;
    expect(timeOnly).toHaveLength(2);
    expect(timeOnly).toContain('mirabel');
    expect(without(['b_register']).who).toContain('mirabel');
  });
  it('every claim is refuted', () => {
    const facts = C.nodes.flatMap((n) => n.facts);
    const refuted = new Set(facts.flatMap((f) => (f.k === 'refute' ? [f.claim] : [])));
    for (const f of facts) if (f.k === 'claim') expect(refuted.has(f.id)).toBe(true);
  });
  it('graph: reachable, locks unlocked by the other role and the answer is in the clue', () => {
    const reach = new Set(C.nodes.filter((n) => n.start).map((n) => n.id));
    for (let grew = true; grew;) { grew = false; for (const id of [...reach]) for (const u of byId[id].unlocks) if (!reach.has(u)) { reach.add(u); grew = true; } }
    expect(reach.size).toBe(ids.length);
    for (const n of C.nodes.filter((x) => x.lock)) {
      const sources = C.nodes.filter((s) => s.unlocks.includes(n.id));
      expect(sources.length).toBeGreaterThan(0);
      expect(sources.every((s) => s.role !== n.role)).toBe(true);
      const l = n.lock!;
      const needle = l.kind === 'code' ? l.answer : l.options.find((o) => o.id === l.answer)!.text.toLowerCase().slice(0, 8);
      expect(sources.some((s) => s.text.toLowerCase().includes(needle))).toBe(true);
    }
  });
  it('size: words, balance, budget, points', () => {
    for (const n of C.nodes) { expect(words(n.text)).toBeGreaterThanOrEqual(30); expect(words(n.text)).toBeLessThanOrEqual(75); }
    const load = (role: string) => C.nodes.filter((n) => n.role === role).reduce((s, n) => s + words(n.text), 0);
    expect(Math.abs(load('scout') - load('scribe'))).toBeLessThanOrEqual(150);
    expect(cost(C.nodes.filter((n) => n.essential))).toBeLessThanOrEqual(C.budget - 4);
    expect(cost(C.nodes)).toBeGreaterThan(C.budget);
    expect(C.questions.reduce((s, q) => s + q.points, 0) + C.scoring.dawnBonus).toBe(100);
  });
});
