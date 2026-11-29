import { describe, expect, it } from 'vitest';
import { CASE } from '../content/case';
import { applyIntent, newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import { UK } from '../content/uk';
import { diffToasts } from './diff';

function started() {
  let s = newGame(CASE);
  for (const seat of [0, 1] as const) {
    const r = applyIntent(CASE, s, seat, { t: 'ready', on: true }, 1);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
  }
  return s;
}

describe('diffToasts', () => {
  it('is quiet for equal views and for a seat switch', () => {
    const s = started();
    expect(diffToasts(viewFor(CASE, s, 0), viewFor(CASE, s, 0))).toEqual([]);
    expect(diffToasts(viewFor(CASE, s, 0), viewFor(CASE, s, 1))).toEqual([]);
  });
  it('announces a node unlocked by the partner and a partner gift', () => {
    let s = started();
    const v0 = viewFor(CASE, s, 0);
    const v1 = viewFor(CASE, s, 1);
    // open the first unlocked-by-opening scout node until the partner gets something
    let changed = false;
    for (let guard = 0; guard < 30 && !changed; guard++) {
      const n = viewFor(CASE, s, 0).available.find((x) => !x.lock);
      if (!n) break;
      const r = applyIntent(CASE, s, 0, { t: 'open', node: n.id }, 2);
      if (!r.ok) break;
      s = r.state;
      changed = viewFor(CASE, s, 1).available.some((a) => a.fresh);
    }
    expect(changed).toBe(true);
    expect(diffToasts(v1, viewFor(CASE, s, 1)).some((t) => t.includes('Напарник щось знайшов'))).toBe(true);
    expect(diffToasts(v0, viewFor(CASE, s, 0))).toContain(UK.toastPartnerGotNew);
  });
  it('announces a hint', () => {
    const s = started();
    const r = applyIntent(CASE, s, 0, { t: 'hint' }, 3);
    if (!r.ok) throw new Error(r.error);
    expect(diffToasts(viewFor(CASE, s, 1), viewFor(CASE, r.state, 1))).toEqual([UK.toastHint]);
  });
});
