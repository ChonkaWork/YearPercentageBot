import { beforeEach, describe, expect, it } from 'vitest';
import { IDLE_SNAPSHOT, useApp } from './store';

describe('store', () => {
  beforeEach(() => useApp.getState().reset());

  it('starts idle with both workstream blocks at their initial values', () => {
    const s = useApp.getState();
    expect(s.snap).toEqual(IDLE_SNAPSHOT);
    expect([s.sel, s.sheet, s.seenSeq, s.play, s.tip]).toEqual([null, null, {}, null, null]);
  });

  it('reset() clears the shell and every block, but keeps the hints', () => {
    const s = useApp.getState();
    s.openShellSheet('howto');
    s.pushToast('x');
    s.setSel({ kind: 'call', role: 'r1', task: null });
    s.setSheet('log');
    s.setSeenSeq(0, 5);
    s.setTip('call');
    s.setPlay({} as never);
    s.setHints({ off: true, seen: ['call'] });
    s.reset();
    const t = useApp.getState();
    expect([t.shellSheet, t.toasts, t.sel, t.sheet, t.seenSeq, t.play, t.tip]).toEqual([null, [], null, null, {}, null, null]);
    expect(t.hints).toEqual({ off: true, seen: ['call'] });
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
