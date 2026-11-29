import { describe, expect, it } from 'vitest';
import { CASE } from '../content/case';
import { newGame } from './engine';
import { nextHint } from './hints';
import type { GameState } from '../shared/types';

const base = (): GameState => newGame(CASE);
const openAll = (s: GameState, ids: string[]): GameState => ({ ...s, opened: ids.map((id, i) => ({ id, seq: i, spentAfter: 0 })) });
const take = (s: GameState, n: number): GameState => {
  let cur = s;
  for (let i = 0; i < n; i++) {
    const h = nextHint(CASE, cur)!;
    cur = { ...cur, hints: [...cur.hints, { milestone: h.milestone, level: h.level }] };
  }
  return cur;
};

describe('nextHint', () => {
  it('starts with the first milestone, level 1, cost 3', () => {
    const h = nextHint(CASE, base())!;
    expect(h.milestone).toBe(CASE.milestones[0].id);
    expect(h.level).toBe(1);
    expect(h.cost).toBe(3);
    expect(h.text).toBe(CASE.milestones[0].hints[0]);
  });
  it('raises levels 1-3 with costs 3, 5, 8, then moves on', () => {
    const s = base();
    const levels = [1, 2, 3].map((n) => nextHint(CASE, take(s, n - 1))!);
    expect(levels.map((h) => [h.milestone, h.level, h.cost])).toEqual([0, 0, 0].map((_, i) => [CASE.milestones[0].id, i + 1, [3, 5, 8][i]]));
    expect(nextHint(CASE, take(s, 3))!.milestone).toBe(CASE.milestones[1].id);
    expect(nextHint(CASE, take(s, 3))!.level).toBe(1);
  });
  it('skips a done milestone', () => {
    const first = CASE.milestones[0];
    const s = openAll(base(), first.needs);
    expect(nextHint(CASE, s)!.milestone).toBe(CASE.milestones[1].id);
  });
  it('a milestone with a partial needs is not done', () => {
    const s = openAll(base(), CASE.milestones[0].needs.slice(1));
    expect(nextHint(CASE, s)!.milestone).toBe(CASE.milestones[0].id);
  });
  it('falls back to final, which is never done, and ends with null', () => {
    const everything = CASE.nodes.map((n) => n.id);
    const s = openAll(base(), everything);
    const last = CASE.milestones[CASE.milestones.length - 1];
    expect(last.id).toBe('final');
    expect(nextHint(CASE, s)!.milestone).toBe('final');
    expect(nextHint(CASE, take(s, 3))).toBeNull();
  });
  it('is null after every hint was taken', () => {
    expect(nextHint(CASE, take(base(), CASE.milestones.length * 3))).toBeNull();
  });
});
