import { describe, expect, it } from 'vitest';
import { randomRound2 } from '../engine2';
import type { TimerLike } from '../shared/session';
import { createDevSession2 } from './devSession';

function fakeTimers(): TimerLike & { runAll(): void } {
  let q: { id: number; fn: () => void }[] = [];
  let n = 0;
  return {
    set(fn) { const id = ++n; q.push({ id, fn }); return id; },
    clear(h) { q = q.filter((x) => x.id !== h); },
    runAll() { for (let i = 0; i < 5000 && q.length > 0; i++) { const t = q.shift(); t?.fn(); } },
  };
}

describe('devSession2', () => {
  it('plays a whole game against the random bot and reaches over', () => {
    const t = fakeTimers();
    const s = createDevSession2({ seed: 4, name: 'Я', fast: true, timers: t });
    const seen: string[] = [];
    s.subscribe((x) => { if (x.game) seen.push(x.game.phase); });
    t.runAll();
    for (let guard = 0; guard < 80 && s.get().game?.phase !== 'over'; guard++) {
      const g = s.get().game;
      if (!g) break;
      for (const i of randomRound2(g, 0)) s.send(i);
      t.runAll();
    }
    const snap = s.get();
    expect(snap.game?.phase).toBe('over');
    expect(snap.status).toBe('over');
    expect(snap.rules).toBe('night');
    expect(seen).toContain('sealed');
    expect(snap.game?.final).not.toBeNull();
  });

  it('the opponent current round is hidden in the snapshot', () => {
    const t = fakeTimers();
    const s = createDevSession2({ seed: 5, name: 'Я', fast: true, timers: t });
    t.runAll();
    const g = s.get().game;
    expect(g?.players[1].pieces.every((p) => p.round !== g.round)).toBe(true);
    expect(g?.players[1].pendingCount).toBeGreaterThan(0);
  });

  it('rematch starts a new layout', () => {
    const t = fakeTimers();
    const s = createDevSession2({ seed: 6, name: 'Я', fast: true, timers: t });
    t.runAll();
    const a = JSON.stringify(s.get().game?.layout);
    for (let guard = 0; guard < 80 && s.get().game?.phase !== 'over'; guard++) {
      const g = s.get().game;
      if (g) for (const i of randomRound2(g, 0)) s.send(i);
      t.runAll();
    }
    s.rematch();
    t.runAll();
    expect(s.get().game?.phase).toBe('place');
    expect(JSON.stringify(s.get().game?.layout)).not.toBe(a);
  });
});
