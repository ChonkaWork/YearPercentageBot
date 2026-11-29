import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot';
import { CONTENT } from '../engine/engine';
import { STORAGE } from '../shared/constants';
import type { Snapshot } from '../shared/session';
import type { GameState, Intent } from '../shared/types';
import { stateFromView } from '../game/debugApi';
import { createLocalSession } from './localSession';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, m }; };
const turnOf = (s: Snapshot): GameState => stateFromView(s.view!);

function playHuman(sess: ReturnType<typeof createLocalSession>, limit = 300): number {
  let n = 0;
  for (; n < limit; n++) {
    const v = sess.get().view!;
    if (v.phase === 'done') break;
    const intent: Intent = chooseIntent(CONTENT, turnOf(sess.get()), v.you, 'greedy');
    sess.send(intent);
  }
  return n;
}

describe('local session', () => {
  it('bot mode plays to done with botDelay 0, the bot taking several turns and its bonus patches itself', () => {
    const s = createLocalSession({ mode: 'bot', level: 'greedy', seed: 3, botDelay: 0, storage: null });
    s.create('Оля');
    expect(s.get().names).toEqual(['Оля', 'Тітка Мотря']);
    playHuman(s);
    const v = s.get().view!;
    expect(v.phase).toBe('done');
    expect(v.result).not.toBeNull();
    expect(v.players[1].placed.length + v.players[1].passes).toBeGreaterThan(5);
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

  it('bot moves go through the timers when the delay is above 0', () => {
    const queue: (() => void)[] = [];
    const s = createLocalSession({ mode: 'bot', seed: 3, botDelay: 1000, storage: null, timers: { set: (fn) => { queue.push(fn); return queue.length; }, clear: () => {} } });
    s.create('Оля');
    // it is the bot's turn first with this seed or ours; make sure we end on the human's turn
    for (let i = 0; i < 5 && s.get().view!.turn === 1; i++) queue.shift()?.();
    expect(s.get().view!.turn).toBe(0);
  });

  it('hot seat follows the turn and setSeat looks from the other side', () => {
    const s = createLocalSession({ mode: 'hotseat', seed: 5, storage: null });
    s.create('x');
    expect(s.get().names).toEqual(['Перша відьма', 'Друга відьма']);
    for (let i = 0; i < 6; i++) {
      const snap = s.get();
      expect(snap.seat).toBe(snap.view!.turn);
      s.send(chooseIntent(CONTENT, turnOf(snap), snap.seat, 'greedy'));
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

  it('saves after every accepted intent and resumes; a damaged or foreign save is dropped', () => {
    const st = mem();
    const a = createLocalSession({ mode: 'bot', seed: 3, botDelay: 0, storage: st });
    a.create('Оля');
    a.send({ t: 'pass' });
    const seq = a.get().view!.last!.seq;
    expect(JSON.parse(st.m.get(STORAGE.local)!).v).toBe(1);
    const b = createLocalSession({ mode: 'bot', seed: 99, botDelay: 0, storage: st, resume: true });
    b.create('інша');
    expect(b.get().view!.last!.seq).toBe(seq);
    expect(b.get().names[0]).toBe('Оля');
    // without `resume` a new game starts
    const c = createLocalSession({ mode: 'bot', seed: 99, botDelay: 0, storage: st });
    c.create('Оля');
    expect(c.get().view!.last?.seq ?? 0).not.toBe(seq);
    // unknown piece id
    const saved = JSON.parse(st.m.get(STORAGE.local)!);
    saved.state.circle[0] = 'nonsense';
    st.setItem(STORAGE.local, JSON.stringify(saved));
    const d = createLocalSession({ mode: 'bot', seed: 5, botDelay: 0, storage: st, resume: true });
    d.create('Оля');
    expect(d.get().view!.circle).not.toContain('nonsense');
    expect(st.m.has(STORAGE.local)).toBe(true);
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
