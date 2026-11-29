import { describe, expect, it, vi } from 'vitest';
import { chooseMove } from '../ai/bots';
import { UK } from '../content/uk';
import { sightOf } from '../engine/sight';
import { rng } from '../shared/rng';
import { STORAGE } from '../shared/constants';
import type { Session } from '../shared/session';
import type { Seat } from '../shared/types';
import { createLocalSession } from './localSession';

function memStorage(initial: Record<string, string> = {}) {
  const m = new Map(Object.entries(initial));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
}
/** A timer queue the test drives by hand. */
function manualTimers() {
  const q = new Map<number, () => void>();
  let n = 0;
  return {
    set: (fn: () => void) => { q.set(++n, fn); return n; },
    clear: (h: unknown) => void q.delete(h as number),
    pending: () => q.size,
    fire: () => { const [id, fn] = [...q.entries()][0]!; q.delete(id); fn(); },
  };
}
/** The human (seat 0 in bot mode, whoever is on turn in hotseat) makes a toad move. */
function humanMove(s: Session): void {
  const v = s.get().view!;
  s.send(chooseMove('toad', sightOf(v, v.seat), rng(v.row.length + v.pick)));
}

describe('bot mode', () => {
  it('plays a whole game to done and the bot answers by itself', () => {
    const timers = manualTimers();
    const s = createLocalSession({ mode: 'bot', bot: 'crone', seed: 12, botDelayMs: 0, storage: null, timers, now: () => 1000 });
    expect(s.get().status).toBe('idle');
    s.create('Оля');
    let snap = s.get();
    expect(snap.status).toBe('game');
    expect(snap.link).toBe('local');
    expect(snap.names).toEqual(['Оля', UK.bots.crone]);
    expect(snap.connected).toEqual([true, true]);
    expect(snap.view?.phase).toBe('setup');
    expect(snap.view?.ready).toEqual([false, true]);           // the bot is always ready
    s.send({ t: 'ready', on: true });
    expect(s.get().view?.phase).toBe('play');
    let guard = 0;
    while (s.get().view?.phase === 'play' && guard++ < 200) {
      const v = s.get().view!;
      expect(s.get().seat).toBe(0);
      if (v.turn === 0) humanMove(s);
      else { expect(timers.pending()).toBe(1); timers.fire(); }
    }
    snap = s.get();
    expect(snap.view?.phase).toBe('done');
    expect(snap.view?.result?.steps.length).toBeGreaterThan(0);
    expect(snap.view!.lands[0].length + snap.view!.drowned[0].length).toBe(16);
    expect(snap.view!.lands[1].length + snap.view!.drowned[1].length).toBe(16);
    expect(timers.pending()).toBe(0);
  });

  it('works with real fake timers and the default bot delay', () => {
    vi.useFakeTimers();
    try {
      const s = createLocalSession({ mode: 'bot', bot: 'toad', seed: 3, storage: null });
      s.create('Оля');
      s.send({ t: 'ready', on: true });
      let guard = 0;
      while (s.get().view?.phase === 'play' && guard++ < 200) {
        if (s.get().view!.turn === 0) humanMove(s); else vi.advanceTimersByTime(1000);
      }
      expect(s.get().view?.phase).toBe('done');
      s.dispose();
    } finally { vi.useRealTimers(); }
  });

  it('toggling options re-readies the bot; a rejected intent sets lastError and keeps the state', () => {
    const s = createLocalSession({ mode: 'bot', seed: 1, botDelayMs: 0, storage: null, timers: manualTimers() });
    s.create('А');
    s.send({ t: 'options', bonuses: false });
    expect(s.get().view?.options.bonuses).toBe(false);
    expect(s.get().view?.ready).toEqual([false, true]);
    s.send({ t: 'again', on: true });
    expect(s.get().lastError).toBe('bad_phase');
    s.send({ t: 'ready', on: true });
    expect(s.get().lastError).toBeNull();
  });

  it('again starts game 2 with the other first seat; the bot votes by itself', () => {
    const timers = manualTimers();
    const s = createLocalSession({ mode: 'bot', bot: 'toad', seed: 21, botDelayMs: 0, storage: null, timers });
    s.create('Оля');
    s.send({ t: 'ready', on: true });
    const first1 = s.get().view!.first;
    while (s.get().view?.phase === 'play') { if (s.get().view!.turn === 0) humanMove(s); else timers.fire(); }
    expect(s.get().view?.again).toEqual([false, true]);
    s.send({ t: 'again', on: true });
    const v = s.get().view!;
    expect(v.phase).toBe('setup');
    expect(v.game).toBe(2);
    expect(v.first).toBe(1 - first1);
    expect(v.ready).toEqual([false, true]);
    expect(v.lands).toEqual([[], []]);
    s.send({ t: 'ready', on: true });
    expect(s.get().view?.phase).toBe('play');
  });
});

describe('hotseat mode', () => {
  it('plays to done; the seat follows the turn; ready and again speak for both', () => {
    const s = createLocalSession({ mode: 'hotseat', seed: 8, storage: null, timers: manualTimers() });
    s.create('ignored');
    expect(s.get().names).toEqual([UK.hotseatNames[0], UK.hotseatNames[1]]);
    expect(s.get().seat).toBe(0);
    s.send({ t: 'ready', on: true });
    expect(s.get().view?.phase).toBe('play');
    let guard = 0;
    const seen = new Set<Seat>();
    while (s.get().view?.phase === 'play' && guard++ < 100) {
      const snap = s.get();
      expect(snap.seat).toBe(snap.view!.turn);
      expect(snap.view!.seat).toBe(snap.seat);
      seen.add(snap.seat);
      humanMove(s);
      expect(s.get().lastError).toBeNull();
    }
    expect(seen.size).toBe(2);
    expect(s.get().view?.phase).toBe('done');
    expect(s.get().seat).toBe(0);
    const first1 = s.get().view!.first;
    s.send({ t: 'again', on: true });
    expect(s.get().view?.phase).toBe('setup');
    expect(s.get().view?.game).toBe(2);
    expect(s.get().view?.first).toBe(1 - first1);
    s.send({ t: 'ready', on: true });
    expect(s.get().view?.phase).toBe('play');
  });

  it('setSeat overrides the seat until the next change; a move off turn is rejected', () => {
    const s = createLocalSession({ mode: 'hotseat', seed: 8, storage: null, timers: manualTimers() });
    s.create('x');
    s.send({ t: 'ready', on: true });
    const turn = s.get().view!.turn!;
    s.setSeat!((1 - turn) as Seat);
    expect(s.get().seat).toBe(1 - turn);
    humanMove(s);                                    // acts for the wrong seat
    expect(s.get().lastError).toBe('not_your_turn');
    s.setSeat!(turn);
    humanMove(s);
    expect(s.get().lastError).toBeNull();
  });
});

describe('save and resume', () => {
  it('saves after every change, resumes a matching mode, drops on leave', () => {
    const st = memStorage();
    const mk = () => createLocalSession({ mode: 'bot', bot: 'toad', seed: 5, botDelayMs: 0, storage: st, timers: manualTimers() });
    const a = mk();
    a.create('Оля');
    a.send({ t: 'ready', on: true });
    humanMove(a);
    const saved = JSON.parse(st.m.get(STORAGE.local)!);
    expect(saved).toMatchObject({ v: 1, mode: 'bot', bot: 'toad' });
    expect(saved.state.seq).toBe(3);                // the bot's ready, the human's ready, one pick
    const before = a.get().view;
    a.dispose();
    const b = mk();
    b.create('Оля');
    expect(b.get().view?.last).toEqual(before?.last);
    expect(b.get().view?.lands).toEqual(before?.lands);
    expect(b.get().view?.phase).toBe('play');
    b.leave();
    expect(st.m.has(STORAGE.local)).toBe(false);
    expect(b.get().status).toBe('idle');
    expect(b.get().view).toBeNull();
  });

  it('does not resume another mode or another bot, and drops a stale tile set or version', () => {
    const st = memStorage();
    const a = createLocalSession({ mode: 'bot', bot: 'toad', seed: 5, storage: st, timers: manualTimers() });
    a.create('Оля');
    a.send({ t: 'ready', on: true });
    a.dispose();
    const h = createLocalSession({ mode: 'hotseat', seed: 9, storage: st, timers: manualTimers() });
    h.create('x');
    expect(h.get().view?.phase).toBe('setup');
    const c = createLocalSession({ mode: 'bot', bot: 'crone', seed: 9, storage: st, timers: manualTimers() });
    c.create('Оля');
    expect(c.get().view?.phase).toBe('setup');
    for (const patch of [(x: any) => { x.state.setId = 'old'; }, (x: any) => { x.v = 2; }, (x: any) => { x.state.v = 2; }]) {
      const s2 = memStorage();
      const g = createLocalSession({ mode: 'bot', bot: 'toad', seed: 5, storage: s2, timers: manualTimers() });
      g.create('Оля'); g.send({ t: 'ready', on: true }); g.dispose();
      const obj = JSON.parse(s2.m.get(STORAGE.local)!);
      patch(obj);
      s2.m.set(STORAGE.local, JSON.stringify(obj));
      const r = createLocalSession({ mode: 'bot', bot: 'toad', seed: 5, storage: s2, timers: manualTimers() });
      r.create('Оля');
      expect(r.get().view?.phase).toBe('setup');
    }
    const bad = memStorage({ [STORAGE.local]: '{nope' });
    const r = createLocalSession({ mode: 'bot', bot: 'toad', seed: 5, storage: bad, timers: manualTimers() });
    r.create('Оля');
    expect(r.get().view?.phase).toBe('setup');
  });

  it('notifies subscribers and stops after unsubscribe and dispose', () => {
    const s = createLocalSession({ mode: 'hotseat', seed: 2, storage: null, timers: manualTimers() });
    const seen: string[] = [];
    const off = s.subscribe((x) => seen.push(x.status));
    s.create('x');
    expect(seen).toEqual(['game']);
    off();
    s.send({ t: 'ready', on: true });
    expect(seen).toEqual(['game']);
    s.dispose();
    s.send({ t: 'ready', on: false });
    expect(s.get().view?.phase).toBe('play');
  });
});
