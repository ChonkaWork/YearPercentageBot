import { describe, expect, it } from 'vitest';
import { CASE } from '../content/case';
import type { GameState } from '../shared/types';
import { goldenDone, goldenState, finishSteps, run } from './testkit';
import { resultOf } from './score';

const wrongAll = Object.fromEntries(CASE.questions.map((q) => [q.id, q.options.find((o) => o.id !== q.answer)!.id]));
const withSpent = (s: GameState, spent: number): GameState => ({ ...s, spent });
const withHints = (s: GameState, n: number): GameState => ({ ...s, hints: Array.from({ length: n }, (_, i) => ({ milestone: 'scene', level: ([1, 2, 3] as const)[i] })) });

describe('resultOf', () => {
  it('perfect golden run = 100, 3 stars, no penalties', () => {
    const r = resultOf(CASE, goldenDone(CASE));
    expect(r).toMatchObject({ score: 100, stars: 3, dawnBonus: 10, hintPenalty: 0, overtimePenalty: 0, title: CASE.scoring.stars[0].title });
    expect(r.lines.every((l) => l.ok)).toBe(true);
    expect(r.missed.length).toBe(CASE.nodes.length - CASE.nodes.filter((n) => n.essential || n.auto).length);
  });
  it('missed lists exactly the unopened nodes', () => {
    const s = goldenDone(CASE);
    const opened = new Set(s.opened.map((o) => o.id));
    const expected = CASE.nodes.filter((n) => !opened.has(n.id)).map((n) => n.pin);
    expect(resultOf(CASE, s).missed.map((m) => m.pin)).toEqual(expected);
  });
  it('hint penalty sums the costs', () => {
    expect(resultOf(CASE, withHints(goldenDone(CASE), 3)).hintPenalty).toBe(16);
    expect(resultOf(CASE, withHints(goldenDone(CASE), 3)).score).toBe(84);
  });
  it('overtime: 2 per mark, capped at 20, and no dawn bonus', () => {
    const s = goldenDone(CASE);
    expect(resultOf(CASE, withSpent(s, 26)).dawnBonus).toBe(10);
    const r = resultOf(CASE, withSpent(s, 28));
    expect(r).toMatchObject({ dawnBonus: 0, overtimePenalty: 4, score: 86 });
    expect(resultOf(CASE, withSpent(s, 60)).overtimePenalty).toBe(20);
  });
  it('clamps to 0..100', () => {
    const bad = goldenDone(CASE, wrongAll);
    expect(resultOf(CASE, withHints(withSpent(bad, 60), 3)).score).toBe(0);
    const s = withHints(goldenDone(CASE), 0);
    expect(resultOf(CASE, s).score).toBeLessThanOrEqual(100);
  });
  it('a wrong «who» caps stars at one', () => {
    const answers = Object.fromEntries(CASE.questions.map((q) => [q.id, q.id === 'who' ? wrongAll.who : q.answer]));
    const r = resultOf(CASE, goldenDone(CASE, answers));
    expect(r.score).toBe(60);
    expect(r.stars).toBe(1);
    expect(r.title).toBe(CASE.scoring.stars[2].title);
  });
  it('all wrong gives zero stars', () => {
    const r = resultOf(CASE, goldenDone(CASE, wrongAll));
    expect(r).toMatchObject({ score: 10, stars: 0 });
  });
  it('minutes are wall clock rounded up', () => {
    const s = goldenState(CASE);
    const steps = finishSteps(CASE);
    const done = run(CASE, { ...s, startedAt: 0 }, steps, 0);
    const final = { ...done, startedAt: 0, finishedAt: 61_000 };
    expect(resultOf(CASE, final).minutes).toBe(2);
    expect(resultOf(CASE, { ...final, finishedAt: 120_000 }).minutes).toBe(2);
  });
  it('shows chosen and correct texts and explanations', () => {
    const r = resultOf(CASE, goldenDone(CASE, wrongAll));
    const who = r.lines.find((l) => l.q === 'who')!;
    expect(who.ok).toBe(false);
    expect(who.chosenText).not.toBe(who.correctText);
    expect(who.explain).toBeTruthy();
  });
});
