import { describe, expect, it } from 'vitest';
import { CASE } from '../content/case';
import type { GameState, Seat } from '../shared/types';
import { applyIntent, newGame } from './engine';
import { finishSteps, goldenSteps, run, type Step } from './testkit';
import { viewFor } from './view';

const FORBIDDEN_KEYS = ['answer', 'wrongText', 'explain', 'facts', 'essential', 'unlocks', 'props', 'milestones'];

function keysOf(v: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(v)) v.forEach((x) => keysOf(x, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { out.add(k); keysOf(x, out); }
  return out;
}

/** Texts a seat must not see: every field of nodes of the other role, except a pin line while that node is pinned. */
function leaks(s: GameState, seat: Seat): string[] {
  const view = viewFor(CASE, s, seat);
  const json = JSON.stringify(view);
  const bad: string[] = [];
  const mineRole = s.roles[seat];
  const pinned = new Set(s.pins.map((p) => p.id));
  // in `done` the result deliberately lists every missed node of both roles
  for (const n of s.phase === 'done' ? [] : CASE.nodes.filter((x) => x.role !== mineRole)) {
    if (json.includes(JSON.stringify(n.text).slice(1, -1))) bad.push(`${n.id} text`);
    if (json.includes(JSON.stringify(n.title).slice(1, -1))) bad.push(`${n.id} title`);
    if (!pinned.has(n.id) && json.includes(JSON.stringify(n.pin).slice(1, -1))) bad.push(`${n.id} pin`);
    if (n.lock && json.includes(JSON.stringify(n.lock.prompt).slice(1, -1))) bad.push(`${n.id} lock prompt`);
    if (json.includes(`"${n.id}"`) && !pinned.has(n.id) && !s.available.includes(n.id) && !s.opened.some((o) => o.id === n.id)) bad.push(`${n.id} id`);
  }
  if (s.phase !== 'done') {
    for (const k of FORBIDDEN_KEYS) if (keysOf(view).has(k)) bad.push(`key ${k}`);
    if (view.result !== null) bad.push('result before done');
    for (const q of CASE.questions) if (json.includes(JSON.stringify(q.explain).slice(1, -1))) bad.push(`${q.id} explain`);
  }
  if (!['final', 'done'].includes(s.phase) && view.questions !== null) bad.push('questions early');
  // partner ids (for nodes that are not mine and not pinned) must not show, only counts
  const hintTexts = CASE.milestones.flatMap((m) => m.hints);
  const taken = new Set(view.hints.map((h) => h.text));
  for (const h of hintTexts) if (!taken.has(h) && json.includes(JSON.stringify(h).slice(1, -1))) bad.push('untaken hint');
  return bad;
}

describe('redaction', () => {
  it('a scripted full game never leaks, at every step, for both seats', () => {
    const extra: Step[] = [
      { seat: 0, intent: { t: 'pin', node: 'a_bed', on: true } },
      { seat: 1, intent: { t: 'pin', node: 'b_keys', on: true } },
      { seat: 1, intent: { t: 'hint' } },
      { seat: 0, intent: { t: 'mark', suspect: 'teddy', mark: 2 } },
    ];
    const steps = [...goldenSteps(CASE).slice(0, 12), ...extra, ...goldenSteps(CASE).slice(12), ...finishSteps(CASE)];
    let s = newGame(CASE);
    expect(leaks(s, 0)).toEqual([]);
    steps.forEach((st, i) => {
      const r = applyIntent(CASE, s, st.seat, st.intent, 1000 + i);
      if (!r.ok) throw new Error(`${i} ${r.error}`);
      s = r.state;
      expect(leaks(s, 0), `seat0 step ${i}`).toEqual([]);
      expect(leaks(s, 1), `seat1 step ${i}`).toEqual([]);
    });
    expect(s.phase).toBe('done');
  });

  it('also holds with swapped roles', () => {
    let s = newGame(CASE, ['scribe', 'scout']);
    for (const st of goldenSteps(CASE, ['scribe', 'scout'])) {
      s = run(CASE, s, [st]);
      expect(leaks(s, 0)).toEqual([]);
      expect(leaks(s, 1)).toEqual([]);
    }
  });

  it('sees the pin of a pinned partner node, and nothing else of it', () => {
    let s = run(CASE, newGame(CASE), goldenSteps(CASE).slice(0, 4));
    s = run(CASE, s, [{ seat: 0, intent: { t: 'pin', node: 'a_door', on: true } }]);
    const theirs = viewFor(CASE, s, 1);
    expect(theirs.pins.map((p) => [p.id, p.role, p.mine])).toEqual([['a_door', 'scout', false]]);
    expect(theirs.pins[0].text).toBe(CASE.nodes.find((n) => n.id === 'a_door')!.pin);
    expect(JSON.stringify(theirs)).not.toContain(CASE.nodes.find((n) => n.id === 'a_door')!.text);
  });

  it('available locks show no answer, wrongText, and tried values', () => {
    let s = run(CASE, newGame(CASE), goldenSteps(CASE).slice(0, 2));
    s = run(CASE, s, [{ seat: 0, intent: { t: 'open', node: 'a_bed' } }, { seat: 0, intent: { t: 'open', node: 'a_bench' } }]);
    s = run(CASE, s, [{ seat: 1, intent: { t: 'open', node: 'b_register', value: '11' } }]);
    const v = viewFor(CASE, s, 1);
    const card = v.available.find((c) => c.id === 'b_register')!;
    expect(card.lock).toMatchObject({ kind: 'code', digits: 2, tried: ['11'] });
    expect(JSON.stringify(v)).not.toContain('"47"');
  });

  it('counts only for the partner, questions only in final, result only in done', () => {
    const s0 = run(CASE, newGame(CASE), goldenSteps(CASE).slice(0, 3));
    const v0 = viewFor(CASE, s0, 0);
    expect(v0.partner).toEqual({ opened: 1, total: CASE.nodes.filter((n) => n.role === 'scribe').length });
    expect(v0.questions).toBeNull();
    expect(v0.result).toBeNull();
    const full = run(CASE, newGame(CASE), goldenSteps(CASE));
    const f = run(CASE, full, finishSteps(CASE).slice(0, 2));
    const vf = viewFor(CASE, f, 0);
    expect(vf.questions).toHaveLength(5);
    expect(JSON.stringify(vf.questions)).not.toContain('explain');
    expect(vf.result).toBeNull();
    const d = run(CASE, f, finishSteps(CASE).slice(2));
    expect(viewFor(CASE, d, 1).result?.score).toBe(100);
  });

  it('gifts count partner nodes unlocked by my opened nodes; clock follows spent', () => {
    let s = run(CASE, newGame(CASE), goldenSteps(CASE).slice(0, 2));
    expect(viewFor(CASE, s, 0).clock).toBe('00:30');
    s = run(CASE, s, [{ seat: 0, intent: { t: 'open', node: 'a_bed' } }, { seat: 0, intent: { t: 'open', node: 'a_leaves' } }]);
    expect(viewFor(CASE, s, 0).gifts).toBe(2);
    expect(viewFor(CASE, s, 1).gifts).toBe(0);
    expect(viewFor(CASE, s, 0).clock).toBe('01:00');
    expect(viewFor(CASE, { ...s, spent: 26 }, 0).clock).toBe('07:00');
  });
});
