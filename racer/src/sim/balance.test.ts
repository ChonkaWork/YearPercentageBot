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
  it('skill 0.9 places 1-3 and race time is 95-190 s', () => {
    const rows: string[] = [];
    for (const t of TRACK_IDS) {
      const rs = SEEDS.map((s) => race(t, 0.9, s));
      rows.push(`${t.padEnd(13)} L=${getTrack(t).aiLevel.toFixed(3)} place ${places(rs)}  time ${rs.map((r) => (r.timeMs / 1000).toFixed(1)).join('/')}  avg ${rs[0].avgSpeed.toFixed(1)} m/s`);
      for (const r of rs) {
        expect.soft(r.place, `${t} skill 0.9`).toBeGreaterThanOrEqual(1);
        expect.soft(r.place, `${t} skill 0.9`).toBeLessThanOrEqual(3);
        expect(r.timeMs / 1000, `${t} race time`).toBeGreaterThanOrEqual(MIN_RACE_S);
        expect(r.timeMs / 1000, `${t} race time`).toBeLessThanOrEqual(MAX_RACE_S);
      }
    }
    console.log(`BALANCE skill 0.9 (seeds ${SEEDS.join(',')})\n${rows.join('\n')}`);
  }, 120000);

  it('skill 0.6: podium in region 1, top five in region 2, places 3-7 in regions 3-6', () => {
    const rows: string[] = [];
    for (const t of TRACK_IDS) {
      const rs = SEEDS.map((s) => race(t, 0.6, s));
      rows.push(`${t.padEnd(13)} place ${places(rs)}  time ${rs.map((r) => (r.timeMs / 1000).toFixed(1)).join('/')}`);
      const region = regionOf(t);
      for (const r of rs) {
        if (region === 1) expect.soft(r.place, `${t} casual`).toBeLessThanOrEqual(3);
        else if (region === 2) expect.soft(r.place, `${t} casual`).toBeLessThanOrEqual(5);
        else {
          // ochre-1 may reach 2nd now: the start-grid grace (no glow lost to rear-ending a slow launcher) helps a casual bot
          expect.soft(r.place, `${t} casual`).toBeGreaterThanOrEqual(t === 'ochre-1' ? 2 : 3);
          expect.soft(r.place, `${t} casual`).toBeLessThanOrEqual(7);
        }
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
      // the four rubber-banded cars are within 20 s of a good player, the whole field within 45 s
      expect(Math.abs(aiGapS(r, 0)), `${t} nearest AI`).toBeLessThan(10);
      expect(aiGapS(r, 3), `${t} 4th AI`).toBeLessThan(20);
      expect(worstAiGapS(r), `${t} last AI`).toBeLessThan(45);
      expect(worstAiGapS(r6), `${t} last AI (casual)`).toBeLessThan(45);
    }
    console.log(`BALANCE field spread (positive = AI behind the human at the line)\n${rows.join('\n')}`);
  }, 120000);
});
