import { describe, expect, it } from 'vitest';
import { botStep, type BotLevel } from '../ai/bots';
import { STORAGE } from '../shared/constants';
import type { Session } from '../shared/session';
import type { GameState } from '../shared/types';
import { createLocalSession, readSavedLocal, type LocalOptions } from './localSession';

const memory = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const fakeTimers = () => {
  const list: { fn: () => void; ms: number; live: boolean }[] = [];
  return {
    list,
    setTimeout: (fn: () => void, ms: number) => { const t = { fn, ms, live: true }; list.push(t); return t; },
    clearTimeout: (h: unknown) => { (h as { live: boolean }).live = false; },
    fire: () => { const t = list.filter((x) => x.live).pop(); if (t) { t.live = false; t.fn(); } },
    pending: () => list.filter((x) => x.live),
  };
};
const saved = (st: ReturnType<typeof memory>): { level: BotLevel; state: GameState } => JSON.parse(st.m.get(STORAGE.local)!);

/** The human plays with the manager's brain through the session's own snapshots. */
function playToEnd(s: Session, level: BotLevel = 'manager'): number {
  let steps = 0;
  for (; steps < 5000; steps++) {
    const v = s.get().view!;
    if (v.phase === 'done') break;
    s.send(botStep(v, level));
    expect(s.get().lastError, JSON.stringify(botStep(v, level))).toBeNull();
  }
  return steps;
}

describe('solo game', () => {
  for (const level of ['intern', 'assistant', 'manager'] as BotLevel[]) {
    it(`runs to done against «${level}» with readyMs 0`, () => {
      const storage = memory();
      const s = createLocalSession({ level, seed: 11, storage, readyMs: 0 });
      expect(s.get().status).toBe('idle');
      s.create('Гість');
      expect(s.get()).toMatchObject({ status: 'game', link: 'local', seat: 0, code: null, connected: [true, true] });
      expect(s.get().names[0]).toBe('Гість');
      expect(s.get().view!.phase).toBe('setup');
      expect(s.get().view!.start).toEqual([false, true]);              // the bot is ready at once
      const steps = playToEnd(s, level === 'intern' ? 'intern' : 'manager');
      expect(steps).toBeLessThan(5000);
      const v = s.get().view!;
      expect(v.phase).toBe('done');
      expect(v.winner).not.toBeNull();
      expect(v.history.length).toBeGreaterThanOrEqual(4);
      expect(v.again).toEqual([false, true]);                          // the bot asks for another one
      expect(storage.m.has(STORAGE.local)).toBe(true);
      s.leave();
      expect(storage.m.has(STORAGE.local)).toBe(false);               // a finished game is not resumed
      expect(s.get().status).toBe('idle');
    });
  }

  it('«Ще партію» starts a fresh game with the same branches', () => {
    const s = createLocalSession({ seed: 3, storage: memory(), readyMs: 0 });
    s.create('Гість');
    playToEnd(s);
    const b = s.get().view!.me.branch;
    s.send({ t: 'again', on: true });
    const v = s.get().view!;
    expect(v.phase).toBe('recruit');
    expect(v.round).toBe(1);
    expect(v.me.branch).toBe(b);
    expect(v.history).toEqual([]);
  });

  it('is deterministic for a seed when the human plays the same way', () => {
    const run = () => { const s = createLocalSession({ seed: 5, storage: null, readyMs: 0 }); s.create('x'); playToEnd(s); return s.get().view!.history; };
    expect(run()).toEqual(run());
  });
});

describe('the bot takes its time', () => {
  const setup = (extra: Partial<LocalOptions> = {}) => {
    const t = fakeTimers();
    const storage = memory();
    const s = createLocalSession({ seed: 9, storage, setTimeout: t.setTimeout, clearTimeout: t.clearTimeout, ...extra });
    s.create('Гість');
    s.send({ t: 'start', on: true });
    return { s, t, storage };
  };
  it('says ready 6000 ms after the round started', () => {
    const { s, t } = setup();
    expect(s.get().view!.round).toBe(1);
    expect(s.get().view!.opp.ready).toBe(false);
    expect(t.pending()).toHaveLength(1);
    expect(t.pending()[0].ms).toBe(6000);
    t.fire();
    expect(s.get().view!.opp.ready).toBe(true);
    expect(s.get().view!.round).toBe(1);
    s.send({ t: 'ready', on: true });                                  // the human is last: the round resolves
    expect(s.get().view!.round).toBe(2);
    expect(s.get().view!.battle).not.toBeNull();
  });
  it('is ready at once when the human already is, so the human never waits', () => {
    const { s, t } = setup();
    s.send({ t: 'ready', on: true });
    expect(s.get().view!.round).toBe(2);
    expect(s.get().view!.history).toHaveLength(1);
    expect(s.get().view!.opp.ready).toBe(false);                       // a new round: the bot waits again
    expect(t.pending()).toHaveLength(1);
    expect(t.pending()[0].ms).toBe(6000);
  });
  it('has already hired by then (its board shows only after the first battle)', () => {
    const { s, storage } = setup();
    expect(saved(storage).state.players[1].board.length).toBeGreaterThan(0);
    expect(s.get().view!.opp.board).toEqual([]);
  });
  it('a stale timer does nothing', () => {
    const { s, t } = setup();
    const old = t.pending()[0];
    s.send({ t: 'ready', on: true });                                  // resolves round 1, a new timer appears
    old.fn();
    expect(s.get().view!.opp.ready).toBe(false);
    expect(s.get().view!.round).toBe(2);
  });
  it('leave and dispose cancel the timer', () => {
    const { s, t } = setup();
    s.leave();
    expect(t.pending()).toHaveLength(0);
    const b = setup();
    b.s.dispose();
    expect(b.t.pending()).toHaveLength(0);
  });
});

describe('save and resume', () => {
  it('writes after every change and resumes the same game with its own level', () => {
    const storage = memory();
    const s = createLocalSession({ level: 'manager', seed: 4, storage, readyMs: 0 });
    s.create('Гість');
    s.send({ t: 'start', on: true });
    s.send({ t: 'refresh' });
    s.send({ t: 'freeze', on: true });
    expect(saved(storage).level).toBe('manager');
    expect(saved(storage).state.players[0].frozen).toBe(true);
    const before = JSON.stringify(s.get().view);
    s.dispose();
    const again = createLocalSession({ level: 'intern', seed: 99, storage, readyMs: 0 });
    again.create('Гість');
    expect(JSON.stringify(again.get().view)).toBe(before);
    expect(again.get().names[1]).toBe('Регіональний менеджер');
    again.send({ t: 'ready', on: true });
    expect(again.get().view!.round).toBe(2);
  });
  it('leaving a game in progress keeps it', () => {
    const storage = memory();
    const s = createLocalSession({ seed: 4, storage, readyMs: 0 });
    s.create('Гість');
    s.send({ t: 'start', on: true });
    s.leave();
    expect(storage.m.has(STORAGE.local)).toBe(true);
    expect(readSavedLocal(storage)!.state.phase).toBe('recruit');
  });
  it('a resumed game with an unseen battle shows it', () => {
    const storage = memory();
    const s = createLocalSession({ seed: 4, storage, readyMs: 0 });
    s.create('Гість');
    s.send({ t: 'start', on: true });
    s.send({ t: 'ready', on: true });
    expect(s.get().view!.battle).not.toBeNull();
    const again = createLocalSession({ storage, readyMs: 0 });
    again.create('Гість');
    expect(again.get().view!.battle).not.toBeNull();
    again.send({ t: 'seen' });
    expect(again.get().view!.battle).toBeNull();
  });
  it('junk in the storage starts a new game instead', () => {
    for (const junk of ['not json', '{}', JSON.stringify({ v: 2 }), JSON.stringify({ v: 1, level: 'wizard', state: {} })]) {
      const storage = memory();
      storage.m.set(STORAGE.local, junk);
      expect(readSavedLocal(storage)).toBeNull();
      const s = createLocalSession({ seed: 1, storage, readyMs: 0 });
      s.create('Гість');
      expect(s.get().view!.phase).toBe('setup');
    }
  });
  it('works without any storage, and a storage that throws', () => {
    const s = createLocalSession({ seed: 1, storage: null, readyMs: 0 });
    s.create('x'); s.send({ t: 'start', on: true });
    expect(s.get().view!.phase).toBe('recruit');
    const bad = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => { throw new Error('no'); } };
    const b = createLocalSession({ seed: 1, storage: bad, readyMs: 0 });
    b.create('x'); b.send({ t: 'start', on: true });
    expect(b.get().view!.phase).toBe('recruit');
    b.leave();
  });
});

describe('what the human may know', () => {
  it('the view never contains the bot\'s hidden state', () => {
    const storage = memory();
    const s = createLocalSession({ level: 'manager', seed: 7, storage, readyMs: 0 });
    s.create('Гість');
    s.send({ t: 'start', on: true });
    const check = (): void => {
      const text = JSON.stringify(s.get());
      for (const k of ['"seed"', '"rs"', '"pool"', '"supply"', '"golds"']) expect(text).not.toContain(k);
      const v = s.get().view!;
      expect(Object.keys(v.opp).sort()).toEqual(['board', 'branch', 'floor', 'health', 'ready']);
      const bot = saved(storage).state.players[1];
      if (!v.battle) for (const u of bot.board) if (!v.opp.board.some((o) => o.uid === u.uid)) expect(text).not.toContain(`"uid":${u.uid},`);
    };
    check();
    for (let i = 0; i < 40 && s.get().view!.phase !== 'done'; i++) { s.send(botStep(s.get().view!, 'manager')); check(); }
  });
});

describe('the session surface', () => {
  it('errors show and clear; join has no rooms; the human may take the bot\'s branch', () => {
    const s = createLocalSession({ seed: 2, storage: null, readyMs: 0 });
    s.create('Гість');
    s.send({ t: 'buy', slot: 0 });
    expect(s.get().lastError).toBe('bad_phase');
    s.join('1111', 'x');
    expect(s.get().lastError).toBe('no_room');
    const bot = s.get().view!.opp.branch;
    s.send({ t: 'branch', id: bot });
    expect(s.get().lastError).toBeNull();
    expect(s.get().view!.me.branch).toBe(bot);
    expect(s.get().view!.opp.branch).not.toBe(bot);
    expect(s.get().view!.start).toEqual([false, true]);
    s.send({ t: 'start', on: true });
    for (let i = 0; i < 12; i++) s.send({ t: 'refresh' });
    expect(s.get().lastError).toBe('no_coins');
  });
  it('subscribers hear every change; get is stable between changes', () => {
    const s = createLocalSession({ seed: 2, storage: null, readyMs: 0 });
    const seen: string[] = [];
    const off = s.subscribe((x) => seen.push(x.status));
    s.create('Гість');
    const a = s.get();
    expect(s.get()).toBe(a);
    s.send({ t: 'start', on: true });
    expect(s.get()).not.toBe(a);
    off();
    s.leave();
    expect(seen).toEqual(['game', 'game']);
    s.send({ t: 'start', on: true });                                   // nothing happens outside a game
    expect(s.get().status).toBe('idle');
  });
});
