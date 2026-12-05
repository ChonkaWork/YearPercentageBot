import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bots';
import { UK } from '../content/uk';
import { CONTENT } from '../engine/engine';
import { STORAGE } from '../shared/constants';
import type { Snapshot } from '../shared/session';
import type { Intent, Seat } from '../shared/types';
import { createLocalSession } from './localSession';

const mem = (): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); } };
};

/** The human seat plays with the greedy bot's brain until `stop`. */
function humanPlays(s: ReturnType<typeof createLocalSession>, stop: (v: NonNullable<Snapshot['view']>) => boolean, max = 600): void {
  for (let i = 0; i < max; i++) {
    const v = s.get().view;
    if (!v || stop(v)) return;
    if (v.phase === 'done') return;
    if (!v.yourTurn) return;
    s.send(chooseIntent(CONTENT, v, v.you, 'greedy'));
  }
}

describe('local session, bot', () => {
  it('plays to done with botDelay 0 and names the bot', () => {
    const s = createLocalSession({ mode: 'bot', level: 'smart', seed: 3, botDelay: 0, storage: null });
    s.create('Оля');
    expect(s.get().names).toEqual(['Оля', UK.botNameSmart]);
    humanPlays(s, () => false);
    const v = s.get().view!;
    expect(v.phase).toBe('done');
    expect(v.you).toBe(0);
    expect(v.result).not.toBeNull();
    expect(v.stats[1].turns).toBeGreaterThan(5);
  });

  it('the bot handles its own re-throw step and extra turns', () => {
    const seen = { decide: 0, extra: 0 };
    for (let seed = 1; seed <= 12 && (!seen.decide || !seen.extra); seed++) {
      const s = createLocalSession({ mode: 'bot', level: 'smart', seed, botDelay: 0, storage: null });
      s.create('x');
      humanPlays(s, () => false);
      const v = s.get().view!;
      expect(v.phase).toBe('done');
      for (const a of v.log) {
        if (a.act === 'keep' && a.seat === 1) seen.decide++;
        if ((a.act === 'buy' || a.act === 'build' || a.act === 'pass') && a.extraTurn && a.seat === 1) seen.extra++;
      }
    }
    expect(seen.decide).toBeGreaterThan(0);
    expect(seen.extra).toBeGreaterThan(0);
  });

  it('the bot answers on a timer by step, one move at a time', () => {
    const calls: number[] = [];
    let fire: (() => void) | null = null;
    const s = createLocalSession({ mode: 'bot', seed: 4, storage: null, timers: { set: (fn, ms) => { calls.push(ms); fire = fn; return 1; }, clear: () => { fire = null; } } });
    s.create('x');
    // seed 4: find who starts
    if (s.get().view!.turn === 0) { s.send({ t: 'roll', dice: 1 }); s.send({ t: 'pass' }); }
    expect(calls[0]).toBe(800);               // the bot's roll
    const seqBefore = s.get().view!.seq;
    (fire as unknown as () => void)();
    expect(s.get().view!.seq).toBe(seqBefore + 1);
  });

  it('votes again as soon as the human does; the loser starts game 2', () => {
    const s = createLocalSession({ mode: 'bot', seed: 3, botDelay: 0, storage: null });
    s.create('x');
    humanPlays(s, () => false);
    const done = s.get().view!;
    s.send({ t: 'again', on: true });
    const v = s.get().view!;
    expect(v.game).toBe(2);
    expect(v.phase).toBe('play');
    const loser: Seat = done.winner === null ? (done.first === 0 ? 1 : 0) : done.winner === 0 ? 1 : 0;
    expect(v.first).toBe(loser);
  });
});

describe('local session, hot seat', () => {
  it('follows the turn and restarts with one tap', () => {
    const s = createLocalSession({ mode: 'hotseat', seed: 5, storage: null });
    s.create('x');
    expect(s.get().names).toEqual([UK.hotseatNames[0], UK.hotseatNames[1]]);
    const seats = new Set<Seat>();
    for (let i = 0; i < 800 && s.get().view!.phase === 'play'; i++) {
      const v = s.get().view!;
      expect(v.you).toBe(v.turn);
      expect(v.yourTurn).toBe(true);
      seats.add(v.you);
      s.send(chooseIntent(CONTENT, v, v.you, 'greedy'));
    }
    expect(seats.size).toBe(2);
    expect(s.get().view!.phase).toBe('done');
    expect(s.get().view!.you).toBe(0);
    s.send({ t: 'again', on: true });
    expect(s.get().view!.game).toBe(2);
  });

  it('setSeat looks from the other side without changing the game', () => {
    const s = createLocalSession({ mode: 'hotseat', seed: 5, storage: null });
    s.create('x');
    const turn = s.get().view!.turn;
    s.setSeat?.(turn === 0 ? 1 : 0);
    expect(s.get().view!.you).not.toBe(turn);
    expect(s.get().view!.turn).toBe(turn);
  });
});

describe('local session, saves', () => {
  it('saves after every accepted intent and resumes', () => {
    const st = mem();
    const a = createLocalSession({ mode: 'bot', seed: 6, botDelay: 0, storage: st });
    a.create('Оля');
    humanPlays(a, (v) => v.turnNo >= 8);
    const saved = JSON.parse(st.m.get(STORAGE.local)!);
    expect(saved.v).toBe(1);
    expect(saved.mode).toBe('bot');
    const before = a.get().view!;
    a.dispose();
    const b = createLocalSession({ mode: 'bot', seed: 99, botDelay: 0, storage: st, resume: true });
    b.create('other');
    expect(b.get().view!.seq).toBe(before.seq);
    expect(b.get().view!.coins).toEqual(before.coins);
    expect(b.get().names[0]).toBe('Оля');
  });

  it('drops a damaged save, a save of another set and an unknown card', () => {
    const bad: unknown[] = ['{nope', JSON.stringify({ v: 2 }), JSON.stringify({ v: 1, mode: 'bot', level: 'greedy', name: 'x', state: { v: 1 } })];
    const base = createLocalSession({ mode: 'bot', seed: 6, botDelay: 0, storage: null });
    base.create('x');
    const good = { v: 1, mode: 'bot', level: 'greedy', name: 'x', state: { ...(base.get().view as object), seed: 6 } };
    bad.push(JSON.stringify({ ...good, state: { ...good.state, setId: 'other' } }));
    const cards = [{ ghost: 1 }, {}] as unknown;
    bad.push(JSON.stringify({ ...good, state: { ...good.state, cards } }));
    for (const raw of bad) {
      const st = mem();
      st.m.set(STORAGE.local, raw as string);
      const s = createLocalSession({ mode: 'bot', seed: 6, botDelay: 0, storage: st, resume: true });
      s.create('fresh');
      const v = s.get().view!;
      expect(v.log.length).toBeLessThanOrEqual(CONTENT.rules.logMax);
      expect(s.get().names[0]).toBe('fresh');
      expect(v.seq === 0 || v.turn === 0).toBe(true);
    }
  });

  it('leave keeps the save', () => {
    const st = mem();
    const s = createLocalSession({ mode: 'hotseat', seed: 2, storage: st });
    s.create('x');
    s.send({ t: 'roll', dice: 1 } as Intent);
    s.leave();
    expect(s.get().status).toBe('idle');
    expect(st.m.has(STORAGE.local)).toBe(true);
  });
});
