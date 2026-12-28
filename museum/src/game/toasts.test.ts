import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RULES } from '../content/cards.ts';
import { UK } from '../content/uk.ts';
import { must, playing, scene } from '../engine/testkit.ts';
import { viewFor } from '../engine/view.ts';
import type { Snapshot } from '../shared/session.ts';
import type { GameState, Seat } from '../shared/types.ts';
import { useApp } from '../state/store.ts';
import { snapshotHooks } from './sessionHost.ts';
import { installToasts, toastsFor } from './toasts.ts';

const NAMES: [string, string] = ['Оля', 'Андрій'];
const snap = (s: GameState, you: Seat = 0, more: Partial<Snapshot> = {}): Snapshot => ({
  status: 'game', link: 'online', mode: 'online', code: '1111', seat: you, names: NAMES, connected: [true, true], rooms: [],
  view: viewFor(s, you), lastError: null, ...more,
});
const texts = (a: Snapshot, b: Snapshot, mine = {}): string[] => toastsFor(a, b, mine).map((t) => t.text);

/** Night 2: the partner is on turn and I hold the mop. */
const partnersTurn = (): GameState => scene({ night: 2, turn: 1, awake: { nature: ['boar', 0] }, hands: [['mop'], ['change']] });

describe('toastsFor', () => {
  it('buzzes when my turn begins, only mine, and says nothing: the chip of the top bar does', () => {
    const before = partnersTurn();
    const after = must(before, 1, { t: 'end' });
    const buzz = (a: Snapshot, b: Snapshot): number => toastsFor(a, b).filter((t) => t.turn).length;
    expect(buzz(snap(before), snap(after))).toBe(1);
    expect(texts(snap(before), snap(after))).not.toContain(UK.toastYourTurn);
    expect(buzz(snap(before, 1), snap(after, 1))).toBe(0);
    expect(buzz(snap(before, 0, { mode: 'hotseat' }), snap(after, 0, { mode: 'hotseat' }))).toBe(0);
    // a reload tells nothing
    expect(texts(snap(after), snap(after))).toEqual([]);
  });

  it('tells the one on turn about a card tossed to them', () => {
    const before = partnersTurn();
    const card = before.players[0].hand[0].u;
    const after = must(before, 0, { t: 'toss', card, pick: 0, hall: null });
    expect(texts(snap(before, 1), snap(after, 1))).toContain('Оля підкидає тобі «Швабра»');
    expect(texts(snap(before, 0), snap(after, 0))).toEqual([]);
  });

  it('announces the deep night once and the dawn on its first turn only', () => {
    const dawnAt = (turnNo: number): [GameState, GameState] => {
      const s = scene({ turn: 1, turnNo, events: ['hush', 'hush'] });
      return [s, must(s, 1, { t: 'end' })];
    };
    const [a, b] = dawnAt(RULES.dawn - 1);
    expect(texts(snap(a), snap(b))).toContain(UK.toastDawn);
    const [c, d] = dawnAt(RULES.dawn);
    expect(texts(snap(c), snap(d))).not.toContain(UK.toastDawn);
    const s = scene({ turn: 1, events: [] });
    s.events.deck = [];
    const late = must(s, 1, { t: 'end' });
    expect(texts(snap(s), snap(late))).toContain(UK.toastLate);
  });

  it('warns when a hall of the coming danger phase gets into danger', () => {
    const calm = scene({ turn: 0, awake: { nature: ['boar', 0] }, mess: [0, 0, 0], events: ['draft'] });
    const full = structuredClone(calm);
    full.halls.nature.mess = 9;
    full.seq = calm.seq + 1;
    expect(texts(snap(calm), snap(full))).toContain('Природа: тут уже небезпечно!');
    expect(texts(snap(full), snap(full))).toEqual([]);
  });

  it('tells when the partner is gone and when they are back', () => {
    const s = partnersTurn();
    expect(texts(snap(s), snap(s, 0, { connected: [true, false] }))).toEqual(['Андрій зникає зі зв\'язку. Чекаємо…']);
    expect(texts(snap(s, 0, { connected: [true, false] }), snap(s))).toEqual(['Андрій знову тут.']);
    // while my own link is down nothing can be known about the other phone
    expect(texts(snap(s, 0, { link: 'reconnecting' }), snap(s, 0, { connected: [true, false] }))).toEqual([]);
  });

  it('tells that the partner changed the night after I was ready, not when I did', () => {
    const before = scene();
    before.phase = 'setup';
    before.setup = { ...before.setup, night: 1, ready: [true, false] };
    const after = structuredClone(before);
    after.setup = { ...after.setup, night: 2, ready: [false, false] };
    expect(texts(snap(before), snap(after))).toEqual(['Андрій змінює ніч. Глянь і натисни ще раз.']);
    expect(texts(snap(before), snap(after), { night: 2 })).toEqual([]);
  });
});

describe('the installed hook', () => {
  const run = (a: Snapshot, b: Snapshot): void => { for (const h of snapshotHooks) h(a, b); useApp.setState({ snap: b }); };
  beforeEach(() => { vi.useFakeTimers(); useApp.getState().reset(); installToasts(); });

  it('holds a toast about the night until the playback is over', () => {
    const before = partnersTurn();
    const card = before.players[0].hand[0].u;
    const after = must(before, 0, { t: 'toss', card, pick: 0, hall: null });
    useApp.setState({ queue: [{ head: after.log[after.log.length - 1], then: [] }] });
    run(snap(before, 1), snap(after, 1));
    vi.runAllTimers();
    expect(useApp.getState().toasts).toEqual([]);
    useApp.setState({ queue: [] });
    expect(useApp.getState().toasts.map((t) => t.text)).toEqual(['Оля підкидає тобі «Швабра»']);
  });

  it('pushes no toast when my turn begins', () => {
    const before = partnersTurn();
    const after = must(before, 1, { t: 'end' });
    run(snap(before), snap(after));
    vi.runAllTimers();
    expect(useApp.getState().toasts.map((t) => t.text)).not.toContain(UK.toastYourTurn);
    expect(useApp.getState().toasts.map((t) => t.text)).not.toContain('');
  });

  it('empties the queue when the night is over', () => {
    const before = scene({ turn: 0, awake: { nature: ['boar', 3] }, hands: [['mop'], []] });
    useApp.getState().pushToast('стара новина');
    const armed = must(before, 0, playing(before, 0, 'mop'));
    const won = must(armed, 0, { t: 'calm', at: 'nature' });
    expect(won.phase).toBe('won');
    run(snap(armed), snap(won));
    vi.runAllTimers();
    expect(useApp.getState().toasts).toEqual([]);
  });
});
