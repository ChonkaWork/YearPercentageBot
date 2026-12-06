import { describe, expect, it } from 'vitest';
import { nextStep } from '../game/solution.ts';
import type { Snapshot } from '../shared/session.ts';
import { STORAGE } from '../shared/constants.ts';
import { FakeStorage } from './fakeSocket.ts';
import { createLocalSession } from './localSession.ts';
import type { Session } from '../shared/session.ts';
import type { Seat } from '../shared/types.ts';

const mk = (storage: FakeStorage | null = new FakeStorage(), resume = false, now = () => 1_000_000): Session & { setSeat(seat: Seat): void } =>
  createLocalSession({ storage, resume, now }) as Session & { setSeat(seat: Seat): void };

describe('localSession (solo)', () => {
  it('starts idle, then a game in the brief on seat 0', () => {
    const s = mk();
    expect(s.get()).toMatchObject({ status: 'idle', link: 'local', mode: 'solo', view: null, lastNote: null });
    s.create('Оля');
    expect(s.get()).toMatchObject({ status: 'game', seat: 0, names: ['Оля', 'Оля'], connected: [true, true], code: null });
    expect(s.get().view!.phase).toBe('brief');
    expect(s.get().view!.side).toBe('past');
  });

  it('setSeat looks at the game from the other seat; the intents are that seat\'s', () => {
    const s = mk();
    s.create('Оля');
    s.send({ t: 'ready', on: true });
    expect(s.get().view!.ready).toEqual([true, false]);
    s.setSeat(1);
    expect(s.get().view!.side).toBe('present');
    s.send({ t: 'ready', on: true });
    expect(s.get().view!.phase).toBe('play');
    s.send({ t: 'hands', h: 3, m: 0 });
    expect(s.get().lastError).toBe('not_yours');
    s.setSeat(0);
    s.send({ t: 'hands', h: 3, m: 0 });
    expect(s.get().lastError).toBeNull();
    expect(s.get().view!.synced).toBe(true);
  });

  it('keeps the note of the seat that acted, counted from 1', () => {
    const s = mk();
    s.create('Оля');
    s.send({ t: 'ready', on: true });
    s.setSeat(1);
    s.send({ t: 'ready', on: true });
    s.setSeat(0);
    s.send({ t: 'hands', h: 4, m: 10 });
    expect(s.get().lastNote).toEqual({ n: 1, note: { k: 'click' } });
    s.setSeat(1);
    s.send({ t: 'index', code: '0000' });
    expect(s.get().lastNote!.n).toBe(2);
    expect(s.get().lastNote!.note.k).toBe('code_wrong');
  });

  it('plays the scripted solution through both seats to done, then `again` (one tap) starts a swapped game', () => {
    const s = mk();
    s.create('Оля');
    const subs: Snapshot[] = [];
    s.subscribe((x) => subs.push(x));
    let n = 0;
    for (let guard = 0; guard < 400; guard++) {
      let moved = false;
      for (const seat of [0, 1] as const) {
        s.setSeat(seat);
        const intent = nextStep(s.get().view!);
        if (!intent) continue;
        s.send(intent);
        expect(s.get().lastError).toBeNull();
        n += 1;
        moved = true;
      }
      if (!moved) break;
    }
    expect(n).toBeGreaterThan(40);
    const v = s.get().view!;
    expect(v.phase).toBe('done');
    expect(v.result).toMatchObject({ score: 100, stars: 3 });
    s.setSeat(0);
    s.send({ t: 'again', on: true });
    expect(s.get().view!.phase).toBe('brief');
    expect(s.get().view!.side).toBe('present');   // seat 0 is now the present
  });

  it('saves after every accepted intent and resumes the same game with `resume`', () => {
    const storage = new FakeStorage();
    const a = mk(storage);
    a.create('Оля');
    a.send({ t: 'ready', on: true });
    a.setSeat(1);
    a.send({ t: 'ready', on: true });
    a.send({ t: 'open', node: 'a_dial' });
    const want = a.get().view;
    expect(storage.getItem(STORAGE.local)).not.toBeNull();
    const back = mk(storage, true);
    back.create('Нова');
    expect(back.get().view).toEqual(want);
    expect(back.get().names).toEqual(['Оля', 'Оля']);
    expect(back.get().seat).toBe(1);
    const fresh = mk(storage);          // without `resume` a new game starts, and overwrites the save
    fresh.create('Нова');
    expect(fresh.get().view!.phase).toBe('brief');
  });

  it('forgets a damaged or foreign save, and leave clears it', () => {
    const storage = new FakeStorage();
    storage.setItem(STORAGE.local, JSON.stringify({ v: 1, name: 'x', seat: 0, state: { v: 1, caseId: 'other' } }));
    const s = mk(storage, true);
    s.create('Оля');
    expect(s.get().view!.phase).toBe('brief');
    storage.setItem(STORAGE.local, '{not json');
    mk(storage, true).create('Оля');
    s.leave();
    expect(storage.getItem(STORAGE.local)).toBeNull();
    expect(s.get().status).toBe('idle');
  });

  it('works without storage and ignores a send before create', () => {
    const s = mk(null);
    s.send({ t: 'ready', on: true });
    expect(s.get().status).toBe('idle');
    s.create('Оля');
    s.send({ t: 'ready', on: true });
    expect(s.get().view!.ready[0]).toBe(true);
  });
});
