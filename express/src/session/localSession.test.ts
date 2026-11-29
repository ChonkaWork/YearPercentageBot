import { describe, expect, it } from 'vitest';
import { botRound } from '../ai';
import { pairForGame } from '../content/maps';
import { legalWillowCells, newGame } from '../engine';
import type { Session, SessionSnapshot, StorageLike, TimerLike } from '../shared/session';
import { MemoryStorage } from '../state/persistence';
import { GRID, ROUNDS } from '../shared/constants';
import { LEGACY_7X7_GAME } from '../engine/legacy7.fixture';
import { BOT_DELAY_MAX_MS, BOT_DELAY_MIN_MS, BOT_NAME, createLocalSession, hasResumableSolo } from './localSession';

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
  /** Runs the oldest timer; false when none is pending. */
  step(): boolean {
    const t = this.queue.shift();
    if (!t) return false;
    this.delays.push(t.ms);
    t.fn();
    return true;
  }
  drain(max = 5000): void {
    for (let i = 0; i < max && this.step(); i++);
  }
}

const mk = (o: Partial<Parameters<typeof createLocalSession>[0]> = {}, timers = new FakeTimers(), storage: StorageLike = new MemoryStorage()) => {
  const s = createLocalSession({ seed: 7, name: 'Оля', botLevel: 'greedy', storage, timers, ...o });
  return { s, timers, storage };
};

/** Human plays seat 0 with the greedy bot's brain. */
function humanTurn(s: Session): void {
  const g = s.get().game!;
  for (const i of botRound(g, 0, 'greedy')) s.send(i);
}

function playToEnd(s: Session, timers: FakeTimers): void {
  for (let guard = 0; guard < 200 && s.get().status === 'playing'; guard++) {
    humanTurn(s);
    timers.drain();
  }
}

describe('local session', () => {
  it('a full solo game with fast bot reaches over', () => {
    const { s, timers } = mk({ fast: true });
    expect(s.get()).toMatchObject({ status: 'playing', mode: 'solo', link: 'local', seat: 0, code: null, names: ['Оля', BOT_NAME], connected: [true, true] });
    playToEnd(s, timers);
    const snap = s.get();
    expect(snap.status).toBe('over');
    expect(snap.game!.phase).toBe('over');
    expect(snap.game!.final).not.toBeNull();
    expect(timers.delays.every((d) => d === 0)).toBe(true);
  });

  it('bot intents arrive one by one through subscribe, with 500-900 ms between them', () => {
    const { s, timers } = mk({ seed: 2 });
    const seen: SessionSnapshot[] = [];
    s.subscribe((x) => seen.push(x));
    timers.drain(); // the bot plays its first round in the background while the human thinks
    expect(seen.length).toBeGreaterThanOrEqual(4);
    let prev = -1;
    for (const x of seen) {
      const n = x.game!.players[1].pending.length + (x.game!.players[1].done ? 100 : 0) + (x.game!.players[1].willowPick !== null ? 1 : 0);
      expect(n).toBeGreaterThan(prev);
      prev = n;
    }
    expect(seen[seen.length - 1].game!.players[1].done).toBe(true);
    expect(timers.delays.length).toBe(seen.length);
    for (const d of timers.delays) { expect(d).toBeGreaterThanOrEqual(BOT_DELAY_MIN_MS); expect(d).toBeLessThanOrEqual(BOT_DELAY_MAX_MS); }
    expect(timers.queue).toHaveLength(0);
  });

  it('save and resume mid-round restores the same state', () => {
    const storage = new MemoryStorage();
    const a = mk({ fast: true, seed: 3 }, new FakeTimers(), storage);
    for (let round = 0; round < 2; round++) { humanTurn(a.s); a.timers.drain(); }
    humanTurn(a.s); // human is done, bot is not: mid-round
    a.timers.step();
    a.timers.step();
    const before = a.s.get();
    expect(before.game!.players[1].done).toBe(false);
    expect(before.game!.players[1].pending.length).toBeGreaterThan(0);
    a.s.dispose();
    const b = mk({ fast: true, seed: 999, resume: true }, new FakeTimers(), storage);
    expect(b.s.get().game).toEqual(before.game);
    expect(b.s.get().names[0]).toBe('Оля');
    playToEnd(b.s, b.timers);
    expect(b.s.get().status).toBe('over');
  });

  it('resume with nothing or garbage saved starts a new game', () => {
    const storage = new MemoryStorage();
    storage.setItem('chuh.solo', '{not json');
    const { s } = mk({ resume: true, seed: 5 }, new FakeTimers(), storage);
    expect(s.get().game!.round).toBe(1);
    expect(s.get().game!.seed).toBe(5);
  });

  it('a solo save of the 7x7 build is dropped: no resume offered, resume starts a fresh 8x8 game', () => {
    expect(GRID).toBe(8);
    expect(ROUNDS).toBe(8);
    const storage = new MemoryStorage();
    const old = { game: LEGACY_7X7_GAME, gameIndex: 1, seed: 3, level: 'strong', name: 'Оля', mapMode: 'same' };   // no `grid`, as the old build wrote it
    storage.setItem('chuh.solo', JSON.stringify({ saveVersion: 1, savedAt: 1, data: old }));
    expect(hasResumableSolo(storage)).toBe(false);
    // even with a forged size marker the 7x7 game text itself does not decode
    storage.setItem('chuh.solo', JSON.stringify({ saveVersion: 1, savedAt: 1, data: { ...old, grid: GRID } }));
    expect(hasResumableSolo(storage)).toBe(false);
    const { s } = mk({ resume: true, seed: 5 }, new FakeTimers(), storage);
    const g = s.get().game!;
    expect(g.round).toBe(1);
    expect(g.seed).toBe(5);
    expect(g.maps[0].rows).toHaveLength(GRID);
    expect(g.maps[0].rows.every((r) => r.length === GRID)).toBe(true);
    s.dispose();
  });

  it('a solo save of this build is resumable', () => {
    const storage = new MemoryStorage();
    expect(hasResumableSolo(storage)).toBe(false);
    const { s } = mk({ seed: 3 }, new FakeTimers(), storage);
    s.dispose();
    expect(hasResumableSolo(storage)).toBe(true);
  });

  it('the bot plays the willow phase', () => {
    let seed = 1;
    for (; seed < 200; seed++) {
      const { pair } = pairForGame(seed, 0);
      if (newGame({ seed, pair, swap: false }).phase === 'willow') break;
    }
    const { s, timers } = mk({ seed });
    expect(s.get().game!.phase).toBe('willow');
    timers.step();
    expect(s.get().game!.players[1].willowPick).toBe(-1); // picked, hidden from the human
    expect(s.get().game!.phase).toBe('willow');
    s.send({ t: 'willow', cell: legalWillowCells(s.get().game!, 1)[0] });
    expect(s.get().game!.phase).toBe('place');
    expect(s.get().game!.players[0].board.willows.length).toBe(1);
    expect(s.get().game!.players[1].board.willows.length).toBe(1);
  });

  it('illegal intents set lastError and change nothing', () => {
    const { s } = mk({ seed: 2 });
    expect(s.get().game!.phase).toBe('place');
    const before = s.get().game;
    s.send({ t: 'done' });
    expect(s.get().lastError).toBe('must_place');
    expect(s.get().game).toEqual(before);
  });

  it('rematch replays the same pair; same-map mode (default) gives both seats the other map', () => {
    const { s, timers } = mk({ fast: true, seed: 4 });
    expect(s.get().mapMode).toBe('same');
    playToEnd(s, timers);
    const first = s.get().game!;
    expect(first.maps[0].id).toBe(first.maps[1].id);
    s.rematch();
    const second = s.get().game!;
    expect(second.pairId).toBe(first.pairId);
    expect(second.maps[0].id).toBe(second.maps[1].id);
    expect(second.maps[0].id).not.toBe(first.maps[0].id);
    s.dispose();
  });

  it('rematch in different-maps mode swaps the maps, leave clears the save, dispose silences it', () => {
    const { s, timers, storage } = mk({ fast: true, seed: 4, mapMode: 'different' });
    expect(s.get().mapMode).toBe('different');
    s.rematch(); // not over yet: ignored
    expect(s.get().game!.seed).toBe(4);
    playToEnd(s, timers);
    const first = s.get().game!;
    s.rematch();
    const second = s.get().game!;
    expect(s.get().status).toBe('playing');
    expect(second.pairId).toBe(first.pairId);
    expect(second.maps[0].id).toBe(first.maps[1].id);
    expect(second.seed).not.toBe(first.seed);
    s.leave();
    expect(s.get().status).toBe('idle');
    expect(storage.getItem('chuh.solo')).toBeNull();
    let calls = 0;
    s.subscribe(() => calls++);
    s.dispose();
    s.send({ t: 'done' });
    expect(calls).toBe(0);
  });

  it('pairId picks the pair and setFast removes the delay', () => {
    const { s, timers } = mk({ pairId: 'p02' });
    expect(s.get().game!.pairId).toBe('p02');
    (s as unknown as { setFast(on: boolean): void }).setFast(true);
    timers.step();
    expect(timers.delays[0]).toBe(0);
  });
});
