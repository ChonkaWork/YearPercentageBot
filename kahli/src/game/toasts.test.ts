import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot';
import { RULES } from '../content/rules';
import { UK, fmt } from '../content/uk';
import { applyIntent, newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import { IDLE_SNAPSHOT } from '../state/store';
import type { Snapshot } from '../shared/session';
import type { GameState, GameView, Seat } from '../shared/types';
import { lastRoundToast, toastsFor } from './toasts';

const names: [string, string] = ['Оля', 'Андрій'];
const snapOf = (v: GameView | null, over: Partial<Snapshot> = {}): Snapshot => ({
  ...IDLE_SNAPSHOT, status: 'game', link: 'online', mode: 'online', seat: v?.you ?? 0, names, connected: [true, true], view: v, ...over,
});

function step(s: GameState): GameState {
  const out = applyIntent(RULES, s, s.turn, chooseIntent(RULES, viewFor(RULES, s, s.turn), 'greedy'), 0);
  if (!out.ok) throw new Error(out.error);
  return out.state;
}

describe('toastsFor', () => {
  it('it became my turn: «Твій хід», once', () => {
    const s0 = newGame(RULES, 4, { now: 0 });
    const me: Seat = (1 - s0.turn) as Seat;           // the one who waits
    const s1 = step(s0);
    const a = snapOf(viewFor(RULES, s0, me));
    const b = snapOf(viewFor(RULES, s1, me));
    expect(toastsFor(a, b).map((t) => t.text)).toEqual([UK.toastYourTurn]);
    expect(toastsFor(b, b)).toEqual([]);
    expect(toastsFor(b, a)).toEqual([]);              // my turn ended: nothing
  });

  it('not in hot seat, and not for the first view', () => {
    const s0 = newGame(RULES, 4, { now: 0 });
    const s1 = step(s0);
    const a = snapOf(viewFor(RULES, s0, 1 - s0.turn as Seat), { mode: 'hotseat', link: 'local' });
    const b = snapOf(viewFor(RULES, s1, 1 - s0.turn as Seat), { mode: 'hotseat', link: 'local' });
    expect(toastsFor(a, b).map((t) => t.text)).not.toContain(UK.toastYourTurn);
    expect(toastsFor(snapOf(null, { status: 'connecting' }), b)).toEqual([]);
  });

  it('a pick with the rooster: «yours» for the taker, «theirs» with the name for the other', () => {
    let s = newGame(RULES, 9, { now: 0 });
    let before = s;
    for (let i = 0; i < 40 && s.phase === 'draft'; i++) {
      before = s;
      s = step(s);
      if (s.log.some((x) => x.k === 'pick' && x.rooster)) break;
    }
    const taker = s.log.find((x) => x.k === 'pick' && x.rooster)!.seat;
    const other = (1 - taker) as Seat;
    expect(toastsFor(snapOf(viewFor(RULES, before, taker)), snapOf(viewFor(RULES, s, taker))).map((t) => t.text)).toContain(UK.toastRoosterYou);
    const theirs = toastsFor(snapOf(viewFor(RULES, before, other)), snapOf(viewFor(RULES, s, other))).map((t) => t.text);
    expect(theirs).toContain(fmt(UK.toastRoosterTheirs, { name: names[taker] }));
    expect(theirs).not.toContain(UK.toastRoosterYou);
  });

  it('a refilled round: the refill toast waits for the end of the playback; the new round is not «your turn»', () => {
    // play bot games until a round that starts with a refill, if any in 120 picks
    for (let seed = 1; seed < 60; seed++) {
      let s = newGame(RULES, seed, { now: 0 });
      for (let i = 0; i < 400 && s.phase === 'draft'; i++) {
        const before = s;
        s = step(s);
        const refill = s.log.some((e) => e.seq > before.seq && e.k === 'round' && e.refilled);
        if (!refill) continue;
        for (const me of [0, 1] as Seat[]) {
          const out = toastsFor(snapOf(viewFor(RULES, before, me)), snapOf(viewFor(RULES, s, me)));
          expect(out.find((t) => t.text === UK.toastRefill)?.afterTiling).toBe(true);
          expect(out.map((t) => t.text)).not.toContain(UK.toastYourTurn);
        }
        return;
      }
    }
    // no game of the sample refilled the bag: the rule is covered by the synthetic case below
    const s = newGame(RULES, 1, { now: 0 });
    const v = viewFor(RULES, s, 0);
    const refilled: GameView = { ...v, seq: v.seq + 1, log: [...v.log, { seq: v.seq + 1, seat: 0, round: 2, k: 'round', refilled: true }] };
    expect(toastsFor(snapOf(v), snapOf(refilled)).map((t) => t.text)).toEqual([UK.toastRefill]);
  });

  it('the partner\'s connection: away and back, online only, never while my own link is down', () => {
    const v = viewFor(RULES, newGame(RULES, 2, { now: 0 }), 0);
    const up = snapOf(v);
    const gone = snapOf(v, { connected: [true, false] });
    expect(toastsFor(up, gone).map((t) => t.text)).toEqual([fmt(UK.partnerAway, { name: 'Андрій' })]);
    expect(toastsFor(gone, up).map((t) => t.text)).toEqual([fmt(UK.partnerBack, { name: 'Андрій' })]);
    expect(toastsFor(up, snapOf(v, { connected: [false, false], link: 'reconnecting' }))).toEqual([]);
    expect(toastsFor(snapOf(v, { link: 'reconnecting', connected: [false, false] }), up)).toEqual([]);
    expect(toastsFor(snapOf(v, { mode: 'bot', link: 'local' }), snapOf(v, { mode: 'bot', link: 'local', connected: [true, false] }))).toEqual([]);
  });

  it('never repeats a rejected intent (sessionHost does that)', () => {
    const v = viewFor(RULES, newGame(RULES, 2, { now: 0 }), 0);
    expect(toastsFor(snapOf(v), snapOf(v, { lastError: 'shelf_full' }))).toEqual([]);
  });
});

describe('lastRoundToast', () => {
  it('only for the tile that completed the row, with the right words', () => {
    const v = viewFor(RULES, newGame(RULES, 2, { now: 0 }), 0);
    const withLast = (seat: Seat): GameView => ({ ...v, log: [{ seq: 10, seat, round: 3, k: 'tile', row: 0, col: 0, color: 'green', h: 5, v: 1, points: 5, score: 9, auto: false }, { seq: 11, seat, round: 3, k: 'last' }] });
    expect(lastRoundToast(withLast(0), 10, names, false)).toBe(UK.toastLastRoundYou);
    expect(lastRoundToast(withLast(1), 10, names, false)).toBe(fmt(UK.toastLastRound, { name: 'Андрій' }));
    expect(lastRoundToast(withLast(0), 10, names, true)).toBe(fmt(UK.toastLastRound, { name: 'Оля' }));
    expect(lastRoundToast(withLast(0), 9, names, false)).toBeNull();
  });
});
