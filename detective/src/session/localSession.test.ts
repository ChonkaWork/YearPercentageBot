import { describe, expect, it } from 'vitest';
import { CASE } from '../content/case';
import { finishSteps, goldenSteps } from '../engine/testkit';
import type { Snapshot } from '../shared/session';
import { createLocalSession } from './localSession';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe('localSession', () => {
  it('starts idle, creates a game in brief, and views are per seat', () => {
    const s = createLocalSession({ storage: memory() });
    expect(s.get().status).toBe('idle');
    s.create('Оля');
    expect(s.get()).toMatchObject({ status: 'game', link: 'local', seat: 0, names: ['Оля', 'Оля'] });
    expect(s.get().view).toMatchObject({ phase: 'brief', role: 'scout', seat: 0 });
    s.setSeat(1);
    expect(s.get().view).toMatchObject({ role: 'scribe', seat: 1 });
  });

  it('plays the golden path to done and the result is perfect', () => {
    let t = 0;
    const s = createLocalSession({ storage: memory(), now: () => (t += 1000) });
    const seen: Snapshot[] = [];
    s.subscribe((x) => seen.push(x));
    s.create('Оля');
    for (const st of [...goldenSteps(CASE), ...finishSteps(CASE)]) { s.setSeat(st.seat); s.send(st.intent); expect(s.get().lastError).toBeNull(); }
    const v = s.get().view!;
    expect(v.phase).toBe('done');
    expect(v.spent).toBe(22);
    expect(v.result).toMatchObject({ score: 100, stars: 3 });
    expect(seen.length).toBeGreaterThan(30);
  });

  it('reports errors, wrong guesses (with n), and clears the error on the next accepted change', () => {
    const s = createLocalSession({ storage: memory() });
    s.create('x');
    s.send({ t: 'open', node: 'a_bed' });
    expect(s.get().lastError).toBe('bad_phase');
    for (const seat of [0, 1] as const) { s.setSeat(seat); s.send({ t: 'ready', on: true }); }
    expect(s.get().lastError).toBeNull();
    s.setSeat(0);
    s.send({ t: 'open', node: 'a_bed' });
    s.send({ t: 'open', node: 'a_bench' });
    s.setSeat(1);
    s.send({ t: 'open', node: 'b_register', value: '11' });
    expect(s.get().lastWrong).toMatchObject({ node: 'b_register', n: 1 });
    s.send({ t: 'open', node: 'b_register', value: '12' });
    expect(s.get().lastWrong?.n).toBe(2);
    s.send({ t: 'open', node: 'b_register', value: '12' });
    expect(s.get().lastError).toBe('already_tried');
    s.send({ t: 'seen', node: 'b_register' });
    expect(s.get().lastError).toBeNull();
  });

  it('persists and resumes; leave clears; again swaps roles', () => {
    const storage = memory();
    const a = createLocalSession({ storage });
    a.create('x');
    for (const seat of [0, 1] as const) { a.setSeat(seat); a.send({ t: 'ready', on: true }); }
    const b = createLocalSession({ storage });
    b.create('y');
    expect(b.get().view?.phase).toBe('play');
    b.leave();
    expect(b.get().status).toBe('idle');
    const c = createLocalSession({ storage });
    c.create('z');
    expect(c.get().view?.phase).toBe('brief');
    // golden to done, then again
    let t = 0;
    const d = createLocalSession({ storage: memory(), now: () => (t += 1000) });
    d.create('q');
    for (const st of [...goldenSteps(CASE), ...finishSteps(CASE)]) { d.setSeat(st.seat); d.send(st.intent); }
    for (const seat of [0, 1] as const) { d.setSeat(seat); d.send({ t: 'again', on: true }); }
    d.setSeat(0);
    expect(d.get().view).toMatchObject({ phase: 'brief', role: 'scribe' });
  });

  it('works without storage and ignores corrupt storage', () => {
    const s = createLocalSession({ storage: null });
    s.create('x');
    expect(s.get().status).toBe('game');
    const bad = memory();
    bad.setItem('det.solo', '{oops');
    const u = createLocalSession({ storage: bad });
    u.create('x');
    expect(u.get().view?.phase).toBe('brief');
  });

  it('unsubscribe stops notifications', () => {
    const s = createLocalSession({ storage: null });
    let n = 0;
    const off = s.subscribe(() => n++);
    s.create('x');
    off();
    s.setSeat(1);
    expect(n).toBe(1);
  });
});
