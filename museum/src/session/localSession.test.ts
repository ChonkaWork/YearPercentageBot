import { describe, expect, it } from 'vitest';
import { chooseIntent, chooseToss, wantsHelp } from '../ai/bot.ts';
import { lampOf, newCampaign, withResult } from '../content/nights.ts';
import { UK } from '../content/uk.ts';
import { scene } from '../engine/testkit.ts';
import { viewFor } from '../engine/view.ts';
import { STORAGE } from '../shared/constants.ts';
import type { GameState, Intent } from '../shared/types.ts';
import { createLocalSession, type LocalOptions, type LocalSession, type SavedGame } from './localSession.ts';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, m }; };
/** Timers that run only when the test says so. */
function clock() {
  let n = 0;
  const q = new Map<number, { fn: () => void; ms: number }>();
  return {
    timers: { set: (fn: () => void, ms: number) => { q.set(++n, { fn, ms }); return n; }, clear: (h: unknown) => { q.delete(h as number); } },
    waiting: () => [...q.values()].map((t) => t.ms),
    run() { const [id, t] = [...q.entries()][0]; q.delete(id); t.fn(); },
  };
}
const make = (o: Partial<LocalOptions> = {}): LocalSession => createLocalSession({ mode: 'bot', seed: 3, botDelay: 0, storage: null, ...o });
const view = (s: LocalSession) => s.get().view!;
const send = (s: LocalSession, i: Intent, as?: 0 | 1): void => { s.send(i, as); expect(s.get().lastError).toBeNull(); };
const saved = (st: ReturnType<typeof mem>): SavedGame => JSON.parse(st.m.get(STORAGE.local)!) as SavedGame;
const into = (s: LocalSession): void => { send(s, { t: 'ready', on: true }); send(s, { t: 'start' }); };

/** The human plays what the bot would do in its place until the night is over. */
function finish(s: LocalSession, limit = 600): number {
  let n = 0;
  for (; n < limit && view(s).phase === 'play'; n++) {
    expect(view(s).yourTurn).toBe(true);
    send(s, chooseIntent(view(s)));
  }
  return n;
}

describe('local session, with the partner', () => {
  it('plays a whole night against the bot with botDelay 0', () => {
    const s = make({ level: 'easy' });
    s.create('Оля');
    expect(s.get()).toMatchObject({ status: 'game', link: 'local', mode: 'bot', seat: 0, names: ['Оля', UK.botName] });
    expect(view(s).phase).toBe('setup');
    send(s, { t: 'ready', on: true });
    expect(view(s).phase).toBe('intro');
    send(s, { t: 'start' });
    expect(view(s).phase).toBe('play');
    expect(finish(s)).toBeGreaterThan(20);
    expect(view(s).phase).toBe('won');
    expect(view(s).log.some((e) => e.seat === 1 && e.k === 'play')).toBe(true);
    send(s, { t: 'again' });
    expect(view(s)).toMatchObject({ phase: 'setup', setup: { night: 2 } });
  });

  it('does nothing before `start`', () => {
    const c = clock();
    for (const seed of [1, 2]) {                                   // whoever opens
      const s = make({ seed, botDelay: 900, timers: c.timers });
      s.create('Оля');
      expect(view(s).setup.ready).toEqual([false, false]);
      send(s, { t: 'ready', on: true });
      expect(view(s)).toMatchObject({ phase: 'intro', turnNo: 0, setup: { ready: [false, false] } });
      expect(c.waiting()).toEqual([]);
    }
  });

  it('does nothing while it is held, and goes on when let go', () => {
    const c = clock();
    const s = make({ botDelay: 900, timers: c.timers });
    s.create('Оля');
    s.hold(true);
    send(s, { t: 'ready', on: true });
    expect(view(s).phase).toBe('setup');                           // not even «ready»
    s.hold(false);
    expect(view(s).phase).toBe('intro');
    send(s, { t: 'start' });
    while (view(s).turn === 0) send(s, chooseIntent(view(s)));
    expect(c.waiting()).toEqual([900]);
    s.hold(true);
    expect(c.waiting()).toEqual([]);
    const seq = view(s).seq;
    s.hold(false);
    expect(c.waiting()).toEqual([900]);
    expect(view(s).seq).toBe(seq);
    c.run();
    expect(view(s).seq).toBeGreaterThan(seq);
  });

  it('a subscriber may hold it from inside a notification', () => {
    const s = make();
    s.create('Оля');
    into(s);
    s.subscribe(() => s.hold(true));
    for (let i = 0; i < 40 && view(s).turn === 0; i++) send(s, chooseIntent(view(s)));
    expect(view(s).turn).toBe(1);
    const seq = view(s).seq;
    expect(view(s).seq).toBe(seq);
    s.hold(false);                                                  // one thing happens, the subscriber holds again
    expect(view(s).seq).toBeGreaterThan(seq);
  });

  it('asks for a card once its own are played, waits, and goes on when it comes or the time is up', () => {
    for (const answer of ['toss', 'time'] as const) {
      const c = clock();
      const s = make({ botDelay: 900, helpMs: 12000, timers: c.timers });
      s.create('Оля');
      const state = scene({ night: 2, turn: 1, mess: [5, 0, 0], awake: { nature: ['boar', 0] }, asleep: { antiq: ['armor'] }, hands: [['ladder', 'mop'], ['mop']] });
      expect(wantsHelp(viewFor(state, 1))).not.toBeNull();
      s.load(state);
      c.run();                                                      // its own mop
      expect(s.botWants()).toBeNull();
      c.run();                                                      // the strength would go: it asks first
      const want = s.botWants()!;
      expect(view(s).players[0].hand.map((x) => x.u)).toContain(want);
      expect(c.waiting()).toEqual([12000]);
      if (answer === 'toss') {
        send(s, { t: 'toss', card: want, pick: 0, hall: null });
        expect(c.waiting()).toEqual([900]);
      } else c.run();
      expect(s.botWants()).toBeNull();
      for (let i = 0; i < 20 && view(s).turn === 1; i++) c.run();
      expect(view(s).turn).toBe(0);
    }
  });

  it('tosses once in my turn, a while after the museum is done, and never plays for me', () => {
    const c = clock();
    const s = make({ botDelay: 900, tossDelay: 1500, timers: c.timers });
    s.create('Оля');
    const state = scene({ night: 2, turn: 0, awake: { nature: ['boar', 0] }, hands: [['change'], ['ladder', 'mop']] });
    expect(chooseToss(viewFor(state, 1))).not.toBeNull();
    s.load(state);
    expect(c.waiting()).toEqual([1500]);
    s.hold(true);
    expect(c.waiting()).toEqual([]);
    s.hold(false);
    c.run();
    expect(view(s).tossed).toBe(true);
    expect(view(s).turn).toBe(0);
    expect(view(s).players[0].hand).toHaveLength(1);                // mine is untouched
    expect(c.waiting()).toEqual([]);
  });

  it('the human chooses the partner’s caretaker with `as`, and nothing else of its', () => {
    const s = make();
    s.create('Оля');
    send(s, { t: 'keeper', who: 'tymko' }, 1);
    expect(view(s).setup.who).toEqual(['stefa', 'tymko']);
    s.send({ t: 'ready', on: true }, 1);
    expect(s.get().lastError).toBe('unknown');
    expect(view(s).setup.ready).toEqual([false, false]);
  });
});

describe('local session, one phone', () => {
  it('shows the seat on turn; one tap readies and starts both', () => {
    const s = make({ mode: 'hotseat', level: 'easy' });
    s.create('x');
    expect(s.get().names).toEqual([...UK.hotseatNames]);
    into(s);
    expect(view(s).phase).toBe('play');
    for (let i = 0; i < 600 && view(s).phase === 'play'; i++) {
      expect(s.get().seat).toBe(view(s).turn);
      expect(view(s).yourTurn).toBe(true);
      send(s, chooseIntent(view(s)));
    }
    expect(['won', 'lost']).toContain(view(s).phase);
  });

  it('a card is tossed `as` the other one', () => {
    const s = make({ mode: 'hotseat' });
    s.create('x');
    s.load(scene({ night: 2, turn: 0, awake: { nature: ['boar', 0] }, hands: [['change'], ['ladder']] }));
    s.send({ t: 'toss', card: view(s).players[1].hand[0].u, pick: 0, hall: null });
    expect(s.get().lastError).toBe('your_turn');
    send(s, { t: 'toss', card: view(s).players[1].hand[0].u, pick: 0, hall: null }, 1);
    expect(view(s)).toMatchObject({ tossed: true, you: 0, pool: { str: 4 } });
    s.setSeat(1);
    expect([s.get().seat, view(s).you]).toEqual([1, 1]);
    send(s, { t: 'playAll' }, 0);
    expect(s.get().seat).toBe(0);                                   // a move brings the view back to the seat on turn
  });
});

describe('the save', () => {
  it('is written after every accepted intent and resumes exactly the same night', () => {
    const st = mem();
    const a = make({ storage: st });
    a.create('Оля');
    expect(st.m.has(STORAGE.local)).toBe(false);
    into(a);
    send(a, chooseIntent(view(a)));
    expect(saved(st)).toMatchObject({ v: 1, mode: 'bot', name: 'Оля' });
    const b = make({ seed: 99, storage: st, resume: true });
    b.create('інша');
    expect(view(b)).toEqual(view(a));
    expect(b.get().names[0]).toBe('Оля');
    const h = make({ mode: 'hotseat', seed: 5, storage: st, resume: true });   // another mode does not resume this one
    h.create('x');
    expect(view(h).phase).toBe('setup');
  });

  it('is dropped when it is damaged or of another version', () => {
    const st = mem();
    const good = make({ storage: st });
    good.create('Оля');
    into(good);
    const raw = st.m.get(STORAGE.local)!;
    const bad = [
      (j: { v: number }) => { j.v = 2; },
      (j: { state: GameState }) => { j.state.players[0].hand.pop(); },
      (j: { state: { phase: string } }) => { j.state.phase = 'nonsense'; },
    ].map((fn) => { const j = JSON.parse(raw); fn(j); return JSON.stringify(j); });
    for (const text of [...bad, '{broken']) {
      st.setItem(STORAGE.local, text);
      const d = make({ storage: st, resume: true });
      d.create('Оля');
      expect(view(d).phase).toBe('setup');
      expect(st.m.has(STORAGE.local)).toBe(false);
    }
  });

  it('keeps the campaign of the phone after a win, and `leave` keeps the night', () => {
    const st = mem();
    st.setItem(STORAGE.campaign, JSON.stringify(withResult(newCampaign(), 3, 'hard', 1)));
    const a = make({ level: 'easy', storage: st });
    a.create('Оля');
    into(a);
    finish(a);
    expect(view(a).phase).toBe('won');
    const c = JSON.parse(st.m.get(STORAGE.campaign)!);
    expect(lampOf(c, 1)).toBeGreaterThan(0);
    expect(lampOf(c, 3)).toBe(1);
    a.leave();
    expect(a.get().status).toBe('idle');
    expect(st.m.has(STORAGE.local)).toBe(true);
    const next = make({ storage: st });
    next.create('Оля');
    expect(view(next)).toMatchObject({ campaign: c, setup: { night: 2 } });
  });

  it('with every night opened for a test, the campaign of the phone is left alone', () => {
    const st = mem();
    const s = make({ level: 'easy', night: 4, open: true, storage: st });
    s.create('Оля');
    expect(view(s).setup.night).toBe(4);
    s.load(scene({ night: 1, awake: { nature: ['boar', 3] }, hands: [['mop'], []], pool: { str: 1 } }));
    send(s, { t: 'calm', at: 'nature' });
    expect(view(s).phase).toBe('won');
    expect(st.m.has(STORAGE.campaign)).toBe(false);
  });
});
