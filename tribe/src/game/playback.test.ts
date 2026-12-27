import { describe, expect, it } from 'vitest';
import { RULES } from '../content/cards';
import { applyEntry, type Shown } from '../engine/replay';
import { viewFor } from '../engine/view';
import type { GameView } from '../shared/types';
import { drawn, playbackOf, turnsWaiting, type Step } from './playback';
import { playGame, SEEDS } from './testGames';

const table = (t: Shown) => ({ row: t.row, tasks: t.tasks, camps: t.camps, deckLeft: t.deckLeft, gone: t.gone, lastRound: t.lastRound });

function run(shown: GameView, steps: Step[]): Shown {
  let t: Shown = shown;
  steps.forEach((s, i) => {
    t = applyEntry(t, s.entry);
    const d = drawn(t, s.entry, steps.slice(i + 1).map((x) => x.entry));
    expect(d.row.length, `${s.entry.k} overflows the path`).toBeLessThanOrEqual(RULES.rowMax);
  });
  return t;
}

describe('playback', () => {
  it('along 30 games the steps end on the new view, and the path never shows more than eight', () => {
    for (const seed of SEEDS) {
      for (const m of playGame(seed)) {
        const prev = viewFor(RULES, m.before, 0);
        const next = viewFor(RULES, m.after, 0);
        const steps = playbackOf(RULES, prev, next);
        expect(steps).not.toBeNull();
        expect(table(run(prev, steps!))).toEqual(table(next));
      }
    }
  });
  it('a phone that missed a frame still gets there, and sees at most the turns waiting', () => {
    const moves = playGame(4);
    const prev = viewFor(RULES, moves[6].before, 1);
    const next = viewFor(RULES, moves[8].after, 1);
    const steps = playbackOf(RULES, prev, next)!;
    expect(table(run(prev, steps))).toEqual(table(next));
    expect(turnsWaiting(steps)).toBeGreaterThanOrEqual(2);
  });
  it('null after a reload, for another game, and when nothing happened', () => {
    const moves = playGame(2);
    const v = viewFor(RULES, moves.at(-1)!.after, 0);
    expect(playbackOf(RULES, null, v)).toBeNull();
    expect(playbackOf(RULES, v, v)).toBeNull();
    expect(playbackOf(RULES, viewFor(RULES, moves[0].before, 0), v)).toBeNull();
    expect(playbackOf(RULES, { ...v, game: 1 }, v)).toBeNull();
  });
});
