import { describe, expect, it } from 'vitest';
import { VARIANTS2 } from '../ai2';
import { buildReport, renderMarkdown } from './metrics';
import { FACE_KEYS, matchGame2, playGame2, STAGES } from './runner';
import type { MatchResult2 } from './runner';

const greedy = { level: 'greedy' as const };

describe('sim2 smoke (100 games)', () => {
  const main = Array.from({ length: 100 }, (_, i) => playGame2(1000 + i, greedy, greedy));
  const match = (n: number, seedBase: number, other: typeof greedy): MatchResult2[] =>
    Array.from({ length: n }, (_, i) => matchGame2(i, seedBase, greedy, other));
  const report = buildReport({
    generated: '2026-01-01', commit: 'test', noise: 0.6, beam: 24, constants: { SPECIALS_PER_GAME: 3 }, main,
    vsGreedy: match(20, 5000, greedy), greedyVsRandom: match(20, 6000, { level: 'random' } as never),
    variants: { noQuests: match(10, 7000, { level: 'greedy', w: VARIANTS2.noQuests } as never) },
  });

  it('plays 100 games with totals in -20..150 and stage totals that add up to the final total', () => {
    for (const r of main) {
      for (const s of r.seats) {
        expect(s.total).toBeGreaterThanOrEqual(-20);
        expect(s.total).toBeLessThanOrEqual(150);
        expect(s.stages).toHaveLength(STAGES.length);
        expect(s.stages[s.stages.length - 1]).toBe(s.total);
        expect(s.net + s.rail + s.road + s.railRibbon + s.roadRibbon + s.castle + s.quests - s.loose).toBe(s.total);
      }
      expect(r.faceRolled).toHaveLength(FACE_KEYS.length);
    }
  });

  it('the report object has every field of PLAN-V2 5.6 and the markdown has every section', () => {
    for (const k of ['generated', 'commit', 'games', 'constants', 'targets', 'categories', 'stages', 'specials', 'faces', 'quests', 'networks', 'scores', 'variants']) {
      expect(report).toHaveProperty(k);
    }
    expect(report.targets.map((t) => t.id)).toEqual(Array.from({ length: 27 }, (_, i) => `N${i + 1}`));
    expect(report.stages.map((s) => s.stage)).toEqual([...STAGES]);
    expect(report.networks).toHaveProperty('largestHistogram');
    expect(report.scores.histogram.length).toBeGreaterThan(0);
    const md = renderMarkdown(report);
    for (const h of ['# Balance report: Нічний рейс', '## Constants', '## Targets', '## Categories', '## Reveal stages', '## Specials', '## Dice', '## Quests',
      '## Networks and lines', '## Score distribution', '## Variants']) expect(md).toContain(h);
  });

  it('is deterministic', () => {
    expect(playGame2(77, greedy, greedy)).toEqual(playGame2(77, greedy, greedy));
  });
});
