import { describe, expect, it } from 'vitest';
import { CASE } from '../content/case';
import type { GameState, Intent, Seat } from '../shared/types';
import { applyIntent, newGame } from './engine';
import { finishSteps, goldenState, readySteps, run } from './testkit';

const started = (): GameState => run(CASE, newGame(CASE), readySteps());
const step = (s: GameState, seat: Seat, intent: Intent, now = 5): GameState => {
  const r = applyIntent(CASE, s, seat, intent, now);
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const err = (s: GameState, seat: Seat, intent: Intent) => {
  const r = applyIntent(CASE, s, seat, intent, 5);
  return r.ok ? 'ok' : r.error;
};
const open = (id: string, value?: string): Intent => ({ t: 'open', node: id, ...(value ? { value } : {}) });

describe('start', () => {
  it('opens auto nodes and exposes exactly the other start nodes', () => {
    const s = started();
    expect(s.phase).toBe('play');
    expect(s.startedAt).not.toBeNull();
    expect(s.opened.map((o) => o.id).sort()).toEqual(CASE.nodes.filter((n) => n.auto).map((n) => n.id).sort());
    expect(s.spent).toBe(0);
    expect([...s.available].sort()).toEqual(CASE.nodes.filter((n) => n.start && !n.auto).map((n) => n.id).sort());
    expect(s.available.filter((id) => CASE.nodes.find((n) => n.id === id)!.role === 'scout')).toHaveLength(4);
    expect(s.available.filter((id) => CASE.nodes.find((n) => n.id === id)!.role === 'scribe')).toHaveLength(7);
  });
  it('swap reverses roles and clears ready; needs brief', () => {
    let s = step(newGame(CASE), 0, { t: 'ready', on: true });
    s = step(s, 1, { t: 'swap' });
    expect(s.roles).toEqual(['scribe', 'scout']);
    expect(s.ready).toEqual([false, false]);
    expect(err(started(), 0, { t: 'swap' })).toBe('bad_phase');
  });
  it('one ready does not start', () => {
    expect(step(newGame(CASE), 0, { t: 'ready', on: true }).phase).toBe('brief');
  });
});

describe('open', () => {
  it('charges the cost, unlocks, and marks fresh only for partner-unlocked nodes', () => {
    const s = step(started(), 0, open('a_bed'));
    expect(s.spent).toBe(1);
    expect(s.available).toContain('a_leaves');
    expect(s.available).toContain('a_bench');
    expect(s.fresh).toEqual([]);                       // same role: not fresh
    const s2 = step(s, 0, open('a_leaves'));
    expect(s2.available).toContain('b_kitchen');
    expect(s2.fresh).toEqual(['b_kitchen', 'b_book']);
    const s3 = step(s2, 1, { t: 'seen', node: 'b_kitchen' });
    expect(s3.fresh).toEqual(['b_book']);
    expect(step(s2, 1, open('b_book')).fresh).toEqual(['b_kitchen']);
  });
  it('errors', () => {
    const s = started();
    expect(err(s, 1, open('a_bed'))).toBe('not_yours');
    expect(err(s, 0, open('nope'))).toBe('not_yours');
    expect(err(s, 0, open('a_leaves'))).toBe('not_available');
    expect(err(step(s, 0, open('a_bed')), 0, open('a_bed'))).toBe('already_open');
    expect(err(newGame(CASE), 0, open('a_bed'))).toBe('bad_phase');
  });
  it('does not charge a rejected open', () => {
    const s = started();
    const r = applyIntent(CASE, s, 0, open('a_leaves'), 5);
    expect(r.ok).toBe(false);
    expect(s.spent).toBe(0);
  });
  it('allows overtime', () => {
    let s = goldenState(CASE);
    while (s.available.length) {
      const n = CASE.nodes.find((x) => x.id === s.available[0])!;
      s = step(s, s.roles[0] === n.role ? 0 : 1, open(n.id, n.lock?.answer));
    }
    expect(s.spent).toBeGreaterThan(CASE.budget);
  });
});

describe('locks', () => {
  const toRegister = () => {
    let s = started();
    s = step(s, 0, open('a_bed'));
    s = step(s, 0, open('a_bench'));
    return s;
  };
  it('need_value, bad_value, wrong once, already_tried free, right opens', () => {
    const s = toRegister();
    expect(err(s, 1, open('b_register'))).toBe('need_value');
    expect(err(s, 1, open('b_register', '4'))).toBe('bad_value');
    expect(err(s, 1, open('b_register', 'ab'))).toBe('bad_value');
    const r = applyIntent(CASE, s, 1, open('b_register', '11'), 5);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.spent).toBe(s.spent + 1);
    expect(r.wrong).toEqual({ node: 'b_register', text: CASE.nodes.find((n) => n.id === 'b_register')!.lock!.wrongText });
    expect(r.state.tried.b_register).toEqual(['11']);
    expect(r.state.available).toContain('b_register');
    expect(err(r.state, 1, open('b_register', '11'))).toBe('already_tried');
    expect(r.state.spent).toBe(s.spent + 1);
    const ok = step(r.state, 1, open('b_register', '47'));
    expect(ok.opened.some((o) => o.id === 'b_register')).toBe(true);
    expect(ok.spent).toBe(s.spent + 2);
  });
  it('choice lock validates option ids', () => {
    let s = goldenState(CASE);
    expect(s.opened.some((o) => o.id === 'a_cupboard')).toBe(true);
    s = started();
    s = step(s, 0, open('a_bed'));
    s = step(s, 0, open('a_leaves'));
    s = step(s, 1, open('b_kitchen'));
    expect(err(s, 0, open('a_cupboard', 'zzz'))).toBe('bad_value');
    const w = applyIntent(CASE, s, 0, open('a_cupboard', 'mops'), 5);
    const options = CASE.nodes.find((n) => n.id === 'a_cupboard')!.lock!;
    if (options.kind !== 'choice') throw new Error('choice');
    const wrongId = options.options.find((o) => o.id !== options.answer)!.id;
    const w2 = applyIntent(CASE, s, 0, open('a_cupboard', wrongId), 5);
    expect(w.ok).toBe(false);
    expect(w2.ok && w2.wrong?.node).toBe('a_cupboard');
  });
});

describe('notebook and hints', () => {
  it('pin and unpin own opened nodes only; mark validates', () => {
    let s = step(started(), 0, open('a_bed'));
    expect(err(s, 0, { t: 'pin', node: 'a_tracks', on: true })).toBe('not_open');
    expect(err(s, 1, { t: 'pin', node: 'a_bed', on: true })).toBe('not_open');
    s = step(s, 0, { t: 'pin', node: 'a_bed', on: true });
    expect(s.pins.map((p) => p.id)).toEqual(['a_bed']);
    s = step(s, 0, { t: 'pin', node: 'a_bed', on: false });
    expect(s.pins).toEqual([]);
    expect(err(s, 0, { t: 'mark', suspect: 'x', mark: 1 })).toBe('unknown');
    expect(err(s, 0, { t: 'mark', suspect: 'teddy', mark: 3 as 2 })).toBe('unknown');
    expect(step(s, 1, { t: 'mark', suspect: 'teddy', mark: 2 }).marks.teddy).toBe(2);
  });
  it('hint appends; no_hints when exhausted', () => {
    let s = started();
    s = step(s, 0, { t: 'hint' });
    expect(s.hints).toHaveLength(1);
    for (let i = 0; i < 100 && err(s, 0, { t: 'hint' }) === 'ok'; i++) s = step(s, 0, { t: 'hint' });
    expect(err(s, 0, { t: 'hint' })).toBe('no_hints');
    expect(s.hints.length).toBe(CASE.milestones.length * 3);
  });
});

describe('final', () => {
  it('is one-way, locks need all answers, answer clears locks, again swaps roles', () => {
    let s = goldenState(CASE);
    s = step(s, 0, { t: 'final', on: true });
    expect(s.phase).toBe('play');
    s = step(s, 1, { t: 'final', on: true });
    expect(s.phase).toBe('final');
    expect(err(s, 0, open('a_barrow'))).toBe('bad_phase');
    expect(err(s, 0, { t: 'final', on: false })).toBe('bad_phase');
    expect(err(s, 0, { t: 'lock', on: true })).toBe('incomplete');
    expect(err(s, 0, { t: 'answer', q: 'who', option: 'zzz' })).toBe('unknown');
    for (const q of CASE.questions) s = step(s, 0, { t: 'answer', q: q.id, option: q.options[0].id });
    s = step(s, 0, { t: 'lock', on: true });
    expect(s.locked).toEqual([true, false]);
    s = step(s, 1, { t: 'answer', q: 'who', option: CASE.questions[0].options[1].id });
    expect(s.locked).toEqual([false, false]);
    s = step(s, 0, { t: 'lock', on: true });
    s = step(s, 1, { t: 'lock', on: true });
    expect(s.phase).toBe('done');
    expect(s.finishedAt).not.toBeNull();
    expect(err(s, 0, { t: 'lock', on: false })).toBe('bad_phase');
    s = step(s, 0, { t: 'again', on: true });
    expect(s.phase).toBe('done');
    s = step(s, 1, { t: 'again', on: true });
    expect(s.phase).toBe('brief');
    expect(s.roles).toEqual(['scribe', 'scout']);
    expect(s.spent).toBe(0);
  });
  it('pins and marks still work in final', () => {
    let s = run(CASE, goldenState(CASE), finishSteps(CASE).slice(0, 2));
    s = step(s, 0, { t: 'pin', node: 'a_bed', on: true });
    expect(step(s, 1, { t: 'mark', suspect: 'nell', mark: 1 }).marks.nell).toBe(1);
  });
});

describe('purity', () => {
  it('never mutates its input and increments seq', () => {
    let s = started();
    const intents: [Seat, Intent][] = [[0, open('a_bed')], [1, open('b_register', '1')], [0, { t: 'pin', node: 'a_intro', on: true }], [1, { t: 'hint' }], [0, { t: 'mark', suspect: 'teddy', mark: 1 }], [0, { t: 'final', on: true }]];
    for (const [seat, intent] of intents) {
      const before = JSON.stringify(s);
      const r = applyIntent(CASE, s, seat, intent, 9);
      expect(JSON.stringify(s)).toBe(before);
      if (r.ok) { expect(r.state.seq).toBeGreaterThan(s.seq); s = r.state; }
    }
  });
  it('is deterministic', () => {
    expect(JSON.stringify(goldenState(CASE))).toBe(JSON.stringify(goldenState(CASE)));
  });
  it('golden path spends exactly 22 and reaches an equal game with swapped roles', () => {
    expect(goldenState(CASE).spent).toBe(22);
    const sw = goldenState(CASE, ['scribe', 'scout']);
    expect(sw.spent).toBe(22);
    expect(sw.opened).toHaveLength(goldenState(CASE).opened.length);
  });
});
