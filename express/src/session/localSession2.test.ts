import { describe, expect, it } from 'vitest';
import { botRound2 } from '../ai2';
import { newGame2 } from '../engine2';
import type { Session2, StorageLike, TimerLike } from '../shared/session';
import { MemoryStorage } from '../state/persistence';
import { BOT_DELAY_MAX_MS2, BOT_DELAY_MIN_MS2, BOT_NAME2, createLocalSession2 } from './localSession2';

class FakeTimers implements TimerLike {
  private next = 1;
  readonly queue: { id: number; fn: () => void; ms: number }[] = [];
  readonly delays: number[] = [];
  set(fn: () => void, ms: number): unknown {
    const id = this.next++;
    this.queue.push({ id, fn, ms });
    return id;
  }
  clear(h: unknown): void {
    const i = this.queue.findIndex((t) => t.id === h);
    if (i >= 0) this.queue.splice(i, 1);
  }
  step(): boolean {
    const t = this.queue.shift();
    if (!t) return false;
    this.delays.push(t.ms);
    t.fn();
    return true;
  }
  drain(max = 5000): void { for (let i = 0; i < max && this.step(); i++); }
}

const mk = (o: Partial<Parameters<typeof createLocalSession2>[0]> = {}, timers = new FakeTimers(), storage: StorageLike = new MemoryStorage()) => {
  const s = createLocalSession2({ seed: 7, name: 'Оля', botLevel: 'greedy', storage, timers, ...o });
  return { s, timers, storage };
};

/** The human plays seat 0 with the greedy bot's brain (the snapshot is redacted, so plan on the full state of the opponent-blind view). */
function humanTurn(s: Session2): void {
  const g = s.get().game!;
  for (const i of botRound2(g, 0, 'greedy')) s.send(i);
}
function playToEnd(s: Session2, timers: FakeTimers): void {
  for (let guard = 0; guard < 200 && s.get().status === 'playing'; guard++) {
    humanTurn(s);
    timers.drain();
  }
}

describe('local session 2', () => {
  it('a full solo game with a fast bot reaches over through sealed', () => {
    const { s, timers } = mk({ fast: true });
    expect(s.get()).toMatchObject({ status: 'playing', mode: 'solo', link: 'local', seat: 0, code: null, names: ['Оля', BOT_NAME2], connected: [true, true], rules: 'night' });
    const phases = new Set<string>();
    s.subscribe((x) => phases.add(x.game!.phase));
    playToEnd(s, timers);
    const snap = s.get();
    expect(snap.status).toBe('over');
    expect(snap.game!.phase).toBe('over');
    expect(snap.game!.final).not.toBeNull();
    expect(phases.has('sealed')).toBe(true);
    expect(timers.delays.every((d) => d === 0)).toBe(true);
  });

  it('bot intents arrive one by one, 500-900 ms apart, and the snapshot never shows the bot\'s current-round pieces', () => {
    const { s, timers } = mk({ seed: 2 });
    const seen: ReturnType<Session2['get']>[] = [];
    s.subscribe((x) => seen.push(x));
    timers.drain();
    expect(seen.length).toBeGreaterThanOrEqual(4);
    let prev = -1;
    for (const x of seen) {
      const bot = x.game!.players[1];
      expect(bot.pending).toEqual([]);
      expect(bot.pieces.filter((p) => p.round === x.game!.round)).toEqual([]);
      const n = bot.pendingCount + (bot.done ? 100 : 0);
      expect(n).toBeGreaterThan(prev);
      prev = n;
    }
    expect(seen[seen.length - 1].game!.players[1].done).toBe(true);
    expect(timers.delays.length).toBe(seen.length);
    for (const d of timers.delays) { expect(d).toBeGreaterThanOrEqual(BOT_DELAY_MIN_MS2); expect(d).toBeLessThanOrEqual(BOT_DELAY_MAX_MS2); }
    expect(timers.queue).toHaveLength(0);
  });

  it('save and resume mid-round restores the same state', () => {
    const storage = new MemoryStorage();
    const a = mk({ fast: true, seed: 3 }, new FakeTimers(), storage);
    for (let round = 0; round < 2; round++) { humanTurn(a.s); a.timers.drain(); }
    humanTurn(a.s);
    a.timers.step();
    a.timers.step();
    const before = a.s.get();
    expect(before.game!.players[1].done).toBe(false);
    expect(before.game!.players[1].pendingCount).toBeGreaterThan(0);
    a.s.dispose();
    expect(storage.getItem('chuh.solo2')).not.toBeNull();
    const b = mk({ fast: true, seed: 999, resume: true }, new FakeTimers(), storage);
    expect(b.s.get().game).toEqual(before.game);
    expect(b.s.get().names[0]).toBe('Оля');
    playToEnd(b.s, b.timers);
    expect(b.s.get().status).toBe('over');
  });

  it('resume with nothing or garbage saved starts a new game; the slot picks the key', () => {
    const storage = new MemoryStorage();
    storage.setItem('chuh.solo2', '{not json');
    const { s } = mk({ resume: true, seed: 5 }, new FakeTimers(), storage);
    expect(s.get().game!.round).toBe(1);
    expect(s.get().game!.seed).toBe(5);
    const st2 = new MemoryStorage();
    mk({ seed: 6, slot: 'ab1' }, new FakeTimers(), st2);
    expect(st2.getItem('chuh.solo2.ab1')).not.toBeNull();
    expect(st2.getItem('chuh.solo2')).toBeNull();
  });

  it('a save of the old night rules (no revision, a 10-exit game) is dropped and a new game starts', () => {
    const storage = new MemoryStorage();
    const a = mk({ fast: true, seed: 3 }, new FakeTimers(), storage);
    a.s.dispose();
    const env = JSON.parse(storage.getItem('chuh.solo2') as string) as { data: Record<string, unknown> };
    // the same game text, saved by a build without the revision marker
    const { rev: _rev, ...old } = env.data;
    storage.setItem('chuh.solo2', JSON.stringify({ ...env, data: old }));
    expect(mk({ fast: true, seed: 77, resume: true }, new FakeTimers(), storage).s.get().game!.seed).toBe(77);
    // another revision
    storage.setItem('chuh.solo2', JSON.stringify({ ...env, data: { ...old, rev: 1 } }));
    expect(mk({ fast: true, seed: 78, resume: true }, new FakeTimers(), storage).s.get().game!.seed).toBe(78);
    // the current revision resumes
    storage.setItem('chuh.solo2', JSON.stringify(env));
    expect(mk({ fast: true, seed: 79, resume: true }, new FakeTimers(), storage).s.get().game!.seed).toBe(3);
  });

  it('illegal intents set lastError and change nothing', () => {
    const { s } = mk({ seed: 2 });
    const before = s.get().game;
    s.send({ t: 'done' });
    expect(s.get().lastError).toBe('must_place');
    expect(s.get().game).toEqual(before);
  });

  it('rematch starts a new game with another seed; leave clears the save; dispose silences it; setFast removes the delay', () => {
    const { s, timers, storage } = mk({ fast: true, seed: 4 });
    s.rematch();
    expect(s.get().game!.seed).toBe(4);
    playToEnd(s, timers);
    const first = s.get().game!;
    s.rematch();
    expect(s.get().status).toBe('playing');
    expect(s.get().game!.seed).not.toBe(first.seed);
    expect(s.get().game!.round).toBe(1);
    s.leave();
    expect(s.get().status).toBe('idle');
    expect(storage.getItem('chuh.solo2')).toBeNull();
    let calls = 0;
    s.subscribe(() => calls++);
    s.dispose();
    s.send({ t: 'done' });
    expect(calls).toBe(0);
    const m = mk({ seed: 8 });
    (m.s as unknown as { setFast(on: boolean): void }).setFast(true);
    m.timers.step();
    expect(m.timers.delays[0]).toBe(0);
    expect(newGame2({ seed: 8 }).seed).toBe(8);
  });
});

describe('local session 2 with expansions', () => {
  it('starts the game with the chosen expansions, keeps them on a rematch and in the saved game', () => {
    const exp = { rivers: true, lakes: true };
    const { s, timers, storage } = mk({ fast: true, expansions: exp });
    expect(s.get().game?.expansions).toEqual(exp);
    expect(s.get().game?.dice.rivers).toBeDefined();
    playToEnd(s, timers);
    expect(s.get().status).toBe('over');
    expect(s.get().game?.round).toBe(6);
    s.rematch();
    expect(s.get().game?.expansions).toEqual(exp);
    expect(JSON.parse(JSON.parse(storage.getItem('chuh.solo2') as string).data.game).expansions).toEqual(exp);
    // a resumed game keeps its own expansions, whatever the new options say
    const again = createLocalSession2({ seed: 99, name: 'Оля', botLevel: 'greedy', storage, timers: new FakeTimers(), resume: true, expansions: { rivers: false, lakes: false } });
    expect(again.get().game?.expansions).toEqual(exp);
  });
  it('defaults to both off', () => {
    const { s } = mk();
    expect(s.get().game?.expansions).toEqual({ rivers: false, lakes: false });
    expect(s.get().game?.dice.rivers).toBeUndefined();
  });
});
