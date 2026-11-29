import { describe, expect, it } from 'vitest';
import { passesStage, summarisePaired, toPairStats } from '../content/fairness';
import type { PairedGame } from '../content/fairness';
import { mapRuleViolations } from '../content/mapgen';
import { MAP_PAIRS } from '../content/maps';
import { newGame, rollRound } from '../engine';
import type { MapDef, MapPair, PlaceId } from '../shared/types';
import { playPaired } from './runner';

const PLACE_LIST: PlaceId[] = ['hogwarts', 'hogsmeade', 'diagon', 'burrow', 'hagrid', 'shack', 'godric', 'gringotts'];

/** Map from sparse chars: stations are the r/g/b/y letters in the order of their cells. */
function mapFrom(id: string, chars: Record<number, string>): MapDef {
  const cells: string[] = new Array(49).fill('.');
  for (const [c, ch] of Object.entries(chars)) cells[Number(c)] = ch;
  const rows: string[] = [];
  for (let y = 0; y < 7; y++) rows.push(cells.slice(y * 7, y * 7 + 7).join(''));
  const stationCells = cells.map((ch, i) => ('rgby'.includes(ch) ? i : -1)).filter((i) => i >= 0);
  return {
    id, rows, depot: cells.indexOf('D'),
    stations: stationCells.map((cell, i) => ({ cell, color: cells[cell] as 'r' | 'g' | 'b' | 'y', place: PLACE_LIST[i] })),
  };
}

const paired = (pair: MapPair, bot: 'greedy' | 'strong', n: number, seed0 = 1): PairedGame[] =>
  Array.from({ length: n }, (_, i) => {
    const { a, res } = playPaired(seed0 + i, pair, { level: bot });
    const sa = res.swap ? 1 : 0, sb = res.swap ? 0 : 1;
    return { seed: seed0 + i, a, scoreA: res.scores[sa], scoreB: res.scores[sb], looseA: res.looseEnds[sa], looseB: res.looseEnds[sb], skippedA: res.skipped[sa], skippedB: res.skipped[sb] };
  });

describe('fairness filter', () => {
  it('a pair made of one map twice has a win share of 50% +/- 4 over 300 greedy games', () => {
    const m = MAP_PAIRS[0].a;
    const pair: MapPair = { id: 'same', a: { ...m, id: 'sa' }, b: { ...m, id: 'sb' } };
    const s = summarisePaired(paired(pair, 'greedy', 300));
    expect(Math.abs(s.winShareA - 0.5)).toBeLessThanOrEqual(0.04);
    expect(passesStage(1, s)).toBe(true);
  }, 60_000);

  it('an obviously unfair pair is rejected at stage 1', () => {
    // easy: every colour pair 4 apart with both stations close to the depot; hard: pairs 9 apart in the far corners
    const easy = mapFrom('easy', { 24: 'D', 10: 'r', 26: 'r', 38: 'g', 22: 'g', 12: 'b', 40: 'b', 2: 'y', 30: 'y' });
    const hard = mapFrom('hard', { 24: 'D', 0: 'r', 48: 'r', 6: 'g', 42: 'g', 2: 'b', 44: 'b', 14: 'y', 34: 'y' });
    const pair: MapPair = { id: 'unfair', a: easy, b: hard };
    const s = summarisePaired(paired(pair, 'greedy', 300));
    expect(passesStage(1, s)).toBe(false);
    expect(s.winShareA).toBeGreaterThan(0.56);
  }, 60_000);

  it('both seats get identical dice: one seed, one dice object', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const g = newGame({ seed, pair: MAP_PAIRS[0], swap: false });
      const h = newGame({ seed, pair: MAP_PAIRS[0], swap: true });
      expect(g.dice).toEqual(h.dice);
      for (let r = 1; r <= 7; r++) expect(rollRound(seed, r)).toEqual(rollRound(seed, r));
      expect(g.maps[0]).toBe(h.maps[1]);
    }
  });

  it('stage thresholds follow the table of 3.3', () => {
    const base = { games: 1200, winShareA: 0.5, meanA: 60, meanB: 60, sdA: 15, sdB: 15, sdRatio: 1, looseA: 5, looseB: 5, skippedA: 0.1, skippedB: 0.1 };
    expect(passesStage(3, base)).toBe(true);
    expect(passesStage(3, { ...base, winShareA: 0.53 })).toBe(false);
    expect(passesStage(3, { ...base, meanA: 62 })).toBe(false);
    expect(passesStage(3, { ...base, sdRatio: 1.2 })).toBe(false);
    expect(passesStage(3, { ...base, looseA: 6.5 })).toBe(false);
    expect(passesStage(3, { ...base, skippedA: 0.6 })).toBe(false);
    expect(passesStage(2, { ...base, winShareA: 0.55 })).toBe(true);
    expect(passesStage(2, { ...base, winShareA: 0.56 })).toBe(false);
    expect(passesStage(1, { ...base, winShareA: 0.44 })).toBe(true);
    expect(passesStage(1, { ...base, meanA: 63 })).toBe(false);
    expect(toPairStats(base)).toEqual({ games: 1200, winShareA: 0.5, meanA: 60, meanB: 60, sdA: 15, sdB: 15 });
  });
});

describe('shipped map pairs', () => {
  it('has 12 pairs (8x8: 5 passed the strict filter, 7 are the closest candidates, see docs/DEVIATIONS.md)', () => {
    expect(MAP_PAIRS.length).toBe(12);
  });
  it('every pair satisfies 3.1, has stage-3 stats and a sane greedy re-run', () => {
    for (const p of MAP_PAIRS) {
      expect(mapRuleViolations(p.a), `${p.id}a`).toEqual([]);
      expect(mapRuleViolations(p.b), `${p.id}b`).toEqual([]);
      expect(p.a.id).toBe(`${p.id}a`);
      expect(p.b.id).toBe(`${p.id}b`);
      expect(p.stats, p.id).toBeDefined();
      expect(p.stats!.games).toBeGreaterThanOrEqual(1200);
      expect(p.stats!.winShareA).toBeGreaterThanOrEqual(0.47);   // 8x8 set: band 47-53% (SE with 2400 games is about 1%)
      expect(p.stats!.winShareA).toBeLessThanOrEqual(0.53);
      const s = summarisePaired(paired(p, 'greedy', 100, 5000));
      expect(s.winShareA, `${p.id} greedy re-run`).toBeGreaterThanOrEqual(0.35);   // 100 games: SE 5%, so 0.35-0.65 is +-3 SE (was 0.38-0.62 with 7x7 pairs)
      expect(s.winShareA, `${p.id} greedy re-run`).toBeLessThanOrEqual(0.65);
    }
  }, 120_000);
});
