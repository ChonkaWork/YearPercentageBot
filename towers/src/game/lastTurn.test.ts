import { describe, expect, it } from 'vitest';
import { fmt, UK } from '../content/uk.ts';
import { IDLE_SNAPSHOT } from '../state/store.ts';
import { viewFor } from '../engine/engine.ts';
import type { Snapshot } from '../shared/session.ts';
import type { GameState, Seat, TurnRecord } from '../shared/types.ts';
import { lastTurnToasts, presenceToast } from './lastTurn.ts';
import { position, type PositionSpec } from './fixtures.ts';

const names: [string, string] = ['Оля', 'Андрій'];
function snap(g: GameState, seat: Seat, o: Partial<Snapshot> = {}): Snapshot {
  return { ...IDLE_SNAPSHOT, status: 'game', link: 'online', mode: 'online', seat, names, connected: [true, true], view: viewFor(g, seat), ...o };
}
function after(spec: PositionSpec, rec: Partial<TurnRecord>): { prev: Snapshot; next: Snapshot } {
  const g = position(spec);
  const prev = snap(g, 0);
  const h = position(spec);
  h.turn = 0; h.seq = g.seq + 1;
  h.log = [{ n: 1, seat: 1, steps: [], win: false, charm: false, ...rec }];
  return { prev: { ...prev, view: viewFor({ ...g, turn: 1 }, 0) }, next: snap(h, 0) };
}

describe('lastTurnToasts', () => {
  it('my turn begins: toastYourTurn', () => {
    const { prev, next } = after({ powers: [null, null] }, {});
    expect(lastTurnToasts(prev, next)).toEqual([UK.toastYourTurn]);
  });
  it('the opponent used a charm: the charm toast first', () => {
    const { prev, next } = after({ powers: [null, 'kit'] }, { charm: true });
    expect(lastTurnToasts(prev, next)).toEqual([fmt(UK.toastCharmUsed, { name: 'Андрій', charm: 'Чорний кіт' }), UK.toastYourTurn]);
  });
  it('the opponent stands a step from a third floor: threat', () => {
    const { prev, next } = after({ witches: [[0, 1], [24, 23]], board: { 24: 2, 19: 3 } }, {});
    expect(lastTurnToasts(prev, next)).toEqual([UK.toastYourTurn, fmt(UK.toastThreat, { name: 'Андрій' })]);
  });
  it('nothing without a new seq, in another game, in hot seat, or without a view', () => {
    const { next } = after({}, {});
    expect(lastTurnToasts(next, next)).toEqual([]);
    const { prev: p2, next: n2 } = after({}, {});
    expect(lastTurnToasts(p2, { ...n2, mode: 'hotseat' })).toEqual([]);
    expect(lastTurnToasts(p2, { ...n2, view: { ...n2.view!, game: 1 } })).toEqual([]);
    expect(lastTurnToasts(IDLE_SNAPSHOT, n2)).toEqual([]);
  });
  it('my own turn arriving back does not toast (it is the opponent who moves next)', () => {
    const g = position({});
    const a = snap({ ...g, turn: 0 }, 0);
    const h = { ...g, turn: 1 as Seat, seq: g.seq + 1, log: [{ n: 1, seat: 0 as Seat, steps: [], win: false, charm: false }] };
    expect(lastTurnToasts(a, snap(h, 0))).toEqual([]);
  });
});

describe('presenceToast', () => {
  const g = position({});
  const on = snap(g, 0);
  it('away and back', () => {
    expect(presenceToast(on, { ...on, connected: [true, false] })).toBe(fmt(UK.partnerAway, { name: 'Андрій' }));
    expect(presenceToast({ ...on, connected: [true, false] }, on)).toBe(fmt(UK.partnerBack, { name: 'Андрій' }));
    expect(presenceToast(on, on)).toBeNull();
  });
  it('not when my own link is down, or offline modes', () => {
    expect(presenceToast(on, { ...on, link: 'reconnecting', connected: [true, false] })).toBeNull();
    expect(presenceToast({ ...on, mode: 'bot' }, { ...on, mode: 'bot', connected: [true, false] })).toBeNull();
  });
});
