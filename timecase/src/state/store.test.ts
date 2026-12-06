import { beforeEach, describe, expect, it } from 'vitest';
import { CASE } from '../content/case.ts';
import { applyIntent, newGame } from '../engine/engine.ts';
import { run, scriptedSteps } from '../engine/testkit.ts';
import { viewFor } from '../engine/view.ts';
import type { Snapshot } from '../shared/session.ts';
import type { GameState, Intent, Seat } from '../shared/types.ts';
import { clockModelOf } from './clockModel.ts';
import { IDLE_SNAPSHOT, setIntentSender, useApp } from './store.ts';

const snapOf = (s: GameState, seat: Seat): Snapshot => ({ ...IDLE_SNAPSHOT, status: 'game', seat, view: viewFor(CASE, s, seat) });
const started = (): GameState => run(CASE, newGame(CASE), scriptedSteps(CASE).slice(0, 2));
let sent: Intent[] = [];

beforeEach(() => {
  sent = [];
  setIntentSender((i) => { sent.push(i); });
  useApp.getState().reset();
  useApp.setState({ snap: IDLE_SNAPSHOT });
});

describe('ui state', () => {
  it('starts on the scene tab with nothing open', () => {
    const s = useApp.getState();
    expect(s.tab).toBe('scene');
    expect(s.node).toBeNull();
    expect(s.sheet).toBeNull();
    expect(s.clock).toEqual({ drawerOpen: false, backOpen: false, tilted: false, preview: null });
    expect(s.dots).toEqual({ clock: false, papers: false, notebook: false });
  });

  it('showNode sends `open` first for an available node, and just shows an opened one', () => {
    const g = started();
    useApp.setState({ snap: snapOf(g, 0) });
    useApp.getState().showNode('p_dial');
    expect(sent).toEqual([{ t: 'open', node: 'p_dial' }]);
    expect(useApp.getState().node).toBe('p_dial');
    sent = [];
    useApp.getState().closeNode();
    useApp.getState().showNode('p_intro');          // opened by the engine at the start
    expect(sent).toEqual([]);
    expect(useApp.getState().node).toBe('p_intro');
  });

  it('showNode ignores a node that is neither available nor opened (and the partner\'s)', () => {
    const g = started();
    useApp.setState({ snap: snapOf(g, 0) });
    useApp.getState().showNode('p_rosettes');       // needs sync
    useApp.getState().showNode('a_dial');           // the other time
    expect(sent).toEqual([]);
    expect(useApp.getState().node).toBeNull();
  });

  it('a tab clears its own dot; sheets open and close; closing the hands sheet drops the preview', () => {
    const st = useApp.getState();
    st.setDot('clock', true);
    st.setDot('papers', true);
    st.setTab('clock');
    expect(useApp.getState().dots).toEqual({ clock: false, papers: true, notebook: false });
    st.openSheet({ k: 'hands' });
    st.setClockUi({ preview: { h: 3, m: 15 } });
    expect(useApp.getState().sheet).toEqual({ k: 'hands' });
    st.closeSheet();
    expect(useApp.getState().sheet).toBeNull();
    expect(useApp.getState().clock.preview).toBeNull();
    st.openSheet({ k: 'spot', id: 'tray' });
    expect(useApp.getState().sheet).toEqual({ k: 'spot', id: 'tray' });
  });

  it('seenRev is kept across reset', () => {
    useApp.getState().setSeenRev('a_protocol', 'abc12345');
    useApp.getState().reset();
    expect(useApp.getState().seenRev.a_protocol).toBe('abc12345');
  });

  it('toasts: one waiting copy of a text, an error jumps the queue, at most three wait', () => {
    const st = useApp.getState();
    st.pushToast('a'); st.pushToast('a'); st.pushToast('b');
    expect(useApp.getState().toasts.map((t) => t.text)).toEqual(['a', 'b']);
    st.pushToast('c'); st.pushToast('d');
    expect(useApp.getState().toasts.map((t) => t.text)).toEqual(['b', 'c', 'd']);
    st.pushToast('boom', 'error');
    expect(useApp.getState().toasts.map((t) => t.text)).toEqual(['boom']);
    st.dismissToast(useApp.getState().toasts[0].id);
    expect(useApp.getState().toasts).toEqual([]);
  });
});

describe('clockModelOf', () => {
  it('builds the model of 5.1 from a view and the local ui state', () => {
    let g = started();
    const ui = { drawerOpen: true, backOpen: true, tilted: true, preview: { h: 5, m: 20 } };
    const past = clockModelOf(viewFor(CASE, g, 0), ui);
    expect(past).toMatchObject({ side: 'past', preview: { h: 5, m: 20 }, drawer: 'locked', drawerOpen: false, drawerItem: null, backOpen: false, tilted: false, bFlap: 'shut' });
    expect(past.signs).toEqual(CASE.clock.signs);
    const present = clockModelOf(viewFor(CASE, g, 1), ui);
    expect(present).toMatchObject({ side: 'present', preview: null, backOpen: true, tilted: true });
    expect(present.rosettes).toEqual([null, null, null, null]);
    g = run(CASE, g, [{ seat: 0, intent: { t: 'hands', h: 3, m: 0 } }, ...CASE.clock.order.map((i) => ({ seat: 0 as Seat, intent: { t: 'rosette', i } as Intent }))]);
    const open = clockModelOf(viewFor(CASE, g, 0), ui);
    expect(open).toMatchObject({ drawer: 'unlocked', drawerOpen: true, keyInDrawer: true });
    expect(applyIntent(CASE, g, 0, { t: 'stash', item: 'heart' }, 1).ok).toBe(true);
  });
});
