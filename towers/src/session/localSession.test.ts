import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot.ts';
import { UK } from '../content/uk.ts';
import { newGame } from '../engine/engine.ts';
import { stateFromView } from '../engine/stateFromView.ts';
import { STORAGE } from '../shared/constants.ts';
import type { Intent } from '../shared/types.ts';
import { createLocalSession, peekSavedLocal, type LocalSession } from './localSession.ts';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, m }; };

/** The human (or the one on the phone) plays greedy intents from its own view until the game is done. */
function playHuman(sess: LocalSession, limit = 600): number {
  let n = 0;
  for (; n < limit; n++) {
    const v = sess.get().view!;
    if (v.phase === 'done') break;
    const intent: Intent = chooseIntent(stateFromView(v), v.you, 'greedy');
    sess.send(intent);
    expect(sess.get().lastError).toBeNull();
  }
  return n;
}

const sync = (s: Parameters<typeof chooseIntent>[0], seat: 0 | 1, level: 'greedy' | 'strong') => chooseIntent(s, seat, level);

describe('local session: bot', () => {
  it('plays to done with botDelay 0 and a synchronous think, both levels, with and without charms', () => {
    for (const level of ['greedy', 'strong'] as const) for (const powers of [false, true]) {
      const s = createLocalSession({ mode: 'bot', level, seed: 3, botDelay: 0, think: sync, storage: null });
      s.create('Оля', powers);
      expect(s.get().names).toEqual(['Оля', level === 'greedy' ? UK.botNameGreedy : UK.botNameStrong]);
      expect(s.get()).toMatchObject({ status: 'game', link: 'local', mode: 'bot', botLevel: level, seat: 0, botThinking: false, powers });
      playHuman(s);
      const v = s.get().view!;
      expect(v.phase).toBe('done');
      expect(v.result).not.toBeNull();
      expect(v.witches[1].every((c) => c >= 0)).toBe(true);
      if (powers) expect(v.powers[1]).not.toBeNull();
    }
  });

  it('the bot picks and places on its own turn, and the bot goes first when it is first', () => {
    const s = createLocalSession({ mode: 'bot', seed: 3, first: 1, botDelay: 0, think: sync, storage: null });
    s.create('Оля', true);
    // charms: the second player (the human) picks first; then the bot picks, and the bot places first
    expect(s.get().view!.phase).toBe('pick');
    expect(s.get().view!.yourTurn).toBe(true);
    s.send({ t: 'pick', power: s.get().view!.offer[0] });
    expect(s.get().view!.phase).toBe('setup');
    expect(s.get().view!.witches[1][0]).toBeGreaterThanOrEqual(0);
    expect(s.get().view!.yourTurn).toBe(true);
  });

  it('the bot votes again at once and the rematch starts with the loser; it never touches the charm switch', () => {
    const s = createLocalSession({ mode: 'bot', seed: 4, botDelay: 0, think: sync, storage: null });
    s.create('Оля', false);
    playHuman(s);
    const loser = s.get().view!.result!.winner === 0 ? 1 : 0;
    s.send({ t: 'mode', powers: true });
    expect(s.get().view!.nextPowers).toBe(true);
    s.send({ t: 'again', on: true });
    const v = s.get().view!;
    expect(v.game).toBe(1);
    expect(v.first).toBe(loser);
    expect(v.opts.powers).toBe(true);
    expect(v.phase).toBe('pick');
  });

  it('async think: botThinking is true until the answer and the pause arrive, and a late answer after leave is dropped', async () => {
    const queue: { fn: () => void; ms: number }[] = [];
    const timers = { set: (fn: () => void, ms: number) => { queue.push({ fn, ms }); return queue.length; }, clear: (h: unknown) => { const q = queue[(h as number) - 1]; if (q) q.fn = () => {}; } };
    let release: (() => void) | null = null;
    const think = (st: Parameters<typeof chooseIntent>[0], seat: 0 | 1, lv: 'greedy' | 'strong') => new Promise<Intent>((ok) => { release = () => ok(chooseIntent(st, seat, lv)); });
    const s = createLocalSession({ mode: 'bot', seed: 3, first: 1, think, timers, storage: null });
    const seen: boolean[] = [];
    s.subscribe((x) => seen.push(x.botThinking));
    s.create('Оля', false);
    expect(s.get().botThinking).toBe(true);
    expect(queue[0].ms).toBe(700);
    release!();
    await Promise.resolve();
    await Promise.resolve();
    expect(s.get().botThinking).toBe(true);     // the pause is not over yet
    queue[0].fn();
    expect(s.get().view!.witches[1][0]).toBeGreaterThanOrEqual(0);
    expect(s.get().view!.yourTurn).toBe(true);
    expect(s.get().botThinking).toBe(false);
    expect(seen).toContain(true);
    // a new game, leave while the bot is thinking, the answer arrives late: nothing happens
    const t = createLocalSession({ mode: 'bot', seed: 3, first: 1, think, timers, storage: null });
    t.create('Оля', false);
    t.leave();
    release!();
    await Promise.resolve();
    queue.forEach((q) => q.fn());
    expect(t.get().status).toBe('idle');
  });

  it('falls back to chooseIntent when no worker exists (default think in node)', async () => {
    const s = createLocalSession({ mode: 'bot', seed: 3, first: 1, botDelay: 0, storage: null });
    s.create('Оля', false);
    await new Promise((r) => setTimeout(r, 30));
    expect(s.get().view!.witches[1][0]).toBeGreaterThanOrEqual(0);
    s.dispose();
  });

  it('load replaces the state (tests build positions with it)', () => {
    const s = createLocalSession({ mode: 'hotseat', seed: 5, storage: null });
    s.create('x', false);
    const st = newGame(9, { powers: false });
    st.witches = [[0, 4], [20, 24]];
    st.board[1] = 1; st.board[2] = 3;
    st.phase = 'play'; st.turn = 0; st.first = 0;
    s.load(st);
    expect(s.get().view!.board[2]).toBe(3);
    expect(s.get().view!.phase).toBe('play');
    s.send({ t: 'turn', steps: [{ k: 'move', w: 0, c: 1 }, { k: 'build', w: 0, c: 6 }] });
    expect(s.get().lastError).toBeNull();
    expect(s.get().view!.board[6]).toBe(1);
  });
});

describe('local session: hot seat', () => {
  it('follows the turn through pick, setup and play, and setSeat looks from the other side', () => {
    const s = createLocalSession({ mode: 'hotseat', seed: 5, storage: null });
    s.create('x', true);
    expect(s.get().names).toEqual([UK.hotseatNames[0], UK.hotseatNames[1]]);
    expect(s.get().view!.phase).toBe('pick');
    for (let i = 0; i < 12; i++) {
      const snap = s.get();
      expect(snap.seat).toBe(snap.view!.turn);
      expect(snap.view!.yourTurn).toBe(true);
      const v = snap.view!;
      s.send(chooseIntent(stateFromView(v), v.you, 'greedy'));
      expect(s.get().lastError).toBeNull();
    }
    expect(s.get().view!.phase).toBe('play');
    const t = s.get().view!.turn;
    s.setSeat?.(t === 0 ? 1 : 0);
    expect(s.get().seat).toBe(t === 0 ? 1 : 0);
    expect(s.get().view!.yourTurn).toBe(false);
    s.setSeat?.(t);
    playHuman(s);
    expect(s.get().view!.phase).toBe('done');
    s.send({ t: 'again', on: true });          // one tap restarts
    expect(s.get().view!.phase).not.toBe('done');
    expect(s.get().view!.game).toBe(1);
  });
});

describe('local session: saves', () => {
  it('saves after every accepted intent and resumes; a damaged or foreign save is dropped', () => {
    const st = mem();
    const a = createLocalSession({ mode: 'bot', seed: 3, botDelay: 0, think: sync, storage: st });
    a.create('Оля', false);
    a.send({ t: 'place', c: 12 });
    const seq = a.get().view!.seq;
    expect(JSON.parse(st.m.get(STORAGE.local)!)).toMatchObject({ v: 1, mode: 'bot', level: 'greedy', name: 'Оля' });
    expect(peekSavedLocal(st)).toEqual({ mode: 'bot', level: 'greedy', name: 'Оля' });
    const b = createLocalSession({ mode: 'bot', seed: 99, botDelay: 0, think: sync, storage: st, resume: true });
    b.create('інша', false);
    expect(b.get().view!.seq).toBe(seq);
    expect(b.get().names[0]).toBe('Оля');
    // without `resume` a new game starts and overwrites the save
    const c = createLocalSession({ mode: 'bot', seed: 99, botDelay: 0, think: sync, storage: st });
    c.create('Оля', false);
    expect(c.get().view!.seq).not.toBe(seq);
    // another mode does not resume this save
    const h = createLocalSession({ mode: 'hotseat', seed: 5, storage: st, resume: true });
    h.create('x', false);
    expect(h.get().view!.seq).toBe(0);
    // damage a good save three ways
    const good = createLocalSession({ mode: 'bot', seed: 3, botDelay: 0, think: sync, storage: st });
    good.create('Оля', false);
    good.send({ t: 'place', c: 12 });
    const raw = st.m.get(STORAGE.local)!;
    const damage = (fn: (j: { state: Record<string, unknown> } & Record<string, unknown>) => void): void => {
      const j = JSON.parse(raw);
      fn(j);
      st.setItem(STORAGE.local, JSON.stringify(j));
      expect(peekSavedLocal(st)).toBeNull();
      const d = createLocalSession({ mode: 'bot', seed: 5, botDelay: 0, think: sync, storage: st, resume: true });
      d.create('Оля', false);
      expect(d.get().status).toBe('game');
      expect(d.get().view!.witches[0]).toEqual([-1, -1]);   // a fresh game, not the damaged one
    };
    damage((j) => { (j.state.board as number[])[0] = 9; });
    damage((j) => { j.state.witches = [[3, 3], [-1, -1]]; });
    damage((j) => { j.v = 2; });
    damage((j) => { j.state.powers = ['nonsense', null]; });
    st.setItem(STORAGE.local, '{broken');
    const e = createLocalSession({ mode: 'bot', seed: 5, botDelay: 0, think: sync, storage: st, resume: true });
    e.create('Оля', false);
    expect(e.get().status).toBe('game');
  });

  it('leave keeps the save', () => {
    const st = mem();
    const a = createLocalSession({ mode: 'hotseat', seed: 5, storage: st });
    a.create('x', false);
    a.send({ t: 'place', c: 12 });
    a.leave();
    expect(a.get().status).toBe('idle');
    expect(st.m.has(STORAGE.local)).toBe(true);
  });
});
