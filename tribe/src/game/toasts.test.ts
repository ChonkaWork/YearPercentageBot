import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RULES } from '../content/cards';
import { fmt, UK } from '../content/theme/uk';
import { newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import type { Snapshot } from '../shared/session';
import type { GameView, LogEntry, Seat } from '../shared/types';
import { IDLE_SNAPSHOT, useApp } from '../state/store';
import { snapshotHooks } from './sessionHost';
import { installToasts, toastsFor } from './toasts';

const fresh = viewFor(RULES, newGame(RULES, 5, { first: 0, now: 0 }), 0);
const view = (o: Partial<GameView> = {}): GameView => ({ ...fresh, ...o });
const snap = (v: GameView | null, o: Partial<Snapshot> = {}): Snapshot => ({
  ...IDLE_SNAPSHOT, status: v ? 'game' : 'lobby', link: 'online', mode: 'online', names: ['Оля', 'Андрій'], connected: [true, true], view: v, ...o,
});
const theirs = view({ turn: 1, yourTurn: false, turnNo: 2, seq: 10 });
const mine = view({ turn: 0, yourTurn: true, turnNo: 3, seq: 10 });
const texts = (a: Snapshot, b: Snapshot): string[] => toastsFor(a, b).map((t) => t.text);
const log = (e: object, seq: number, seat: Seat): LogEntry => ({ ...e, seq, seat, turn: 2 }) as LogEntry;

describe('toastsFor', () => {
  it('greets a new game: me or the other', () => {
    expect(texts(snap(null), snap(view()))).toEqual([UK.toastFirstYou]);
    expect(texts(snap(null), snap(view({ you: 1, yourTurn: false }), { seat: 1 }))).toEqual([fmt(UK.toastFirst, { name: 'Оля' })]);
    expect(texts(snap(view({ phase: 'done' })), snap(view({ game: 1 })))).toEqual([UK.toastFirstYou]);
  });
  it('says nothing when a game is only opened again in the middle', () => {
    expect(texts(snap(null), snap(mine))).toEqual([]);
  });
  it('says it became my turn, not in hot seat', () => {
    expect(texts(snap(theirs), snap({ ...mine, seq: 14 }))).toEqual([UK.toastYourTurn]);
    expect(texts(snap(theirs, { mode: 'hotseat' }), snap(mine, { mode: 'hotseat' }))).toEqual([]);
    expect(texts(snap(mine), snap(mine))).toEqual([]);
  });
  it('tells that the cake took somebody from me, and only then', () => {
    const lure = log({ k: 'lure', role: 'r1', card: 'p01', cake: 'l1' }, 11, 1);
    const out = texts(snap(theirs), snap({ ...mine, seq: 11, log: [lure] }));
    expect(out[0]).toBe('Андрій пригощає коржиком: від тебе йде «' + out[0]!.split('«')[1]);
    expect(out).toHaveLength(2);
    const own = log({ k: 'lure', role: 'r1', card: 'p01', cake: 'l1' }, 11, 0);
    expect(texts(snap(mine), snap({ ...theirs, seq: 11, log: [own] }))).toEqual([]);
  });
  it('tells that the sun has set, once', () => {
    const last = log({ k: 'last' }, 11, 1);
    const b = { ...theirs, seq: 11, log: [last] };
    expect(texts(snap(theirs), snap(b))).toEqual([UK.toastLast]);
    expect(texts(snap(b), snap(b))).toEqual([]);
  });
  it('follows the partner going away and coming back', () => {
    const away = snap(mine, { connected: [true, false] });
    expect(texts(snap(mine), away)).toEqual([fmt(UK.partnerAway, { name: 'Андрій' })]);
    expect(texts(away, snap(mine))).toEqual([fmt(UK.partnerBack, { name: 'Андрій' })]);
    expect(texts(snap(mine, { link: 'reconnecting', connected: [true, false] }), snap(mine))).toEqual([]);
  });
});

describe('installToasts', () => {
  const vibrate = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { vibrate });
    vibrate.mockClear();
    useApp.getState().reset();
    installToasts();
    installToasts();
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const step = (a: Snapshot, b: Snapshot): void => { useApp.setState({ snap: b }); for (const h of snapshotHooks) h(a, b); };
  const shown = (): string[] => useApp.getState().toasts.map((t) => t.text);

  it('waits for the end of the playback before «your turn»', () => {
    expect(snapshotHooks).toHaveLength(1);
    step(snap(theirs), snap(mine));
    useApp.getState().setPlay({ table: null as never, entry: null as never });
    vi.runAllTimers();
    expect(shown()).toEqual([]);
    expect(vibrate).not.toHaveBeenCalled();
    useApp.getState().setPlay(null);
    expect(shown()).toEqual([UK.toastYourTurn]);
    expect(vibrate).toHaveBeenCalledWith(30);
  });
  it('drops «your turn» once the turn has passed', () => {
    step(snap(theirs), snap(mine));
    vi.runAllTimers();
    expect(shown()).toEqual([UK.toastYourTurn]);
    step(snap(mine), snap(theirs));
    expect(shown()).toEqual([]);
  });
  it('says nothing over the end of the game', () => {
    step(snap(theirs), snap(mine));
    useApp.getState().setPlay({ table: null as never, entry: null as never });
    vi.runAllTimers();
    step(snap(mine), snap(view({ phase: 'done', yourTurn: false })));
    useApp.getState().setPlay(null);
    expect(shown()).toEqual([]);
  });
});
