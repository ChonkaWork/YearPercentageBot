import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot.ts';
import { UK } from '../content/uk.ts';
import { CONTENT } from '../engine/engine.ts';
import { STORAGE } from '../shared/constants.ts';
import type { Intent } from '../shared/types.ts';
import { createLocalSession } from './localSession.ts';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, m }; };

/** The human (or the one on the phone) plays bot moves from its own view until the game is done. */
function playHuman(sess: ReturnType<typeof createLocalSession>, limit = 400): number {
  let n = 0;
  for (; n < limit; n++) {
    const v = sess.get().view!;
    if (v.phase === 'done') break;
    const intent: Intent = chooseIntent(CONTENT, v, 'greedy');
    sess.send(intent);
    expect(sess.get().lastError).toBeNull();
  }
  return n;
}

describe('local session', () => {
  it('bot mode plays to done with botDelay 0; the bot answers every human move, its own discards included', () => {
    for (const level of ['greedy', 'strong'] as const) {
      const s = createLocalSession({ mode: 'bot', level, seed: 3, botDelay: 0, storage: null });
      s.create('Оля');
      expect(s.get().names).toEqual(['Оля', level === 'greedy' ? UK.botNameGreedy : UK.botNameStrong]);
      expect(s.get()).toMatchObject({ status: 'game', link: 'local', mode: 'bot', botLevel: level, seat: 0 });
      playHuman(s);
      const v = s.get().view!;
      expect(v.phase).toBe('done');
      expect(v.result).not.toBeNull();
      expect(v.players[1].turns).toBeGreaterThan(5);
      // the human is never left with a pending discard on the bot's turn
      expect(v.pending).toBe(0);
    }
  });

  it('the bot votes again at once and the rematch starts with the loser', () => {
    const s = createLocalSession({ mode: 'bot', seed: 4, botDelay: 0, storage: null });
    s.create('Оля');
    playHuman(s);
    const loser = s.get().view!.result!.winner === 0 ? 1 : 0;
    s.send({ t: 'again', on: true });
    const v = s.get().view!;
    expect(v.phase).toBe('play');
    expect(v.game).toBe(1);
    expect(v.first).toBe(loser);
  });

  it('bot moves go through the timers when the delay is above 0, and a discard waits 350 ms', () => {
    const queue: { fn: () => void; ms: number }[] = [];
    const s = createLocalSession({ mode: 'bot', seed: 3, storage: null, timers: { set: (fn, ms) => { queue.push({ fn, ms }); return queue.length; }, clear: () => {} } });
    s.create('Оля');
    for (let i = 0; i < 6 && s.get().view!.turn === 1; i++) {
      const t = queue.shift()!;
      expect(t.ms).toBeGreaterThanOrEqual(350);
      expect(t.ms).toBeLessThanOrEqual(1300);
      t.fn();
    }
    expect(s.get().view!.turn).toBe(0);
  });

  it('hot seat follows the turn and setSeat looks from the other side', () => {
    const s = createLocalSession({ mode: 'hotseat', seed: 5, storage: null });
    s.create('x');
    expect(s.get().names).toEqual([UK.hotseatNames[0], UK.hotseatNames[1]]);
    for (let i = 0; i < 6; i++) {
      const snap = s.get();
      expect(snap.seat).toBe(snap.view!.turn);
      s.send(chooseIntent(CONTENT, snap.view!, 'greedy'));
    }
    const t = s.get().view!.turn;
    s.setSeat?.(t === 0 ? 1 : 0);
    expect(s.get().seat).toBe(t === 0 ? 1 : 0);
    expect(s.get().view!.yourTurn).toBe(false);
    s.setSeat?.(t);
    playHuman(s);
    expect(s.get().view!.phase).toBe('done');
    s.send({ t: 'again', on: true });          // one tap restarts
    expect(s.get().view!.phase).toBe('play');
  });

  it('hot seat: a blind pysanka is hidden from the seat that is not looking', () => {
    const s = createLocalSession({ mode: 'hotseat', seed: 5, storage: null });
    s.create('x');
    const mover = s.get().view!.turn;
    s.send({ t: 'draw', tier: 1 });
    expect(s.get().lastError).toBeNull();
    s.setSeat?.(mover);
    expect(s.get().view!.players[mover].reserved[0].card).not.toBeNull();
    s.setSeat?.(mover === 0 ? 1 : 0);
    expect(s.get().view!.players[mover].reserved[0].card).toBeNull();
  });

  it('saves after every accepted intent and resumes; a damaged or foreign save is dropped', () => {
    const st = mem();
    const a = createLocalSession({ mode: 'bot', seed: 3, botDelay: 0, storage: st });
    a.create('Оля');
    a.send({ t: 'take', colors: ['yellow', 'red', 'green'] });
    const seq = a.get().view!.seq;
    expect(JSON.parse(st.m.get(STORAGE.local)!)).toMatchObject({ v: 1, mode: 'bot', level: 'greedy', name: 'Оля' });
    const b = createLocalSession({ mode: 'bot', seed: 99, botDelay: 0, storage: st, resume: true });
    b.create('інша');
    expect(b.get().view!.seq).toBe(seq);
    expect(b.get().names[0]).toBe('Оля');
    // without `resume` a new game starts
    const c = createLocalSession({ mode: 'bot', seed: 99, botDelay: 0, storage: st });
    c.create('Оля');
    expect(c.get().view!.seq).not.toBe(seq);
    // another mode does not resume this save
    const h = createLocalSession({ mode: 'hotseat', seed: 5, storage: st, resume: true });
    h.create('x');
    expect(h.get().view!.seq).toBe(0);
    // the save of the new game above replaced it: put a good one back and damage it three ways
    const good = createLocalSession({ mode: 'bot', seed: 3, botDelay: 0, storage: st });
    good.create('Оля');
    good.send({ t: 'take', colors: ['yellow', 'red', 'green'] });
    const raw = st.m.get(STORAGE.local)!;
    const damage = (fn: (j: { state: Record<string, unknown> } & Record<string, unknown>) => void): void => {
      const j = JSON.parse(raw);
      fn(j);
      st.setItem(STORAGE.local, JSON.stringify(j));
      const d = createLocalSession({ mode: 'bot', seed: 5, botDelay: 0, storage: st, resume: true });
      d.create('Оля');
      expect(d.get().status).toBe('game');
      expect(d.get().view!.rows).not.toEqual(good.get().view!.rows);   // a fresh game, not the damaged one
      expect(JSON.stringify(d.get().view)).not.toContain('nonsense');
    };
    damage((j) => { (j.state.rows as string[][])[0][0] = 'nonsense'; });
    damage((j) => { (j.state.bank as Record<string, number>).red = 9; });
    damage((j) => { j.v = 2; });
    st.setItem(STORAGE.local, '{broken');
    const e = createLocalSession({ mode: 'bot', seed: 5, botDelay: 0, storage: st, resume: true });
    e.create('Оля');
    expect(e.get().status).toBe('game');
  });

  it('leave keeps the save', () => {
    const st = mem();
    const a = createLocalSession({ mode: 'hotseat', seed: 5, storage: st });
    a.create('x');
    a.leave();
    expect(a.get().status).toBe('idle');
    expect(st.m.has(STORAGE.local)).toBe(true);
  });
});
