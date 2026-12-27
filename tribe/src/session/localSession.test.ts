import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot.ts';
import { RULES } from '../content/cards.ts';
import { UK } from '../content/theme/uk.ts';
import { STORAGE } from '../shared/constants.ts';
import { createLocalSession } from './localSession.ts';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, m }; };

/** The human (or the one on the phone) plays bot moves from its own view until the game is done. */
function playHuman(sess: ReturnType<typeof createLocalSession>, limit = 600): number {
  let n = 0;
  for (; n < limit; n++) {
    const v = sess.get().view!;
    if (v.phase === 'done') break;
    expect(v.yourTurn).toBe(true);   // the session shows the view of the seat that must act
    sess.send(chooseIntent(RULES, v, 'greedy'));
    expect(sess.get().lastError).toBeNull();
  }
  return n;
}

describe('local session', () => {
  it('bot mode plays to done with botDelay 0 against both bots', () => {
    for (const level of ['greedy', 'strong'] as const) {
      const s = createLocalSession({ mode: 'bot', level, seed: 3, botDelay: 0, storage: null });
      s.create('Оля');
      expect(s.get().names).toEqual(['Оля', level === 'greedy' ? UK.botNameGreedy : UK.botNameStrong]);
      expect(s.get()).toMatchObject({ status: 'game', link: 'local', mode: 'bot', botLevel: level, seat: 0 });
      expect(playHuman(s)).toBeGreaterThan(10);
      const v = s.get().view!;
      expect(v.phase).toBe('done');
      expect(v.result).not.toBeNull();
      expect(v.log.some((e) => e.seat === 1 && e.k === 'call')).toBe(true);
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
    expect(v.opener).toBe(loser);
  });

  it('bot moves go through the timers when the delay is above 0', () => {
    const queue: { fn: () => void; ms: number }[] = [];
    const s = createLocalSession({ mode: 'bot', seed: 3, storage: null, timers: { set: (fn, ms) => { queue.push({ fn, ms }); return queue.length; }, clear: () => {} } });
    s.create('Оля');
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

  it('a bot that looks first still moves in its next decision, with and without a delay', () => {
    for (const level of ['greedy', 'strong'] as const) {
      const queue: (() => void)[] = [];
      for (const botDelay of [0, 5]) {
        let looks = 0;
        for (let seed = 1; seed <= 4; seed++) {
          const s = createLocalSession({ mode: 'bot', level, seed, botDelay, storage: null, timers: { set: (fn) => queue.push(fn), clear: () => {} } });
          s.create('Оля');
          for (let n = 0; n < 400 && s.get().view!.phase !== 'done'; n++) {
            while (queue.length) queue.shift()!();
            const v = s.get().view!;
            if (v.phase !== 'done') { expect(v.turn).toBe(0); s.send(chooseIntent(RULES, v, 'greedy')); }
          }
          expect(s.get().view!.phase).toBe('done');
          looks += s.get().view!.log.filter((e) => e.seat === 1 && e.k === 'arrive' && e.look).length;
        }
        expect(looks, `${level} ${botDelay}`).toBeGreaterThan(0);
      }
    }
  });

  it('hot seat follows the seat that must act', () => {
    const s = createLocalSession({ mode: 'hotseat', seed: 5, storage: null });
    s.create('x');
    expect(s.get().names).toEqual([UK.hotseatNames[0], UK.hotseatNames[1]]);
    for (let i = 0; i < 400 && s.get().view!.phase !== 'done'; i++) {
      const snap = s.get();
      const v = snap.view!;
      expect(snap.seat).toBe(v.turn);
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
    s.send({ t: 'again', on: true });          // one tap restarts
    expect(s.get().view!.phase).toBe('play');
    expect(s.get().view!.game).toBe(1);
  });

  it('saves after every accepted intent and resumes exactly the same view', () => {
    const st = mem();
    const a = createLocalSession({ mode: 'bot', seed: 3, botDelay: 0, storage: st });
    a.create('Оля');
    a.send(chooseIntent(RULES, a.get().view!, 'greedy'));
    expect(JSON.parse(st.m.get(STORAGE.local)!)).toMatchObject({ v: 1, mode: 'bot', level: 'greedy', name: 'Оля' });
    const b = createLocalSession({ mode: 'bot', seed: 99, botDelay: 0, storage: st, resume: true });
    b.create('інша');
    expect(b.get().view).toEqual(a.get().view);
    expect(b.get().names[0]).toBe('Оля');
    // another mode does not resume this save
    const h = createLocalSession({ mode: 'hotseat', seed: 5, storage: st, resume: true });
    h.create('x');
    expect(h.get().view!.turnNo).toBe(1);
    // without `resume` a new game starts
    const c = createLocalSession({ mode: 'bot', seed: 99, botDelay: 0, storage: st });
    c.create('Оля');
    expect(c.get().view!.row).not.toEqual(a.get().view!.row);
  });

  it('drops a damaged save and starts afresh', () => {
    const st = mem();
    const good = createLocalSession({ mode: 'bot', seed: 3, botDelay: 0, storage: st });
    good.create('Оля');
    good.send(chooseIntent(RULES, good.get().view!, 'greedy'));
    const raw = st.m.get(STORAGE.local)!;
    const fresh = createLocalSession({ mode: 'bot', seed: 5, botDelay: 0, storage: null });
    fresh.create('Оля');
    const damage = (fn: (j: { state: Record<string, unknown> } & Record<string, unknown>) => void): void => {
      const j = JSON.parse(raw);
      fn(j);
      st.setItem(STORAGE.local, JSON.stringify(j));
      const d = createLocalSession({ mode: 'bot', seed: 5, botDelay: 0, storage: st, resume: true });
      d.create('Оля');
      expect(d.get().status).toBe('game');
      expect(d.get().view).toEqual(fresh.get().view);   // a fresh game, not the damaged one
      expect(JSON.stringify(d.get().view)).not.toContain('nonsense');
    };
    damage((j) => { (j.state.deck as string[])[0] = 'nonsense'; });
    damage((j) => { (j.state.camps as { score: number }[])[0].score = -9; });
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
