import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot.ts';
import { UK } from '../content/uk.ts';
import { RULES } from '../content/rules.ts';
import { STORAGE } from '../shared/constants.ts';
import type { Intent } from '../shared/types.ts';
import { createLocalSession } from './localSession.ts';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, m }; };

/** The seat's own pending intent: a pick on its turn, a place when its shelf waits for a column. */
const mustAct = (v: { phase: string; yourTurn: boolean; toPlace: unknown[]; you: 0 | 1 }): boolean =>
  (v.phase === 'draft' && v.yourTurn) || (v.phase === 'wall' && v.toPlace[v.you] !== null);

/** The human (or the one on the phone) plays bot moves from its own view until the game is done. */
function playHuman(sess: ReturnType<typeof createLocalSession>, limit = 600): number {
  let n = 0;
  for (; n < limit; n++) {
    const v = sess.get().view!;
    if (v.phase === 'done') break;
    expect(mustAct(v)).toBe(true);   // the session shows the view of the seat that must act
    const intent: Intent = chooseIntent(RULES, v, 'greedy');
    sess.send(intent);
    expect(sess.get().lastError).toBeNull();
  }
  return n;
}

describe('local session', () => {
  for (const free of [false, true]) it(`bot mode plays to done with botDelay 0 on the ${free ? 'free' : 'painted'} stove; the bot also answers its own place`, () => {
    for (const level of ['greedy', 'strong'] as const) {
      const s = createLocalSession({ mode: 'bot', level, seed: 3, botDelay: 0, storage: null, free });
      s.create('Оля', false);
      expect(s.get().names).toEqual(['Оля', level === 'greedy' ? UK.botNameGreedy : UK.botNameStrong]);
      expect(s.get()).toMatchObject({ status: 'game', link: 'local', mode: 'bot', botLevel: level, seat: 0, free });
      expect(s.get().view!.free).toBe(free);
      const n = playHuman(s);
      expect(n).toBeGreaterThan(10);
      const v = s.get().view!;
      expect(v.phase).toBe('done');
      expect(v.result).not.toBeNull();
      expect(v.log.some((e) => e.seat === 1 && e.k === 'pick')).toBe(true);
      if (free) expect(v.log.some((e) => e.seat === 1 && e.k === 'tile')).toBe(true);
    }
  });

  it('the stove of the Title applies when the options do not fix it', () => {
    const s = createLocalSession({ mode: 'bot', seed: 3, botDelay: 0, storage: null });
    s.create('Оля', true);
    expect(s.get().free).toBe(true);
    expect(s.get().view!.free).toBe(true);
  });

  it('the bot votes again at once and the rematch starts with the loser', () => {
    const s = createLocalSession({ mode: 'bot', seed: 4, botDelay: 0, storage: null });
    s.create('Оля', false);
    playHuman(s);
    const loser = s.get().view!.result!.winner === 0 ? 1 : 0;
    s.send({ t: 'again', on: true });
    const v = s.get().view!;
    expect(v.phase).toBe('draft');
    expect(v.game).toBe(1);
    expect(v.first).toBe(loser);
  });

  it('bot moves go through the timers when the delay is above 0', () => {
    const queue: { fn: () => void; ms: number }[] = [];
    const s = createLocalSession({ mode: 'bot', seed: 3, storage: null, timers: { set: (fn, ms) => { queue.push({ fn, ms }); return queue.length; }, clear: () => {} } });
    s.create('Оля', false);
    // the human plays until the bot has the turn
    while (s.get().view!.turn !== 1) s.send(chooseIntent(RULES, s.get().view!, 'greedy'));
    for (let i = 0; i < 6 && s.get().view!.turn === 1; i++) {
      const t = queue.shift()!;
      expect(t.ms).toBeGreaterThanOrEqual(700);
      expect(t.ms).toBeLessThanOrEqual(1300);
      t.fn();
    }
    expect(s.get().view!.turn).toBe(0);
  });

  for (const free of [false, true]) it(`hot seat follows the seat that must act, also in the wall phase (${free ? 'free' : 'painted'} stove)`, () => {
    const s = createLocalSession({ mode: 'hotseat', seed: 5, storage: null, free });
    s.create('x', false);
    expect(s.get().names).toEqual([UK.hotseatNames[0], UK.hotseatNames[1]]);
    expect(s.get().free).toBe(free);
    let sawWall = false;
    for (let i = 0; i < 400 && s.get().view!.phase !== 'done'; i++) {
      const snap = s.get();
      const v = snap.view!;
      if (v.phase === 'draft') expect(snap.seat).toBe(v.turn);
      else {
        sawWall = true;
        expect(snap.seat).toBe(v.toPlace[0] ? 0 : 1);
      }
      s.send(chooseIntent(RULES, v, 'greedy'));
      expect(s.get().lastError).toBeNull();
      if (i === 5) {
        const t = s.get().seat;
        s.setSeat?.(t === 0 ? 1 : 0);
        expect(s.get().seat).toBe(t === 0 ? 1 : 0);
        expect(s.get().view!.you).toBe(t === 0 ? 1 : 0);
        s.setSeat?.(t);
      }
    }
    expect(s.get().view!.phase).toBe('done');
    expect(sawWall).toBe(free);
    s.send({ t: 'again', on: true });          // one tap restarts
    expect(s.get().view!.phase).toBe('draft');
    expect(s.get().view!.game).toBe(1);
    expect(s.get().free).toBe(free);
  });

  it('saves after every accepted intent and resumes; a damaged or foreign save is dropped', () => {
    const st = mem();
    const a = createLocalSession({ mode: 'bot', seed: 3, botDelay: 0, storage: st });
    a.create('Оля', false);
    a.send(chooseIntent(RULES, a.get().view!, 'greedy'));
    const seq = a.get().view!.seq;
    expect(JSON.parse(st.m.get(STORAGE.local)!)).toMatchObject({ v: 1, mode: 'bot', level: 'greedy', name: 'Оля' });
    const b = createLocalSession({ mode: 'bot', seed: 99, botDelay: 0, storage: st, resume: true });
    b.create('інша', false);
    expect(b.get().view!.seq).toBe(seq);
    expect(b.get().names[0]).toBe('Оля');
    // without `resume` a new game starts
    const c = createLocalSession({ mode: 'bot', seed: 99, botDelay: 0, storage: st });
    c.create('Оля', false);
    expect(c.get().view!.seq).not.toBe(seq);
    // another mode does not resume this save
    const h = createLocalSession({ mode: 'hotseat', seed: 5, storage: st, resume: true });
    h.create('x', false);
    expect(h.get().view!.seq).toBe(1);
    // the save of the new game above replaced it: put a good one back and damage it three ways
    const good = createLocalSession({ mode: 'bot', seed: 3, botDelay: 0, storage: st });
    good.create('Оля', false);
    good.send(chooseIntent(RULES, good.get().view!, 'greedy'));
    const raw = st.m.get(STORAGE.local)!;
    const damage = (fn: (j: { state: Record<string, unknown> } & Record<string, unknown>) => void): void => {
      const j = JSON.parse(raw);
      fn(j);
      st.setItem(STORAGE.local, JSON.stringify(j));
      const d = createLocalSession({ mode: 'bot', seed: 5, botDelay: 0, storage: st, resume: true });
      d.create('Оля', false);
      expect(d.get().status).toBe('game');
      expect(d.get().view!.trays).not.toEqual(good.get().view!.trays);   // a fresh game, not the damaged one
      expect(JSON.stringify(d.get().view)).not.toContain('nonsense');
    };
    damage((j) => { (j.state.bag as string[])[0] = 'nonsense'; });
    damage((j) => { (j.state.players as { score: number }[])[0].score = -9; });
    damage((j) => { j.v = 2; });
    st.setItem(STORAGE.local, '{broken');
    const e = createLocalSession({ mode: 'bot', seed: 5, botDelay: 0, storage: st, resume: true });
    e.create('Оля', false);
    expect(e.get().status).toBe('game');
  });

  it('leave keeps the save', () => {
    const st = mem();
    const a = createLocalSession({ mode: 'hotseat', seed: 5, storage: st });
    a.create('x', false);
    a.leave();
    expect(a.get().status).toBe('idle');
    expect(st.m.has(STORAGE.local)).toBe(true);
  });
});
