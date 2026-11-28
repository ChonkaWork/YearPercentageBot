// WS10 task 4 (PLAN 5.11): the balance sim. Full solo races, headless, for every track.
// skill 0.9 stands for a good player and 0.6 for a casual one (botInput, ai/bot.ts).
import { describe, expect, it } from 'vitest';
import { getTrack } from '../content';
import { TRACK_IDS } from '../shared/constants';
import type { CarId, TrackId } from '../shared/types';
import { carTiersBelow, runSolo, type SoloResult } from './soloRig';

const SEEDS = [1, 2, 3, 4];
const LOW_SEEDS = [1, 2, 3];
const MIN_RACE_S = 95;
const MAX_RACE_S = 190;

const memo = new Map<string, SoloResult>();
function race(t: TrackId, skill: number, seed: number, car?: CarId): SoloResult {
  const key = `${t}|${skill}|${seed}|${car ?? ''}`;
  let r = memo.get(key);
  if (!r) {
    r = runSolo(t, skill, seed, car);
    memo.set(key, r);
  }
  return r;
}

const regionOf = (t: TrackId): number => Math.floor(TRACK_IDS.indexOf(t) / 3) + 1;
const places = (rs: SoloResult[]): string => rs.map((r) => r.place).join('/');

/** Seconds the slowest AI car was behind the human when the human crossed the line (rail AI that never finished). */
function worstAiGapS(r: SoloResult): number {
  return Math.max(...r.aiBehindM) / r.avgSpeed;
}
/** Seconds the n-th nearest AI car was behind the human at that moment (negative: ahead). */
function aiGapS(r: SoloResult, n: number): number {
  return r.aiBehindM.slice().sort((a, b) => a - b)[n] / r.avgSpeed;
}

describe('balance sim (all 18 tracks, recommended car)', () => {
  it('skill 0.9: region 1 usually wins by a few seconds, regions 2-6 place 1-4 with a median near P2, race time 95-190 s', () => {
    const rows: string[] = [];
    const later: number[] = [];
    let r1Wins = 0;
    let r1Total = 0;
    for (const t of TRACK_IDS) {
      const rs = SEEDS.map((s) => race(t, 0.9, s));
      rows.push(`${t.padEnd(13)} L=${getTrack(t).aiLevel.toFixed(3)} place ${places(rs)}  gap ${rs.map((r) => aiGapS(r, 0).toFixed(1)).join('/')} s  time ${rs.map((r) => (r.timeMs / 1000).toFixed(1)).join('/')}`);
      const region = regionOf(t);
      for (const r of rs) {
        if (region === 1) {
          r1Total++;
          if (r.place === 1) {
            r1Wins++;
            // a win is by a few seconds, not a landslide
            expect.soft(aiGapS(r, 0), `${t} winning margin`).toBeLessThan(5);
          }
          expect.soft(r.place, `${t} skill 0.9`).toBeLessThanOrEqual(2);
        } else {
          later.push(r.place);
          expect.soft(r.place, `${t} skill 0.9`).toBeGreaterThanOrEqual(1);
          expect.soft(r.place, `${t} skill 0.9`).toBeLessThanOrEqual(4);
        }
        expect(r.timeMs / 1000, `${t} race time`).toBeGreaterThanOrEqual(MIN_RACE_S);
        expect(r.timeMs / 1000, `${t} race time`).toBeLessThanOrEqual(MAX_RACE_S);
      }
    }
    later.sort((a, b) => a - b);
    const median = later[later.length >> 1];
    const winShare = later.filter((p) => p === 1).length / later.length;
    rows.push(`region 1 wins ${r1Wins}/${r1Total}; regions 2-6 median P${median}, win share ${(winShare * 100).toFixed(0)} %`);
    expect(r1Wins / r1Total, 'region 1 usually wins').toBeGreaterThanOrEqual(0.75);
    expect(median, 'regions 2-6 median place').toBeGreaterThanOrEqual(2);
    expect(median, 'regions 2-6 median place').toBeLessThanOrEqual(3);
    expect(winShare, 'P1 is not automatic in regions 2-6').toBeLessThanOrEqual(0.5);
    console.log(`BALANCE skill 0.9 (seeds ${SEEDS.join(',')})\n${rows.join('\n')}`);
  }, 120000);

  it('skill 0.6: P2-P5 in region 1, P4-P7 in regions 2-6', () => {
    const rows: string[] = [];
    for (const t of TRACK_IDS) {
      const rs = SEEDS.map((s) => race(t, 0.6, s));
      rows.push(`${t.padEnd(13)} place ${places(rs)}  time ${rs.map((r) => (r.timeMs / 1000).toFixed(1)).join('/')}`);
      const region = regionOf(t);
      for (const r of rs) {
        expect.soft(r.place, `${t} casual`).toBeGreaterThanOrEqual(region === 1 ? 2 : 4);
        expect.soft(r.place, `${t} casual`).toBeLessThanOrEqual(region === 1 ? 5 : 7);
        expect(r.timeMs / 1000, `${t} race time`).toBeGreaterThanOrEqual(MIN_RACE_S);
        expect(r.timeMs / 1000, `${t} race time`).toBeLessThanOrEqual(MAX_RACE_S);
      }
    }
    console.log(`BALANCE skill 0.6 (seeds ${SEEDS.join(',')})\n${rows.join('\n')}`);
  }, 120000);

  it('a car two tiers below the recommended one does not win at skill 0.9', () => {
    const rows: string[] = [];
    let checked = 0;
    for (const t of TRACK_IDS) {
      const low = carTiersBelow(t, 2);
      if (!low) continue;
      const rs = LOW_SEEDS.map((s) => race(t, 0.9, s, low));
      rows.push(`${t.padEnd(13)} ${low.padEnd(8)} place ${places(rs)}`);
      for (const r of rs) expect.soft(r.place, `${t} with ${low}`).toBeGreaterThanOrEqual(2);
      checked++;
    }
    expect(checked).toBe(11);
    console.log(`BALANCE two tiers below, skill 0.9\n${rows.join('\n')}`);
  }, 120000);

  it('the field stays together: AI cars finish near the player, not minutes behind', () => {
    const rows: string[] = [];
    for (const t of TRACK_IDS) {
      const r = race(t, 0.9, 1);
      const r6 = race(t, 0.6, 1);
      rows.push(
        `${t.padEnd(13)} .9: nearest AI ${aiGapS(r, 0).toFixed(1)} s, 4th ${aiGapS(r, 3).toFixed(1)} s, last ${worstAiGapS(r).toFixed(1)} s | .6: nearest ${aiGapS(r6, 0).toFixed(1)} s, last ${worstAiGapS(r6).toFixed(1)} s`,
      );
      // nearest AI within about 3 s of a good player, the last AI within about 12 s
      expect(Math.abs(aiGapS(r, 0)), `${t} nearest AI`).toBeLessThan(3.5);
      expect(aiGapS(r, 3), `${t} 4th AI`).toBeLessThan(10);
      expect(worstAiGapS(r), `${t} last AI`).toBeLessThan(13);
      expect(worstAiGapS(r6), `${t} last AI (casual)`).toBeLessThan(20);
    }
    console.log(`BALANCE field spread (positive = AI behind the human at the line)\n${rows.join('\n')}`);
  }, 120000);
});
