import { describe, expect, it } from 'vitest';
import type { Beat } from './battleScript';
import { createBattlePlayer } from './battlePlayer';
import type { Timers } from './battlePlayer';

const beat = (ms: number): Beat => ({ kind: 'attack', ms, events: [], after: [[], []] });

function fake(): Timers & { tick(ms: number): void } {
  let t = 0;
  let id = 0;
  const q = new Map<number, { at: number; fn: () => void }>();
  return {
    set(fn, ms) { const h = ++id; q.set(h, { at: t + ms, fn }); return h; },
    clear(h) { q.delete(h as number); },
    now: () => t,
    tick(ms) {
      const end = t + ms;
      for (;;) {
        const next = [...q.entries()].sort((a, b) => a[1].at - b[1].at)[0];
        if (!next || next[1].at > end) break;
        q.delete(next[0]);
        t = next[1].at;
        next[1].fn();
      }
      t = end;
    },
  };
}

describe('battle player', () => {
  const beats = [beat(900), beat(700), beat(450), beat(1200)];

  it('advances one beat per timer and finishes after the last', () => {
    const t = fake();
    const p = createBattlePlayer(beats, { timers: t });
    expect(p.get()).toMatchObject({ beat: 0, playing: true, finished: false });
    t.tick(899); expect(p.get().beat).toBe(0);
    t.tick(1); expect(p.get().beat).toBe(1);
    t.tick(700); expect(p.get().beat).toBe(2);
    t.tick(450); expect(p.get().beat).toBe(3);
    t.tick(1199); expect(p.get().finished).toBe(false);
    t.tick(1); expect(p.get()).toMatchObject({ beat: 3, playing: false, finished: true });
  });

  it('divides a beat by the speed', () => {
    const t = fake();
    const p = createBattlePlayer(beats, { timers: t, speed: 4 });
    t.tick(225); expect(p.get().beat).toBe(1);
    p.setSpeed(2);
    t.tick(174); expect(p.get().beat).toBe(1);   // the running beat keeps its timer (700 / 4)
    t.tick(1); expect(p.get().beat).toBe(2);
    t.tick(224); expect(p.get().beat).toBe(2);   // 450 / 2
    t.tick(1); expect(p.get().beat).toBe(3);
  });

  it('pauses and resumes with the time that was left', () => {
    const t = fake();
    const p = createBattlePlayer(beats, { timers: t });
    t.tick(400); p.pause();
    t.tick(5000); expect(p.get().beat).toBe(0);
    p.play();
    t.tick(499); expect(p.get().beat).toBe(0);
    t.tick(1); expect(p.get().beat).toBe(1);
  });

  it('skip jumps to the last beat and shows the result', () => {
    const t = fake();
    const p = createBattlePlayer(beats, { timers: t });
    const runs: number[] = [];
    p.subscribe((s) => runs.push(s.run));
    p.skip();
    expect(p.get()).toMatchObject({ beat: 3, finished: true, playing: false, jumped: true });
    t.tick(10000);
    expect(p.get().beat).toBe(3);
    expect(runs).toHaveLength(1);
  });

  it('replay starts again from the intro', () => {
    const t = fake();
    const p = createBattlePlayer(beats, { timers: t });
    p.skip();
    p.replay();
    expect(p.get()).toMatchObject({ beat: 0, playing: true, finished: false, jumped: false });
    t.tick(900); expect(p.get().beat).toBe(1);
  });

  it('can start paused at a beat or already finished (fixtures)', () => {
    const t = fake();
    const a = createBattlePlayer(beats, { timers: t, paused: true, beat: 2 });
    t.tick(5000);
    expect(a.get()).toMatchObject({ beat: 2, playing: false, finished: false });
    const b = createBattlePlayer(beats, { timers: t, finished: true });
    expect(b.get()).toMatchObject({ beat: 3, finished: true, playing: false });
  });
});
