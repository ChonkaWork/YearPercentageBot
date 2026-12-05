import { beforeEach, describe, expect, it } from 'vitest';
import { UK } from '../content/uk.ts';
import { position } from '../game/fixtures.ts';
import { viewFor } from '../engine/engine.ts';
import type { Snapshot } from '../shared/session.ts';
import { EXPLAIN_GAP_MS, IDLE_SNAPSHOT, useApp } from './store.ts';

const snapOf = (g: ReturnType<typeof position>, extra: Partial<Snapshot> = {}): Snapshot => ({
  ...IDLE_SNAPSHOT, status: 'game', link: 'local', mode: 'hotseat', names: ['a', 'b'], view: viewFor(g, g.turn), seat: g.turn, ...extra,
});

beforeEach(() => { useApp.setState({ snap: IDLE_SNAPSHOT, composer: null, locked: false, toasts: [], sheet: null }); });

describe('the app store', () => {
  it('a snapshot with a view starts a composer; the same seq keeps it; a new seq resets it', () => {
    const g = position();
    useApp.getState().setSnap(snapOf(g));
    expect(useApp.getState().composer?.seq).toBe(g.seq);
    useApp.getState().dispatch({ e: 'tap', cell: 12 });
    expect(useApp.getState().composer?.witch).toBe(0);
    useApp.getState().setSnap(snapOf(g, { lastError: null }));
    expect(useApp.getState().composer?.witch).toBe(0);        // same seq: kept
    useApp.getState().setSnap(snapOf({ ...g, seq: g.seq + 1 }));
    expect(useApp.getState().composer?.witch).toBeNull();      // new seq: reset
    useApp.getState().setSnap(IDLE_SNAPSHOT);
    expect(useApp.getState().composer).toBeNull();
  });

  it('a composed turn survives a reconnect: link changes keep the composer', () => {
    const g = position();
    useApp.getState().setSnap(snapOf(g, { mode: 'online', link: 'online' }));
    useApp.getState().dispatch({ e: 'tap', cell: 12 });
    useApp.getState().dispatch({ e: 'tap', cell: 13 });
    useApp.getState().setSnap(snapOf(g, { mode: 'online', link: 'reconnecting' }));
    useApp.getState().setSnap(snapOf(g, { mode: 'online', link: 'online' }));
    expect(useApp.getState().composer?.steps).toEqual([{ k: 'move', w: 0, c: 13 }]);
  });

  it('the lock holds events off and is released by a new view or by a lost link', () => {
    const g = position();
    useApp.getState().setSnap(snapOf(g, { mode: 'online', link: 'online' }));
    useApp.getState().setLocked(true);
    useApp.getState().dispatch({ e: 'tap', cell: 12 });
    expect(useApp.getState().composer?.witch).toBeNull();
    useApp.getState().setSnap(snapOf(g, { mode: 'online', link: 'reconnecting' }));
    expect(useApp.getState().locked).toBe(false);
    useApp.getState().setLocked(true);
    useApp.getState().setSnap(snapOf({ ...g, seq: g.seq + 1 }, { mode: 'online', link: 'online' }));
    expect(useApp.getState().locked).toBe(false);
  });

  it('explaining toasts are limited to one per second; the queue drops repeats', () => {
    const g = position({ board: { 13: 4 } });
    useApp.getState().setSnap(snapOf(g));
    useApp.getState().dispatch({ e: 'tap', cell: 12 });
    const before = useApp.getState().toasts.length;
    useApp.getState().dispatch({ e: 'tap', cell: 13 });
    expect(useApp.getState().toasts.map((t) => t.text)).toContain(UK.toastPumpkin);
    useApp.getState().dispatch({ e: 'tap', cell: 20 });
    expect(useApp.getState().toasts.length).toBe(before + 1);   // the second explanation came within the gap
    expect(EXPLAIN_GAP_MS).toBe(1000);
    useApp.getState().pushToast('x');
    useApp.getState().pushToast('x');
    expect(useApp.getState().toasts.filter((t) => t.text === 'x')).toHaveLength(1);
    useApp.getState().pushToast('boom', 'error');
    expect(useApp.getState().toasts.map((t) => t.text)).toEqual(['boom']);
  });

  it('reset clears the composer, the sheet and the toasts', () => {
    useApp.getState().setSnap(snapOf(position()));
    useApp.getState().openSheet({ k: 'log' });
    useApp.getState().pushToast('x');
    useApp.getState().reset();
    expect(useApp.getState()).toMatchObject({ composer: null, sheet: null, toasts: [] });
  });
});
