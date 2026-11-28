// Co-op balance (PLAN 1.9): a pair of good bots (skill 0.9) usually gets a team place of 1-2, and the tandem bonus
// (both humans top 4) is achievable but not guaranteed (a casual pair, skill 0.6, misses it more often than not).
import { describe, expect, it } from 'vitest';
import { getTrack } from '../content';
import type { TrackId } from '../shared/types';
import { CoopRig, outcomeOf } from './coopRig';

// one track per region, full authored laps
const TRACKS: TrackId[] = ['saltglass-2', 'pinewake-2', 'ochre-2', 'neonhaven-2', 'frostfell-3', 'afterglow-3'];
const SEEDS = [11, 21, 31];

async function coopRace(track: TrackId, seed: number, skill: number): Promise<{ team: number; tandem: boolean }> {
  const rig = new CoopRig({ seed, skill });
  const car = getTrack(track).recommendedCar;
  const host = rig.addStack('host', 'HOSTY', car);
  const guest = rig.addStack('guest', 'GUESTY', car);
  await rig.pair(host, guest, track);
  expect(await rig.start(host, guest)).toBe(true);
  expect(await rig.until(() => host.results.length === 1 && guest.results.length === 1, 240000)).toBe(true);
  const o = outcomeOf(host);
  return { team: o.teamPlace, tandem: o.tandem };
}

describe('co-op balance', () => {
  it('good pair: team place 1-2 in at least 80 % of races (never worse than 4), tandem usually but not always', async () => {
    const rows: string[] = [];
    const res: { team: number; tandem: boolean }[] = [];
    for (const t of TRACKS) {
      const rs: { team: number; tandem: boolean }[] = [];
      for (const s of SEEDS) rs.push(await coopRace(t, s, 0.9));
      res.push(...rs);
      rows.push(`${t.padEnd(13)} team ${rs.map((r) => r.team).join('/')} tandem ${rs.map((r) => (r.tandem ? 'Y' : 'n')).join('')}`);
    }
    console.log(`COOP BALANCE skill 0.9\n${rows.join('\n')}`);
    for (const r of res) expect(r.team).toBeLessThanOrEqual(4);
    expect(res.filter((r) => r.team <= 2).length / res.length).toBeGreaterThanOrEqual(0.8);
    expect(res.filter((r) => r.tandem).length / res.length).toBeGreaterThanOrEqual(0.5);
  }, 120000);

  it('casual pair: the tandem bonus is not guaranteed', async () => {
    const rows: string[] = [];
    let tandems = 0;
    let n = 0;
    for (const t of TRACKS) {
      const rs: { team: number; tandem: boolean }[] = [];
      for (const s of SEEDS) rs.push(await coopRace(t, s, 0.6));
      for (const r of rs) {
        n++;
        if (r.tandem) tandems++;
      }
      rows.push(`${t.padEnd(13)} team ${rs.map((r) => r.team).join('/')} tandem ${rs.map((r) => (r.tandem ? 'Y' : 'n')).join('')}`);
    }
    console.log(`COOP BALANCE skill 0.6\n${rows.join('\n')}`);
    expect(tandems).toBeGreaterThan(0);
    expect(tandems).toBeLessThan(n);
  }, 120000);
});
