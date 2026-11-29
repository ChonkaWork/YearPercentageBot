import { describe, expect, it } from 'vitest';
import { MAP_PAIRS } from '../content/maps';
import { ORDER_IDS } from '../engine';
import { buildReport, renderMarkdown } from './metrics';
import type { MatchResult } from './metrics';
import { playGame, runBatch } from './runner';

describe('sim smoke test (200 games)', () => {
  const strong = { level: 'strong' as const };
  const results = runBatch({ pairs: MAP_PAIRS, games: 200, seedBase: 1, botA: strong, botB: strong });
  const matches = (n: number, subject: 'strong' | 'greedy', other: 'greedy' | 'random'): MatchResult[] =>
    Array.from({ length: n }, (_, i) => ({ res: playGame(9000 + i, MAP_PAIRS[i % MAP_PAIRS.length], i % 2 === 1, { level: subject }, { level: other }), subject: 0 as const }));
  const report = buildReport({
    generated: '2000-01-01', commit: 'test', constants: { BEAM: 6 }, orderIds: ORDER_IDS, main: results, pairRuns: results,
    vsGreedy: matches(20, 'strong', 'greedy'), greedyVsRandom: matches(20, 'greedy', 'random'), variants: { noOrders: matches(20, 'strong', 'greedy') },
  });

  it('every game has sane scores', () => {
    expect(results).toHaveLength(200);
    for (const r of results) for (const s of r.scores) { expect(s).toBeGreaterThanOrEqual(0); expect(s).toBeLessThanOrEqual(200); }
  });

  it('the metrics object has every field of 4.5', () => {
    for (const k of ['generated', 'commit', 'games', 'constants', 'targets', 'pairs', 'faces', 'wand', 'orders', 'scores', 'variants']) expect(report).toHaveProperty(k);
    expect(report.targets.map((t) => t.id)).toEqual(Array.from({ length: 19 }, (_, i) => `B${i + 1}`));
    for (const t of report.targets) { expect(typeof t.pass).toBe('boolean'); expect(t.result.length).toBeGreaterThan(0); }
    expect(report.pairs).toHaveLength(MAP_PAIRS.length);
    for (const p of report.pairs) for (const k of ['pair', 'games', 'winShareA', 'meanA', 'meanB', 'sdA', 'sdB', 'looseA', 'looseB']) expect(p).toHaveProperty(k);
    expect(report.faces).toHaveLength(12);
    expect(report.orders).toHaveLength(ORDER_IDS.length);
    for (const k of ['mean', 'sd', 'p10', 'p50', 'p90', 'histogram', 'closeShare', 'tieShare']) expect(report.scores).toHaveProperty(k);
  });

  it('renders every section of the report', () => {
    const md = renderMarkdown(report);
    for (const h of ['# Balance report', '## Constants', '## Targets', '## Map pairs', '## Faces', '## Orders', '## Score distribution', '## Variants']) expect(md).toContain(h);
  });

  it('results are reproducible', () => {
    const again = runBatch({ pairs: MAP_PAIRS, games: 5, seedBase: 1, botA: strong, botB: strong });
    expect(again).toEqual(results.slice(0, 5));
  });
}, 120_000);
