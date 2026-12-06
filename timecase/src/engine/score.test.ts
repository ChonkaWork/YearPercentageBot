import { describe, expect, it } from 'vitest';
import { CASE } from '../content/case.ts';
import type { GameState, Intent, Seat } from '../shared/types.ts';
import { applyIntent, newGame } from './engine.ts';
import { nextLabCost, resultOf } from './score.ts';
import { run, scriptedSteps, type Step } from './testkit.ts';

const ANS = Object.fromEntries(CASE.questions.map((q) => [q.id, q.answer]));
const upToFinal = (): GameState => run(CASE, newGame(CASE), scriptedSteps(CASE).filter((x) => !['final', 'answer', 'lock'].includes(x.intent.t)));
/** Plays the scripted game with `early` steps inserted right after the first hands move and `late` ones before the final votes. */
function finish(early: Step[], answers: Record<string, string>, late: Step[] = []): GameState {
  const steps = scriptedSteps(CASE);
  const play = steps.filter((x) => !['final', 'answer', 'lock'].includes(x.intent.t));
  const at = play.findIndex((x) => x.intent.t === 'hands') + 1;
  return run(CASE, newGame(CASE), [
    ...play.slice(0, at), ...early, ...play.slice(at), ...late,
    { seat: 0, intent: { t: 'final', on: true } }, { seat: 1, intent: { t: 'final', on: true } },
    ...CASE.questions.map((q): Step => ({ seat: 1, intent: { t: 'answer', q: q.id, option: answers[q.id] } })),
    { seat: 0, intent: { t: 'lock', on: true } }, { seat: 1, intent: { t: 'lock', on: true } },
  ], 5_000_000);
}
const step = (seat: Seat, intent: Intent): Step => ({ seat, intent });

describe('score', () => {
  it('the scripted game scores 100, three stars, the opened nodes are not missed', () => {
    const r = resultOf(CASE, finish([], ANS));
    expect(r.score).toBe(100);
    expect(r.stars).toBe(3);
    expect(r.title).toBe(CASE.scoring.stars[0].title);
    expect(r.hintPenalty + r.wrongPenalty + r.labPenalty).toBe(0);
    expect(r.lines.every((l) => l.ok)).toBe(true);
    expect(r.lines.reduce((a, l) => a + l.points, 0)).toBe(100);
    expect(r.missed.map((m) => m.title).sort()).toEqual(['a_card1178', 'a_lab_mint', 'a_lab_valer'].map((id) => CASE.nodes.find((n) => n.id === id)!.title).sort());
    expect(r.minutes).toBeGreaterThan(0);
  });

  it('base is the sum of points of correct answers; stars follow the thresholds', () => {
    const wrong = { ...ANS, why: CASE.questions.find((q) => q.id === 'why')!.options.find((o) => o.id !== ANS.why)!.id };
    const r = resultOf(CASE, finish([], wrong));
    expect(r.score).toBe(100 - CASE.questions.find((q) => q.id === 'why')!.points);
    expect(r.stars).toBe(2);
    expect(r.lines.find((l) => l.q === 'why')).toMatchObject({ ok: false, points: 0 });
  });

  it('a wrong «who» caps the stars at one', () => {
    const q = CASE.questions.find((x) => x.id === 'who')!;
    const r = resultOf(CASE, finish([], { ...ANS, who: q.options.find((o) => o.id !== q.answer)!.id }));
    expect(r.score).toBe(60);
    expect(r.stars).toBe(1);
  });

  it('hints cost 3, 5, 8; wrong codes and rosette sequences cost 1 each up to 8; analyses after the first cost 2 up to 4', () => {
    const hints = [step(0, { t: 'hint' }), step(1, { t: 'hint' }), step(0, { t: 'hint' })];
    expect(resultOf(CASE, finish(hints, ANS)).hintPenalty).toBe(3 + 5 + 8);
    expect(resultOf(CASE, finish(hints, ANS)).score).toBe(100 - 16);
    const codes = ['0001', '0002', '0003', '0004', '0005', '0006', '0007', '0008', '0009', '0010'].map((code) => step(1, { t: 'index', code }));
    expect(resultOf(CASE, finish(codes.slice(0, 3), ANS)).wrongPenalty).toBe(3);
    const many = resultOf(CASE, finish(codes, ANS));
    expect(many.wrongPenalty).toBe(8);
    expect(many.score).toBe(92);
    const bad = [0, 1, 2, 3].map((i) => step(0, { t: 'rosette', i }));
    const s = finish(bad, ANS);
    expect(s.wrongSeq).toBe(1);
    expect(resultOf(CASE, s).wrongPenalty).toBe(1);
    expect(resultOf(CASE, finish([...codes.slice(0, 2), ...bad], ANS)).wrongPenalty).toBe(3);
  });

  it('labs: first free, each later 2, at most 4; nextLabCost follows', () => {
    // the scripted game analyses the heart drops; add the other two bottles through the past
    const extra = [step(0, { t: 'stash', item: 'valer' }), step(1, { t: 'lab' }), step(0, { t: 'stash', item: 'mint' }), step(1, { t: 'lab' }), step(0, { t: 'stash', item: 'heart' })];
    const s = finish([], ANS, extra);
    expect(s.labs).toEqual(['heart', 'valer', 'mint']);
    expect(resultOf(CASE, s).labPenalty).toBe(4);
    expect(resultOf(CASE, s).score).toBe(96);
    const g = upToFinal();
    expect(nextLabCost(CASE, newGame(CASE))).toBe(0);
    expect(nextLabCost(CASE, { ...g, labs: ['heart'] })).toBe(2);
    expect(nextLabCost(CASE, { ...g, labs: ['heart', 'valer'] })).toBe(2);
    expect(nextLabCost(CASE, { ...g, labs: ['heart', 'valer', 'mint'] })).toBe(0);
  });

  it('the score is clamped to 0..100', () => {
    const everyWrong = Object.fromEntries(CASE.questions.map((q) => [q.id, q.options.find((o) => o.id !== q.answer)!.id]));
    const hints = Array.from({ length: 12 }, (_, i) => step((i % 2) as Seat, { t: 'hint' }));
    const r = resultOf(CASE, finish(hints, everyWrong));
    expect(r.score).toBe(0);
    expect(r.stars).toBe(0);
    expect(applyIntent(CASE, newGame(CASE), 0, { t: 'swap' }, 0).ok).toBe(true);
  });
});
