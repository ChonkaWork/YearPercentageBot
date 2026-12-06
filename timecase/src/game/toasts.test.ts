import { describe, expect, it } from 'vitest';
import { fmt, UK } from '../content/uk';
import type { Snapshot } from '../shared/session';
import type { GameView } from '../shared/types';
import { deriveEffects } from './toasts';

function view(over: Partial<GameView> = {}, clock: Partial<GameView['clock']> = {}): GameView {
  return {
    v: 1, caseId: 'c', title: '', subtitle: '', phase: 'play', seat: 1, side: 'present', sides: {} as GameView['sides'], intro: [], ready: [true, true], synced: true,
    suspects: [], spots: [], available: [], opened: [], mine: { opened: 0, total: 0 }, partner: { opened: 0, total: 0 },
    clock: { side: 'present', hands: { h: 9, m: 45 }, canSetHands: false, signs: [], rosettes: [], pressed: 0, drawer: 'locked', drawerItem: null, keyInDrawer: false, backDoor: 'key', bFlap: 'shut', inscriptions: { maker: '', under: [], plate: [] }, ...clock },
    tray: null, canStash: false, lab: null, index: null, penalties: { wrong: 0, lab: 0, hints: 0 }, pins: [], hints: [], hintNext: null,
    finalVote: [false, false], questions: null, answers: {}, locked: [false, false], again: [false, false], result: null, ...over,
  } as GameView;
}
function snap(v: GameView | null, over: Partial<Snapshot> = {}): Snapshot {
  return { status: 'game', link: 'online', mode: 'online', code: '1111', seat: v?.seat ?? 1, names: ['Оля', 'Андрій'], connected: [true, true], rooms: [], view: v, lastError: null, lastNote: null, ...over };
}
const node = (id: string, rev = 'r') => ({ id, kind: 'doc' as const, at: 'spot:x', title: 'T-' + id, text: '', doc: null, pin: '', pinned: false, seq: 1, rev });
const stub = (id: string) => ({ id, kind: 'card' as const, at: 'spot:x', title: 'T-' + id });

describe('deriveEffects', () => {
  it('syncDone once when synced turns true, with the hands toast and the clock dot', () => {
    const a = snap(view({ synced: false }));
    const b = snap(view({ synced: true }, { hands: { h: 2, m: 15 } }));
    const e = deriveEffects(a, b);
    expect(e.toasts).toEqual([fmt(UK.toastHandsMoved, { time: '2:15' }), UK.syncDone]);
    expect(e.dots).toContain('clock');
    expect(deriveEffects(b, b)).toEqual({ toasts: [], dots: [] });
  });
  it('hands: the past hears "set", the present "moved"', () => {
    const past = (h: number) => snap(view({ side: 'past', seat: 0 }, { side: 'past', hands: { h, m: 10 } }));
    expect(deriveEffects(past(2), past(4)).toasts).toEqual([fmt(UK.toastHandsSet, { time: '4:10' })]);
  });
  it('drawer item appears and goes (present only)', () => {
    const a = snap(view());
    const b = snap(view({}, { drawerItem: { id: 'heart', name: 'x' } }));
    expect(deriveEffects(a, b).toasts).toEqual([UK.toastItemAppeared]);
    expect(deriveEffects(b, a).toasts).toEqual([UK.toastItemGone]);
    const pa = snap(view({ side: 'past', seat: 0 }, { side: 'past' }));
    const pb = snap(view({ side: 'past', seat: 0 }, { side: 'past', drawerItem: { id: 'heart', name: 'x' } }));
    expect(deriveEffects(pa, pb).toasts).toEqual([]);
  });
  it('the flap opens once', () => {
    const a = snap(view());
    const b = snap(view({}, { bFlap: 'open' }));
    expect(deriveEffects(a, b).toasts).toEqual([UK.toastBOpen]);
    expect(deriveEffects(b, b).toasts).toEqual([]);
  });
  it('a changed rev of an opened node, with the papers dot', () => {
    const a = snap(view({ opened: [node('n', 'a')] }));
    const b = snap(view({ opened: [node('n', 'b')] }));
    const e = deriveEffects(a, b);
    expect(e.toasts).toEqual([fmt(UK.toastDocChanged, { title: 'T-n' })]);
    expect(e.dots).toEqual(['papers']);
  });
  it('a new available node toasts, but not as the by-product of my own open', () => {
    const a = snap(view({ available: [stub('a')] }));
    const mine = snap(view({ opened: [node('a')], available: [stub('b')] }));
    expect(deriveEffects(a, mine).toasts).toEqual([]);
    const theirs = snap(view({ available: [stub('a'), stub('b')] }));
    expect(deriveEffects(a, theirs).toasts).toEqual([fmt(UK.toastNewNode, { title: 'T-b' })]);
  });
  it('hints and the partner\'s pins, with the notebook dot', () => {
    const a = snap(view());
    const e = deriveEffects(a, snap(view({ hints: [{ text: 'x', level: 1 }], pins: [{ id: 'p', side: 'past', text: 't', mine: false }] })));
    expect(e.toasts).toEqual([UK.toastHint, fmt(UK.toastPartnerPinned, { name: 'Оля' })]);
    expect(e.dots).toEqual(['notebook']);
    expect(deriveEffects(a, snap(view({ pins: [{ id: 'p', side: 'present', text: 't', mine: true }] }))).toasts).toEqual([]);
  });
  it('notes fire once per n and only the right text', () => {
    const a = snap(view());
    const b = snap(view(), { lastNote: { n: 1, note: { k: 'seq_wrong' } } });
    expect(deriveEffects(a, b).toasts).toEqual([UK.rosetteWrong]);
    expect(deriveEffects(b, b).toasts).toEqual([]);
    expect(deriveEffects(b, snap(view(), { lastNote: { n: 2, note: { k: 'code_wrong', text: 'нема' } } })).toasts).toEqual(['нема']);
    expect(deriveEffects(a, snap(view(), { lastNote: { n: 1, note: { k: 'drawer' } } })).toasts).toEqual([UK.drawerOpened]);
    expect(deriveEffects(a, snap(view(), { lastNote: { n: 1, note: { k: 'code_found', node: 'x' } } })).toasts).toEqual([]);
  });
  it('nothing across a seat switch or outside play', () => {
    const a = snap(view({ synced: false }));
    const other = snap(view({ synced: true, seat: 0, side: 'past' }, { side: 'past' }));
    expect(deriveEffects(a, other).toasts).toEqual([]);
    expect(deriveEffects(snap(view({ phase: 'brief' })), snap(view({ synced: true }))).toasts).toEqual([]);
  });
  it('the partner coming back', () => {
    const a = snap(view(), { connected: [false, true] });
    const b = snap(view(), { connected: [true, true] });
    expect(deriveEffects(a, b).toasts).toEqual([fmt(UK.partnerBack, { name: 'Оля' })]);
  });
});
