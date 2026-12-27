import { beforeEach, describe, expect, it } from 'vitest';
import { IDLE_SNAPSHOT, useApp } from './store';

describe('store', () => {
  beforeEach(() => useApp.getState().reset());

  it('starts idle with every stream block at its initial values', () => {
    const s = useApp.getState();
    expect(s.snap).toEqual(IDLE_SNAPSHOT);
    expect([s.sel, s.sheet, s.seenSeq]).toEqual([null, null, {}]);
    expect([s.tiling, s.placePick, s.revealed]).toEqual([null, null, null]);
    expect(s.tip).toBeNull();
  });

  it('reset() clears the shell and every block', () => {
    const s = useApp.getState();
    s.openShellSheet('howto');
    s.pushToast('x');
    s.setSel({ from: 0, color: 'green', to: null });
    s.setSheet('log');
    s.setSeenSeq(0, 5);
    s.setTiling({} as never);
    s.setPlacePick({ row: 1, col: 2 });
    s.setRevealed(0);
    s.setTip('firstPick');
    s.reset();
    const t = useApp.getState();
    expect([t.shellSheet, t.toasts, t.sel, t.sheet, t.seenSeq, t.tiling, t.placePick, t.revealed, t.tip]).toEqual([null, [], null, null, {}, null, null, null, null]);
  });

  it('queues toasts: a repeat is dropped, an error jumps the queue', () => {
    const s = useApp.getState();
    s.pushToast('a');
    s.pushToast('a');
    s.pushToast('b');
    expect(useApp.getState().toasts.map((t) => t.text)).toEqual(['a', 'b']);
    s.pushToast('e', 'error');
    expect(useApp.getState().toasts.map((t) => t.text)).toEqual(['e']);
  });
});
