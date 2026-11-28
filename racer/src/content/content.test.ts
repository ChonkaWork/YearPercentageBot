import { describe, expect, it } from 'vitest';
import { CAR_IDS, DT, LANE_X, OFFROAD_X, REF_SPEED, SEG_LEN, TRACK_IDS, WALL_X, WEATHER_GRIP } from '../shared/constants';
import { buildTrack, curveAt, maxCurveAhead } from '../shared/track';
import type { FinalRow, Profile, TrackId } from '../shared/types';
import {
  CARS,
  PAINTS,
  REGIONS,
  TRACKS,
  TRACK_TARGETS,
  computeOutcome,
  getCar,
  getRegion,
  getTrack,
  isCarUnlocked,
  isPaintUnlocked,
  isRegionUnlocked,
  isTrackUnlocked,
  newUnlocks,
  starsForPlace,
  totalBadges,
  totalStars,
  trackFromMask,
  unlockedTrackMask,
} from './index';

type Results = Profile['results'];
const res = (stars: Partial<Record<TrackId, number>>, badges: TrackId[] = []): Results => {
  const out: Results = {};
  for (const [k, v] of Object.entries(stars)) {
    const id = k as TrackId;
    out[id] = { stars: v as number, badge: badges.includes(id), bestPlace: 1, bestTimeMs: 1, bestLapMs: 1, coop: false };
  }
  return out;
};
const starsOf = (n: number): Results => {
  // spread n stars over the tracks, 3 each
  const o: Partial<Record<TrackId, number>> = {};
  let left = n;
  for (const id of TRACK_IDS) {
    const v = Math.min(3, left);
    if (v > 0) o[id] = v;
    left -= v;
  }
  return res(o);
};

describe('data tables', () => {
  it('has 18 tracks in TRACK_IDS order, 6 regions, 10 cars, 10 paints', () => {
    expect(TRACKS.map((t) => t.id)).toEqual([...TRACK_IDS]);
    expect(REGIONS).toHaveLength(6);
    expect(CARS.map((c) => c.id)).toEqual([...CAR_IDS]);
    expect(PAINTS).toHaveLength(10);
    expect(PAINTS[9].hex2).toBeTruthy();
  });
  it('recommended cars exist; regions list their tracks', () => {
    for (const t of TRACKS) expect(CARS.some((c) => c.id === t.recommendedCar)).toBe(true);
    for (const r of REGIONS) {
      expect(r.tracks).toHaveLength(3);
      for (const id of r.tracks) expect(getTrack(id).region).toBe(r.id);
    }
    expect(getRegion('ochre').unlockStars).toBe(10);
    expect(getCar('halcyon').unlockStars).toBe(42);
  });
  it('region unlock thresholds and car thresholds follow the plan', () => {
    expect(REGIONS.map((r) => r.unlockStars)).toEqual([0, 4, 10, 17, 25, 34]);
    // garage order: ember, tidewing, daydream (co-op), sundowner, bruin, ironbark, sable, voltaic, halcyon, skylance
    expect(CARS.map((c) => c.unlockStars)).toEqual([0, 6, 0, 10, 14, 20, 23, 32, 42, 50]);
    expect(CARS.map((c) => c.id)).toEqual(['ember', 'tidewing', 'daydream', 'sundowner', 'bruin', 'ironbark', 'sable', 'voltaic', 'halcyon', 'skylance']);
    expect(CARS.map((c) => c.tier)).toEqual([0, 1, 1, 1, 2, 3, 3, 4, 5, 5]);
    expect(CARS.filter((c) => c.unlockCoopTracks !== undefined).map((c) => [c.id, c.unlockCoopTracks])).toEqual([['daydream', 2]]);
  });
  it('the four archetype cars carry the specified stats', () => {
    const pick = (id: string) => CARS.find((c) => c.id === id)!;
    expect(pick('sundowner')).toMatchObject({ shape: 'roadster', topSpeed: 69, accel: 11, grip: 0.92, boost: 0.22, tier: 1 });
    expect(pick('ironbark')).toMatchObject({ shape: 'brute', topSpeed: 73, accel: 11.5, grip: 0.86, boost: 0.28, tier: 3 });
    expect(pick('daydream')).toMatchObject({ shape: 'van', topSpeed: 63, accel: 10, grip: 0.95, boost: 0.32, tier: 1 });
    expect(pick('skylance')).toMatchObject({ shape: 'formula', topSpeed: 82, accel: 16.5, grip: 1.3, boost: 0.12, tier: 5 });
  });
});

describe.each(TRACKS)('track $id', (def) => {
  const tg = TRACK_TARGETS[def.id];
  const total = def.sections.reduce((a, s) => a + s.len, 0);
  it('meets the authoring rules', () => {
    expect(def.sections.length).toBeGreaterThanOrEqual(10);
    expect(def.sections.length).toBeLessThanOrEqual(20);
    expect(Math.abs(total - tg.segs) / tg.segs).toBeLessThanOrEqual(0.02);
    expect(def.sections.reduce((a, s) => a + s.dy, 0)).toBe(0);
    expect(def.blurb.length).toBeLessThanOrEqual(60);
    expect(def.blurb.length).toBeGreaterThan(0);
    for (const s of def.sections) {
      expect(s.len).toBeGreaterThanOrEqual(4);
      expect(Math.abs(s.curve)).toBeLessThanOrEqual(def.maxCurve);
    }
    // the table's maxCurve is actually reached (prism corner)
    expect(Math.max(...def.sections.map((s) => Math.abs(s.curve)))).toBe(def.maxCurve);
  });
  it('built geometry: flat straight start and end, enough straights, hills in range', () => {
    const t = buildTrack(def);
    expect(t.segCount).toBe(total);
    for (let i = 0; i < 30; i++) {
      expect(t.curve[i]).toBe(0);
      expect(t.y[i]).toBe(0);
    }
    for (let i = t.segCount - 20; i < t.segCount; i++) {
      expect(t.curve[i]).toBe(0);
      expect(t.y[i]).toBe(0);
    }
    expect(t.y[t.segCount]).toBe(0);
    const straights = def.sections.filter((s, i) => i > 0 && i < def.sections.length - 1 && s.curve === 0 && s.dy === 0 && s.len >= 40);
    expect(straights.length).toBeGreaterThanOrEqual(3);
    let mn = 0;
    let mx = 0;
    for (const y of t.y) {
      mn = Math.min(mn, y);
      mx = Math.max(mx, y);
    }
    expect(mx - mn).toBeLessThanOrEqual(tg.maxHill + 1e-6);
    expect(mx - mn).toBeGreaterThan(0.3 * tg.maxHill);
  });
  it('is drivable by a lifting driver (no long wall scrapes)', () => {
    const t = buildTrack(def);
    const car = getCar(def.recommendedCar);
    const grip = car.grip * WEATHER_GRIP[def.weather];
    let s = 0;
    let x = 0;
    let v = 0;
    let wallTicks = 0;
    let offTicks = 0;
    let ticks = 0;
    while (s < t.length * 1.0 && ticks < 60 * 400) {
      const here = Math.abs(curveAt(t, s));
      const ahead = maxCurveAhead(t, s, 80);
      // pick a speed at which the drift fits well inside steering authority
      const lim = ahead > 1.5 ? Math.max(30, REF_SPEED * Math.sqrt((1.2 * grip * 0.8) / (0.36 * ahead / WEATHER_GRIP[def.weather]))) : 99;
      const vTop = car.topSpeed;
      if (v < Math.min(vTop, lim)) v += car.accel * (1 - (v / vTop) ** 2) * DT;
      else v -= 25 * DT;
      v = Math.max(0, v);
      const cf = curveAt(t, s) * (v / REF_SPEED) ** 2 * 0.36 * DT / WEATHER_GRIP[def.weather];
      const target = -Math.sign(curveAt(t, s)) * Math.min(0.5, here * 0.1);
      const steer = Math.max(-1, Math.min(1, (target - x) * 3));
      x += steer * 1.7 * grip * Math.max(0.25, Math.min(1, v / 25)) * DT;
      x -= cf;
      if (Math.abs(x) > WALL_X) {
        x = Math.sign(x) * WALL_X;
        wallTicks++;
      }
      if (Math.abs(x) > OFFROAD_X) offTicks++;
      s += v * DT;
      ticks++;
    }
    expect(s).toBeGreaterThanOrEqual(t.length);
    expect(wallTicks).toBeLessThan(60);
    expect(offTicks).toBeLessThan(240);
    expect(LANE_X.length).toBe(3);
    expect(SEG_LEN).toBe(4);
  });
});

describe('tracks together', () => {
  it('no two tracks share a section list; names unique', () => {
    const keys = TRACKS.map((t) => JSON.stringify(t.sections));
    expect(new Set(keys).size).toBe(18);
    expect(new Set(TRACKS.map((t) => t.name)).size).toBe(18);
  });
  it('table values (laps, weather, aiLevel, recommended car)', () => {
    expect(getTrack('ochre-2').laps).toBe(2);
    expect(getTrack('frostfell-3').laps).toBe(2);
    expect(getTrack('neonhaven-3').weather).toBe('rain');
    expect(getTrack('saltglass-3').weather).toBe('mist');
    expect(getTrack('afterglow-2').recommendedCar).toBe('halcyon');
    // aiLevel rises across the campaign. WS10 calibrated it per track against the recommended car (docs/DEVIATIONS.md),
    // so single tracks may dip; the regional means still climb and the finale is the maximum.
    const mean = (r: string): number => {
      const ts = TRACKS.filter((t) => t.region === r);
      return ts.reduce((a, t) => a + t.aiLevel, 0) / ts.length;
    };
    const regions = ['saltglass', 'pinewake', 'ochre', 'neonhaven', 'frostfell', 'afterglow'];
    for (let i = 1; i < regions.length; i++) expect(mean(regions[i])).toBeGreaterThan(mean(regions[i - 1]));
    expect(Math.max(...TRACKS.map((t) => t.aiLevel))).toBe(getTrack('afterglow-3').aiLevel);
    expect(getTrack('afterglow-3').aiLevel).toBeGreaterThanOrEqual(0.95);
    expect(getTrack('afterglow-3').aiLevel).toBeLessThanOrEqual(1);
  });
});

describe('campaign unlocks', () => {
  it('stars', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 12].map(starsForPlace)).toEqual([3, 2, 2, 1, 1, 0, 0, 0, 0]);
    expect(starsForPlace(0)).toBe(0);
  });
  it('totals', () => {
    const r = res({ 'saltglass-1': 3, 'saltglass-2': 2 }, ['saltglass-1']);
    expect(totalStars(r)).toBe(5);
    expect(totalBadges(r)).toBe(1);
    expect(totalStars({})).toBe(0);
  });
  it('regions at boundaries', () => {
    const th: [string, number][] = [['saltglass', 0], ['pinewake', 4], ['ochre', 10], ['neonhaven', 17], ['frostfell', 25], ['afterglow', 34]];
    for (const [id, n] of th) {
      expect(isRegionUnlocked(starsOf(n), id as never)).toBe(true);
      if (n > 0) expect(isRegionUnlocked(starsOf(n - 1), id as never)).toBe(false);
    }
  });
  it('cars at boundaries', () => {
    for (const c of CARS.filter((x) => x.unlockCoopTracks === undefined)) {
      expect(isCarUnlocked(starsOf(c.unlockStars), c.id)).toBe(true);
      if (c.unlockStars > 0) expect(isCarUnlocked(starsOf(c.unlockStars - 1), c.id)).toBe(false);
    }
  });
  it('the van unlocks by finishing 2 different tracks in co-op, never by stars', () => {
    const coop = (ids: TrackId[], stars = 0): Results => {
      const o: Results = {};
      for (const id of ids) o[id] = { stars, badge: false, bestPlace: 5, bestTimeMs: 1, bestLapMs: 1, coop: true };
      return o;
    };
    expect(isCarUnlocked({}, 'daydream')).toBe(false);
    expect(isCarUnlocked(starsOf(54), 'daydream')).toBe(false); // solo stars do not count
    expect(isCarUnlocked(coop(['saltglass-1']), 'daydream')).toBe(false);
    expect(isCarUnlocked(coop(['saltglass-1', 'saltglass-2']), 'daydream')).toBe(true);
    // two solo results do not count either
    expect(isCarUnlocked(res({ 'saltglass-1': 3, 'saltglass-2': 3 }), 'daydream')).toBe(false);
    // newUnlocks reports it when the second co-op track lands
    expect(newUnlocks(coop(['saltglass-1']), coop(['saltglass-1', 'saltglass-2'])).cars).toEqual(['daydream']);
    expect(newUnlocks(coop(['saltglass-1']), coop(['saltglass-1'])).cars).toEqual([]);
    expect(newUnlocks(coop(['saltglass-1', 'saltglass-2']), coop(['saltglass-1', 'saltglass-2', 'saltglass-3'])).cars).toEqual([]);
  });
  it('paints: 0-3 free, 4+k at 3(k+1) badges', () => {
    const withBadges = (n: number): Results => {
      const o: Results = {};
      for (let i = 0; i < n; i++) o[TRACK_IDS[i]] = { stars: 0, badge: true, bestPlace: 8, bestTimeMs: 1, bestLapMs: 1, coop: false };
      return o;
    };
    for (let p = 0; p <= 3; p++) expect(isPaintUnlocked({}, p)).toBe(true);
    for (let k = 0; k < 6; k++) {
      expect(isPaintUnlocked(withBadges(3 * (k + 1)), 4 + k)).toBe(true);
      expect(isPaintUnlocked(withBadges(3 * (k + 1) - 1), 4 + k)).toBe(false);
    }
    expect(isPaintUnlocked(withBadges(18), 10)).toBe(false);
    expect(isPaintUnlocked(withBadges(18), -1)).toBe(false);
    expect(isPaintUnlocked(withBadges(18), 1.5)).toBe(false);
  });
  it('track chain', () => {
    expect(isTrackUnlocked({}, 'saltglass-1')).toBe(true);
    expect(isTrackUnlocked({}, 'saltglass-2')).toBe(false);
    expect(isTrackUnlocked(res({ 'saltglass-1': 0 }), 'saltglass-2')).toBe(false);
    expect(isTrackUnlocked(res({ 'saltglass-1': 1 }), 'saltglass-2')).toBe(true);
    expect(isTrackUnlocked(res({ 'saltglass-1': 1 }), 'saltglass-3')).toBe(false);
    // region gate: pinewake-1 needs 4 stars
    expect(isTrackUnlocked(res({ 'saltglass-1': 3 }), 'pinewake-1')).toBe(false);
    expect(isTrackUnlocked(res({ 'saltglass-1': 3, 'saltglass-2': 1 }), 'pinewake-1')).toBe(true);
    expect(isTrackUnlocked(res({}), 'nope' as TrackId)).toBe(false);
  });
  it('a stored result keeps a track open', () => {
    expect(isTrackUnlocked(res({ 'afterglow-3': 0 }), 'afterglow-3')).toBe(true);
    expect(isTrackUnlocked({}, 'afterglow-3')).toBe(false);
  });
  it('mask bit order and trackFromMask', () => {
    expect(unlockedTrackMask({})).toBe(1);
    const m = unlockedTrackMask(res({ 'saltglass-1': 1 }));
    expect(m).toBe(0b11);
    expect(trackFromMask(m, 0, 'saltglass-2')).toBe(true);
    expect(trackFromMask(0, 0, 'saltglass-1')).toBe(false);
    expect(trackFromMask(0, 1 << 17, 'afterglow-3')).toBe(true);
    expect(unlockedTrackMask(res({ 'afterglow-3': 3 }))).toBe(1 | (1 << 17));
    expect(unlockedTrackMask(starsOf(54)) & 0x3ffff).toBe(0x3ffff);
    expect(unlockedTrackMask(starsOf(54)) >>> 18).toBe(0);
  });
  it('newUnlocks across thresholds', () => {
    const before = starsOf(3);
    const after = starsOf(6);
    const u = newUnlocks(before, after);
    expect(u.regions).toEqual(['pinewake']);
    expect(u.cars).toEqual(['tidewing']); // 6 stars (the sundowner follows at 10)
    expect(u.paints).toEqual([]);
    const none = newUnlocks(after, after);
    expect(none).toEqual({ regions: [], tracks: [], cars: [], paints: [] });
    const u2 = newUnlocks(res({ 'saltglass-1': 0 }), res({ 'saltglass-1': 1 }));
    expect(u2.tracks).toEqual(['saltglass-2']);
    // finishing a track with a first result is not a new unlock of that track
    expect(newUnlocks({}, res({ 'saltglass-1': 1 })).tracks).toEqual(['saltglass-2']);
    const badgesBefore = res({ 'saltglass-1': 0, 'saltglass-2': 0 }, ['saltglass-1', 'saltglass-2']);
    const badgesAfter = res({ 'saltglass-1': 0, 'saltglass-2': 0, 'saltglass-3': 0 }, ['saltglass-1', 'saltglass-2', 'saltglass-3']);
    expect(newUnlocks(badgesBefore, badgesAfter).paints).toEqual([4]);
  });
});

function rows(me: number, partner?: number, opts: { dnf?: number[]; meTime?: number } = {}): FinalRow[] {
  const out: FinalRow[] = [];
  for (let p = 1; p <= 8; p++) {
    const human = p === me || p === partner;
    out.push({
      slot: p - 1,
      name: human ? (p === me ? 'ME' : 'PAL') : `AI${p}`,
      carId: 'ember',
      paint: 0,
      human,
      isLocal: p === me,
      isPartner: p === partner,
      place: p,
      timeMs: opts.dnf?.includes(p) ? -1 : 100000 + p * 1000,
    });
  }
  return out.reverse(); // unsorted on purpose
}
const base = { trackId: 'saltglass-1' as TrackId, laps: 3, orbsPerLap: 10 };

describe('computeOutcome', () => {
  const solo = (place: number, orbs = 0, extra: Partial<Parameters<typeof computeOutcome>[0]> = {}) =>
    computeOutcome({ ...base, mode: 'solo', rows: rows(place), me: { orbs, bestLapMs: 30000 }, partner: null, ...extra });

  it('solo places give stars and sorted rows', () => {
    expect(solo(1).stars).toBe(3);
    expect(solo(3).stars).toBe(2);
    expect(solo(5).stars).toBe(1);
    expect(solo(6).stars).toBe(0);
    const o = solo(2);
    expect(o.place).toBe(2);
    expect(o.teamPlace).toBe(2);
    expect(o.rows.map((r) => r.place)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(o.tandem).toBe(false);
    expect(o.duel).toBeNull();
    expect(o.timeMs).toBe(102000);
    expect(o.orbsTotal).toBe(30);
  });
  it('solo DNF gets nothing', () => {
    const o = computeOutcome({ ...base, mode: 'solo', rows: rows(4, undefined, { dnf: [4] }), me: { orbs: 30, bestLapMs: -1 }, partner: null });
    expect(o.stars).toBe(0);
    expect(o.badge).toBe(false);
    expect(o.timeMs).toBe(-1);
    expect(o.place).toBe(4);
  });
  it('badge at 74.9% and 75% (and place gate)', () => {
    expect(solo(5, 22).badge).toBe(false); // 73.3%
    expect(solo(5, 23).badge).toBe(true); // 76.7%
    const exact = computeOutcome({ trackId: 'saltglass-1', mode: 'solo', rows: rows(1), laps: 2, orbsPerLap: 20, me: { orbs: 30, bestLapMs: 1 }, partner: null });
    expect(exact.badge).toBe(true); // exactly 75%
    const under = computeOutcome({ trackId: 'saltglass-1', mode: 'solo', rows: rows(1), laps: 1000, orbsPerLap: 1000, me: { orbs: 749999, bestLapMs: 1 }, partner: null });
    expect(under.badge).toBe(false); // 74.9999%
    expect(solo(6, 30).badge).toBe(false);
    expect(computeOutcome({ ...base, orbsPerLap: 0, mode: 'solo', rows: rows(1), me: { orbs: 0, bestLapMs: 1 }, partner: null }).badge).toBe(false);
  });

  const coop = (me: number, pal: number, meOrbs = 0, palOrbs = 0, meLap = 30000, palLap = 30000, mode: 'coop' | 'coop-split' = 'coop') =>
    computeOutcome({ ...base, mode, rows: rows(me, pal), me: { orbs: meOrbs, bestLapMs: meLap }, partner: { orbs: palOrbs, bestLapMs: palLap } });

  it('co-op P2 + P4 is 3 stars with Tandem', () => {
    const o = coop(4, 2);
    expect(o.place).toBe(4);
    expect(o.teamPlace).toBe(2);
    expect(o.tandem).toBe(true);
    expect(o.stars).toBe(3);
    expect(coop(2, 4).stars).toBe(3);
  });
  it('tandem edge cases', () => {
    expect(coop(1, 4).stars).toBe(3); // cap at 3
    expect(coop(3, 5).tandem).toBe(false);
    expect(coop(3, 5).stars).toBe(2);
    expect(coop(4, 4 + 1).tandem).toBe(false);
    expect(coop(1, 8).stars).toBe(3);
    expect(coop(1, 8).tandem).toBe(false);
    expect(coop(7, 8).stars).toBe(0);
    expect(coop(5, 6).stars).toBe(1);
    expect(coop(4, 3).stars).toBe(3);
  });
  it('a DNF partner blocks the Tandem bonus', () => {
    const o = computeOutcome({ ...base, mode: 'coop', rows: rows(2, 3, { dnf: [3] }), me: { orbs: 0, bestLapMs: 1 }, partner: { orbs: 0, bestLapMs: -1 } });
    expect(o.tandem).toBe(false);
    expect(o.stars).toBe(2);
    expect(o.duel).toBeNull();
  });
  it('split: no tandem, no duel, own place', () => {
    const o = coop(4, 2, 0, 0, 1, 1, 'coop-split');
    expect(o.tandem).toBe(false);
    expect(o.duel).toBeNull();
    expect(o.teamPlace).toBe(4);
    expect(o.stars).toBe(1);
    const o2 = computeOutcome({ ...base, mode: 'coop-split', rows: rows(3), me: { orbs: 30, bestLapMs: 1 }, partner: null });
    expect(o2.stars).toBe(2);
    expect(o2.badge).toBe(true);
  });
  it('team badge uses combined orbs and team place', () => {
    expect(coop(7, 3, 0, 45).badge).toBe(true); // 45/60 = 75%
    expect(coop(7, 3, 0, 44).badge).toBe(false);
    expect(coop(7, 6, 60, 0).badge).toBe(false); // team place 6
    expect(coop(7, 5, 30, 15).badge).toBe(true);
  });
  it('duel scoring: ahead +3, orbs +1, best lap +1, ties nothing', () => {
    expect(coop(2, 5, 10, 5, 20000, 30000).duel).toEqual({ me: 5, partner: 0 });
    expect(coop(5, 2, 10, 5, 20000, 30000).duel).toEqual({ me: 2, partner: 3 });
    expect(coop(5, 2, 5, 5, 30000, 30000).duel).toEqual({ me: 0, partner: 3 });
    expect(coop(2, 5, 5, 9, 30000, 20000).duel).toEqual({ me: 3, partner: 2 });
    expect(coop(3, 4, 7, 7, 9, 9).duel).toEqual({ me: 3, partner: 0 });
  });
  it('duel ignores places when someone did not finish', () => {
    const o = computeOutcome({ ...base, mode: 'coop', rows: rows(2, 6, { dnf: [6] }), me: { orbs: 1, bestLapMs: 1 }, partner: { orbs: 1, bestLapMs: 1 } });
    expect(o.duel).toBeNull();
  });
});
