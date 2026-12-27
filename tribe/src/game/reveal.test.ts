import { describe, expect, it } from 'vitest';
import { RULES, taskOf } from '../content/cards';
import { resultOf } from '../engine/engine';
import { scene, type Scene } from '../engine/testkit';
import { viewFor } from '../engine/view';
import type { GameView, TaskId } from '../shared/types';
import { REVEAL_MS, revealFrame, revealScript, type RevealEvent } from './reveal';

function done(o: Scene): GameView {
  const s = { ...scene(o), phase: 'done' as const, finishedAt: 60_000 };
  return { ...viewFor(RULES, s, 0), result: resultOf(RULES, s) };
}
const jobs = (events: RevealEvent[]) => events.flatMap((e) => (e.k === 'job' ? [`${e.seat}:${e.task}:${e.total}`] : []));
const kinds = (events: RevealEvent[]) => [...new Set(events.map((e) => e.k))];

describe('revealScript', () => {
  it('drops the jobs turn about, the one who moved first first', () => {
    const sc = revealScript(done({ opener: 1, done: [['t01', 't06', 't11'], ['t02']] }));
    expect(jobs(sc.events)).toEqual(['1:t02:3', '0:t01:3', '0:t06:8', '0:t11:15']);
    expect(sc.decidedBy).toBe('points');
    expect(sc.winner).toBe(0);
    expect(kinds(sc.events)).toEqual(['close', 'job', 'winner', 'table']);
    const at = sc.events.flatMap((e) => (e.k === 'job' ? [e.at] : []));
    expect(at).toEqual([1000, 1350, 1700, 2050]);
    const winner = sc.events.find((e) => e.k === 'winner')!;
    expect(winner.at).toBe(2050 + REVEAL_MS.job + REVEAL_MS.winner);
    expect(sc.ms).toBe(winner.at + REVEAL_MS.table);
  });

  it('says so when a fire has no job', () => {
    const sc = revealScript(done({ done: [['t03'], []] }));
    expect(sc.events.filter((e) => e.k === 'noTasks')).toEqual([{ at: 1000, k: 'noTasks', seat: 1 }]);
    expect(revealFrame(sc, 999).noTasks).toEqual([false, false]);
    expect(revealFrame(sc, 1000).noTasks).toEqual([false, true]);
  });

  it('breaks equal points by the people at the fires', () => {
    const sc = revealScript(done({ done: [['t01'], ['t02']], mine: ['p01'], theirs: ['p02', 'p03', 'p04'] }));
    expect(sc.decidedBy).toBe('people');
    expect(sc.winner).toBe(1);
    expect(kinds(sc.events)).toEqual(['close', 'job', 'tie', 'count', 'winner', 'table']);
    expect(sc.events.filter((e) => e.k === 'count')).toHaveLength(3);
    expect(revealFrame(sc, sc.ms).counted).toBe(3);
  });

  it('breaks equal points and people for the one who moved second', () => {
    const sc = revealScript(done({ opener: 0, mine: ['p01'], theirs: ['p02'] }));
    expect(sc.decidedBy).toBe('second');
    expect(sc.winner).toBe(1);
    expect(kinds(sc.events)).toEqual(['close', 'noTasks', 'tie', 'count', 'second', 'winner', 'table']);
    const second = sc.events.find((e) => e.k === 'second')!;
    expect(revealFrame(sc, second.at - 1).second).toBe(false);
    expect(revealFrame(sc, second.at).second).toBe(true);
    expect(revealFrame(sc, second.at).winner).toBe(false);
  });

  it('never lasts longer than about nine seconds', () => {
    const all = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `t${String(from + i).padStart(2, '0')}` as TaskId);
    const sc = revealScript(done({ done: [all(1, 10), all(11, 20)], mine: ['p01', 'p02', 'p03'] }));
    expect(sc.ms).toBeLessThanOrEqual(REVEAL_MS.max);
    expect(jobs(sc.events)).toHaveLength(20);
  });

  it('ends on the numbers of the result', () => {
    const v = done({ done: [['t15', 't01'], ['t16']] });
    const f = revealFrame(revealScript(v), 1e9);
    expect(f.score).toEqual([v.result!.scores[0].score, v.result!.scores[1].score]);
    expect(f.jobs[0].reduce((n, t) => n + taskOf(t).points, 0)).toBe(f.score[0]);
    expect(f.winner).toBe(true);
  });
});
