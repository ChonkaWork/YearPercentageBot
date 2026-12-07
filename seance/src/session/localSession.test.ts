import { describe, expect, it } from 'vitest';
import { UK } from '../content/uk.ts';
import { autoMove } from '../game/debugApi.ts';
import { STORAGE } from '../shared/constants.ts';
import { createLocalSession, type LocalOptions } from './localSession.ts';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, m }; };
type Sess = ReturnType<typeof createLocalSession>;

/** Plays the seat of the current view until the game is done (solo: the human medium; the bot answers by itself). */
function playOn(sess: Sess, limit = 400): number {
  let n = 0;
  for (; n < limit; n++) {
    const v = sess.get().view!;
    if (v.phase === 'done') break;
    const intent = autoMove(v);
    if (!intent) break;
    sess.send(intent);
    expect(sess.get().lastError).toBeNull();
  }
  return n;
}

/** Hot seat: whoever has to act takes the phone (the way the curtain does), then plays. */
function playHotseat(sess: Sess, limit = 400): number {
  let n = 0;
  for (; n < limit; n++) {
    const v = sess.get().view!;
    if (v.phase === 'done') break;
    const actor = v.phase === 'dream' ? v.ghost : ((1 - v.ghost) as 0 | 1);
    if (sess.get().seat !== actor) sess.setSeat!(actor);
    sess.send(autoMove(sess.get().view!)!);
    expect(sess.get().lastError).toBeNull();
  }
  return n;
}

const solo = (o: Partial<LocalOptions> = {}): Sess => createLocalSession({ mode: 'solo', seed: 3, botDelay: 0, storage: null, ...o });

describe('solo', () => {
  it('plays to done with botDelay 0; the human is the medium, seat 0, in every game and after every rematch', () => {
    for (const level of ['kind', 'sly'] as const) {
      const s = solo({ level });
      s.create('Оля');
      expect(s.get()).toMatchObject({ status: 'game', link: 'local', mode: 'solo', botLevel: level, seat: 0, names: ['Оля', UK.botName] });
      for (let game = 0; game < 3; game++) {
        const v0 = s.get().view!;
        expect(v0).toMatchObject({ game, role: 'medium', you: 0, ghost: 1 });
        expect(v0.hand).toBeNull();
        playOn(s);
        const v = s.get().view!;
        expect(v.phase).toBe('done');
        expect(v.result).not.toBeNull();
        s.send({ t: 'again', on: true });
      }
      expect(s.get().view!.game).toBe(3);
    }
  });

  it('the medium never sees the live target while playing', () => {
    const s = solo({ seed: 11 });
    s.create('Оля');
    for (let i = 0; i < 400; i++) {
      const v = s.get().view!;
      if (v.phase === 'done') break;
      const r = v.rounds[v.round];
      expect(r.target).toBeNull();
      expect(v.hand).toBeNull();
      expect(v.nextSeed).toBeNull();
      s.send(autoMove(v)!);
    }
  });

  it('with a timer the bot answers after its delay', () => {
    const pending: (() => void)[] = [];
    const s = solo({ botDelay: 500, timers: { set: (fn) => { pending.push(fn); return pending.length; }, clear: () => {} } });
    s.create('Оля');
    expect(s.get().view!.phase).toBe('dream');
    expect(pending.length).toBe(1);
    pending.pop()!();
    expect(s.get().view!.phase).toBe('guess');
    expect(s.get().view!.rounds[0].visions).toHaveLength(1);
  });
});

describe('hot seat', () => {
  it('never changes the seat by itself; setSeat does; one tap on again restarts for both', () => {
    const s = createLocalSession({ mode: 'hotseat', seed: 5, storage: null });
    s.create('x');
    expect(s.get()).toMatchObject({ mode: 'hotseat', seat: 0, names: [UK.hotseatNames[0], UK.hotseatNames[1]] });
    for (let i = 0; i < 400 && s.get().view!.phase !== 'done'; i++) {
      const before = s.get().seat;
      const v = s.get().view!;
      const actor = v.phase === 'dream' ? v.ghost : ((1 - v.ghost) as 0 | 1);
      if (before !== actor) { s.setSeat!(actor); expect(s.get().seat).toBe(actor); }
      const seat = s.get().seat;
      s.send(autoMove(s.get().view!)!);
      expect(s.get().seat).toBe(seat);             // sending never moves the phone
      if (s.get().view!.phase !== 'done') expect(s.get().view!.yourTurn).toBe(false);   // the curtain's cue, right after a move
    }
    expect(s.get().view!.phase).toBe('done');
    const seatDone = s.get().seat;
    s.send({ t: 'again', on: true });
    expect(s.get().view!.game).toBe(1);
    expect(s.get().view!.phase).toBe('dream');
    expect(s.get().seat).toBe(seatDone);
  });

  it('plays the whole game through the seat switches', () => {
    const s = createLocalSession({ mode: 'hotseat', seed: 8, storage: null });
    s.create('x');
    expect(playHotseat(s)).toBeGreaterThan(9);
    expect(s.get().view!.phase).toBe('done');
  });
});

describe('save and resume', () => {
  it('saves after every accepted intent, resumes the same state, and does not save eye', () => {
    const st = mem();
    const s = solo({ storage: st });
    s.create('Оля');
    const raw = () => st.getItem(STORAGE.local)!;
    expect(JSON.parse(raw())).toMatchObject({ v: 1, mode: 'solo', level: 'kind', name: 'Оля' });
    s.send(autoMove(s.get().view!)!);            // a pick
    const saved = raw();
    s.send({ t: 'eye', card: 1 });
    expect(raw()).toBe(saved);
    expect(s.get().view!.eye).toBe(1);           // but it is shown
    const want = s.get().view!;
    s.dispose();
    const s2 = solo({ storage: st, resume: true, seed: 99 });
    s2.create('ignored');
    expect(s2.get().names[0]).toBe('Оля');
    expect(s2.get().view!.seq).toBe(want.seq);
    expect(s2.get().view!.rounds).toEqual(want.rounds);
    playOn(s2);
    expect(s2.get().view!.phase).toBe('done');
  });

  it('a damaged or implausible save is dropped; a save of another mode is kept but not used', () => {
    const st = mem();
    st.setItem(STORAGE.local, '{ nope');
    const s = solo({ storage: st, resume: true });
    s.create('x');
    expect(s.get().view!.game).toBe(0);
    expect(s.get().view!.candle).toBe(9);   // a fresh game: the bot has already sent its first dream
    const a = solo({ storage: st });
    a.create('x');
    const good = JSON.parse(st.getItem(STORAGE.local)!);
    good.state.candle = 4;
    st.setItem(STORAGE.local, JSON.stringify(good));
    const b = solo({ storage: st, resume: true });
    b.create('x');
    expect(b.get().view!.candle).toBe(9);
    expect(JSON.parse(st.getItem(STORAGE.local)!).state.candle).toBe(9);   // overwritten by the new game
    const h = createLocalSession({ mode: 'hotseat', storage: st, resume: true, seed: 2 });
    h.create('x');
    expect(h.get().view!.game).toBe(0);
  });

  it('leave keeps the save; a new game overwrites it', () => {
    const st = mem();
    const s = solo({ storage: st });
    s.create('x');
    s.send(autoMove(s.get().view!)!);
    s.leave();
    expect(s.get().status).toBe('idle');
    expect(st.getItem(STORAGE.local)).not.toBeNull();
  });
});

describe('the art deck («Гравюри»)', () => {
  it('solo with deck art: the bot sends engravings, the rematch and the saved game keep the deck', () => {
    const st = mem();
    const s = solo({ level: 'kind', deck: 'art', storage: st });
    s.create('Оля');
    expect(s.get().deck).toBe('art');
    expect(s.get().view!.deck).toBe('art');
    playOn(s);
    const v = s.get().view!;
    expect(v.phase).toBe('done');
    expect(v.rounds.flatMap((r) => r.visions).every((id) => /^a-e\d{3}-[a-z]+$/.test(id))).toBe(true);
    s.send({ t: 'again', on: true });
    expect(s.get().view).toMatchObject({ deck: 'art', game: 1, role: 'medium' });
    // saved mid-game, resumed by a session that asks for no deck: the game is the art one it was
    const s2 = solo({ level: 'kind', resume: true, storage: st });
    s2.create('Оля');
    expect(s2.get().deck).toBe('art');
    expect(s2.get().view!.game).toBe(1);
  });
  it('hot seat with deck art: the ghost holds the hand, the medium does not; sendArt works', () => {
    const s = createLocalSession({ mode: 'hotseat', deck: 'art', seed: 5, storage: null });
    s.create('x');
    const ghost = s.get().view!.ghost;
    s.setSeat!(ghost);
    const hand = s.get().view!.hand!;
    expect(hand.art).toHaveLength(7);
    s.send({ t: 'sendArt', art: hand.art![0], palette: hand.palettes[0] });
    expect(s.get().lastError).toBeNull();
    s.setSeat!((1 - ghost) as 0 | 1);
    expect(s.get().view!.hand).toBeNull();
    expect(s.get().view!.rounds[0].visions).toEqual([`a-${hand.art![0]}-${hand.palettes[0]}`]);
  });
  it('without the option the game is the procedural one', () => {
    const s = solo();
    s.create('Оля');
    expect(s.get().deck).toBe('compose');
    expect(s.get().view!.deck).toBe('compose');
  });
});
