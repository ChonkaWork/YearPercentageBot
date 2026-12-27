import { beforeEach, describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot';
import { RULES as R } from '../content/rules';
import { applyIntent, legalIntents, newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import { IDLE_SNAPSHOT, useApp } from '../state/store';
import type { Snapshot } from '../shared/session';
import type { GameState, Seat } from '../shared/types';
import { stepKey } from './tiling';
import { currentIndex, isComplete, markPlayed, onSnapshot, skipTiling } from './tilingControl';

const snapOf = (s: GameState, seat: Seat = 0): Snapshot => ({ ...IDLE_SNAPSHOT, status: 'game', mode: 'bot', code: null, seat, free: s.free, names: ['Оля', 'Гриць'], view: viewFor(R, s, seat) });
const toAct = (s: GameState): Seat => (s.phase === 'draft' ? s.turn : legalIntents(R, s, 0).length > 0 ? 0 : 1);

/** Plays picks until a round ends (the draft ends); returns the snapshots around the last pick. */
function toRoundEnd(free: boolean, seed: number): { before: Snapshot; after: Snapshot; state: GameState } {
  let s = newGame(R, seed, { free });
  for (let guard = 0; guard < 200; guard++) {
    const seat = toAct(s);
    const before = snapOf(s);
    const r = applyIntent(R, s, seat, chooseIntent(R, viewFor(R, s, seat), 'greedy'), 0);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
    if (before.view!.phase === 'draft' && (s.phase !== 'draft' || s.round !== before.view!.round)) return { before, after: snapOf(s), state: s };
  }
  throw new Error('no round end');
}

describe('tiling control', () => {
  beforeEach(() => {
    useApp.getState().reset();
    const m = new Map<string, string>();
    (globalThis as unknown as { sessionStorage: Storage }).sessionStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } } as Storage;
  });

  it('opens a playback when the draft ends and plays its steps in order, then is complete', () => {
    const { before, after } = toRoundEnd(false, 4);
    onSnapshot(before, after);
    const t = useApp.getState().tiling!;
    expect(t).not.toBeNull();
    expect(t.round).toBe(before.view!.round);
    expect(isComplete(t)).toBe(true);
    let n = 0;
    for (;;) {
      const cur = useApp.getState().tiling!;
      const i = currentIndex(cur);
      if (i < 0) break;
      markPlayed(stepKey(cur.script[i]));
      n++;
    }
    expect(n).toBeGreaterThan(2);
    expect(currentIndex(useApp.getState().tiling!)).toBe(-1);
  });

  it('skip marks everything played on the painted stove', () => {
    const { before, after } = toRoundEnd(false, 6);
    onSnapshot(before, after);
    skipTiling();
    expect(currentIndex(useApp.getState().tiling!)).toBe(-1);
  });

  it('plays only once for the same pick', () => {
    const { before, after } = toRoundEnd(false, 4);
    onSnapshot(before, after);
    useApp.getState().setTiling(null);
    onSnapshot(before, after);
    expect(useApp.getState().tiling).toBeNull();
  });

  it('on the free stove waits at the choice, skip stops there, and the script grows after a place', () => {
    const { before, after, state } = toRoundEnd(true, 3);
    expect(after.view!.phase).toBe('wall');
    onSnapshot(before, after);
    const t = useApp.getState().tiling!;
    expect(isComplete(t)).toBe(false);
    skipTiling();
    const cur = useApp.getState().tiling!;
    const i = currentIndex(cur);
    expect(cur.script[i].k).toBe('choose');
    // the player chooses: the next snapshot comes in, the playback is rebuilt with the same base and keeps what was played
    const req = viewFor(R, state, 0).toPlace[0];
    if (!req) throw new Error('seat 0 should be waiting');
    const r = applyIntent(R, state, 0, { t: 'place', row: req.row, col: req.cols[0] }, 0);
    if (!r.ok) throw new Error(r.error);
    const next = snapOf(r.state);
    onSnapshot(after, next);
    const grown = useApp.getState().tiling!;
    expect(grown.base).toBe(cur.base);
    expect(grown.played).toEqual(cur.played);
    expect(grown.script.some((s) => s.k === 'tile' && s.entry.auto === false)).toBe(true);
  });

  it('after a reload in the wall phase only the choice is shown', () => {
    const { after } = toRoundEnd(true, 3);
    useApp.getState().setSnap(after);
    onSnapshot({ ...IDLE_SNAPSHOT }, after);
    const t = useApp.getState().tiling!;
    expect(t.base).toBeNull();
    expect(t.script.map((s) => s.k)).toEqual(['board', 'choose']);
  });
});
