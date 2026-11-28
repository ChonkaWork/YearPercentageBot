// DEV FIXTURE. Never imported by production code (only by tests and ui/dev).
// A 6-region / 18-track content set that implements the 1.5 campaign rules, so the
// screens can be checked at the real data sizes while the content module is a stub.
import { CAR_IDS, TRACK_IDS } from '../../shared/constants';
import { mulberry32, hashString } from '../../shared/rng';
import type {
  CarDef,
  CarId,
  Profile,
  RegionDef,
  RegionId,
  SectionDef,
  TrackDef,
  TrackId,
  WeatherKind,
} from '../../shared/types';
import type { ContentApi, PaintDef } from '../contentApi';

type Results = Profile['results'];

const REGION_ROWS: { id: RegionId; name: string; tagline: string; stars: number }[] = [
  { id: 'saltglass', name: 'Saltglass Coast', tagline: 'Wide seaside boulevards at dawn.', stars: 0 },
  { id: 'pinewake', name: 'Pinewake Highlands', tagline: 'Forest hills, crests and blind rises.', stars: 4 },
  { id: 'ochre', name: 'Ochre Mesa', tagline: 'Desert canyons, long straights, hard hairpins.', stars: 10 },
  { id: 'neonhaven', name: 'Neonhaven', tagline: 'Night city, ninety-degree bends.', stars: 17 },
  { id: 'frostfell', name: 'Frostfell Pass', tagline: 'Icy sweepers high in the mountains.', stars: 25 },
  { id: 'afterglow', name: 'Afterglow Ring', tagline: 'The volcanic finale. Fastest roads.', stars: 34 },
];

// id, name, blurb, laps, aiLevel, weather, recommended car, lap segments
const TRACK_ROWS: [string, string, number, number, WeatherKind, CarId, number][] = [
  ['Harbor Mile', 'Wide boulevard along the docks. A warm-up.', 3, 0.1, 'clear', 'ember', 520],
  ['Lighthouse Loop', 'A double-apex sweeper under the lighthouse.', 3, 0.18, 'clear', 'ember', 600],
  ['Tidebreak Causeway', 'Long causeway, sea mist, late hairpin.', 3, 0.26, 'mist', 'ember', 700],
  ['Fernhollow Rise', 'Blind crests through the ferns. Lift early.', 3, 0.32, 'mist', 'ember', 640],
  ['Timberline Switchbacks', 'A long slalom up the hillside.', 3, 0.38, 'mist', 'tidewing', 720],
  ['Cloudrest Summit', 'Into the cloud, then a crest into a hairpin.', 3, 0.44, 'mist', 'tidewing', 820],
  ['Redwall Canyon', 'Canyon walls and a flat-out finish.', 3, 0.48, 'clear', 'tidewing', 700],
  ['Mirage Flats', 'Endless straights, one cruel hairpin.', 2, 0.54, 'clear', 'bruin', 900],
  ['Duststorm Gulch', 'Dust storm. Late braking pays off.', 3, 0.6, 'dust', 'bruin', 780],
  ['Arcade Avenue', 'Ninety-degree bends under neon.', 3, 0.64, 'clear', 'bruin', 620],
  ['Overpass Nine', 'Stacked overpasses on wet tarmac.', 3, 0.7, 'rain', 'sable', 760],
  ['Rainline Circuit', 'Rain-slick circuit, double-apex finish.', 3, 0.75, 'rain', 'sable', 840],
  ['Icicle Bend', 'Icy sweepers over a deep valley.', 3, 0.78, 'clear', 'sable', 700],
  ['Whiteout Ridge', 'Snow squalls on the ridge. Grip is a rumour.', 3, 0.83, 'snow', 'voltaic', 860],
  ['Glacier Drop', 'A long descent on glass. Two laps of nerve.', 2, 0.88, 'snow', 'voltaic', 960],
  ['Cinder Shore', 'Volcanic coast at full speed.', 3, 0.9, 'clear', 'voltaic', 800],
  ['Aurora Span', 'A bridge of light into the northern sky.', 3, 0.95, 'aurora', 'halcyon', 940],
  ['The Afterglow', 'The finale: every corner, every hill.', 3, 1.0, 'aurora', 'halcyon', 1100],
];

function makeSections(id: string, segs: number, maxCurve: number): SectionDef[] {
  const rng = mulberry32(hashString(id));
  const out: SectionDef[] = [{ len: 30, curve: 0, dy: 0 }];
  let left = segs - 30 - 20;
  while (left > 40) {
    const len = Math.min(left, 40 + rng.int(60));
    const straight = rng.next() < 0.3;
    const sign = rng.next() < 0.5 ? -1 : 1;
    out.push({ len, curve: straight ? 0 : sign * (1 + rng.next() * (maxCurve - 1)), dy: 0 });
    left -= len;
  }
  if (left > 0) out.push({ len: left, curve: 0, dy: 0 });
  out.push({ len: 20, curve: 0, dy: 0 });
  return out;
}

export const FAKE_TRACKS: TrackDef[] = TRACK_IDS.map((id, i) => {
  const [name, blurb, laps, aiLevel, weather, car, segs] = TRACK_ROWS[i];
  const maxCurve = 2.5 + (i / 17) * 3.5;
  return {
    id,
    region: id.split('-')[0] as RegionId,
    index: ((i % 3) + 1) as 1 | 2 | 3,
    name,
    blurb,
    laps,
    aiLevel,
    weather,
    maxCurve,
    recommendedCar: car,
    sections: makeSections(id, segs, maxCurve),
  };
});

export const FAKE_REGIONS: RegionDef[] = REGION_ROWS.map((r) => ({
  id: r.id,
  name: r.name,
  tagline: r.tagline,
  unlockStars: r.stars,
  tracks: TRACK_IDS.filter((t) => t.startsWith(r.id + '-')),
}));

export const FAKE_CARS: CarDef[] = [
  { id: 'ember', name: 'Ember', shape: 'hatch', topSpeed: 64, accel: 11.0, grip: 1.0, boost: 0.2, unlockStars: 0, tier: 0 },
  { id: 'tidewing', name: 'Tidewing', shape: 'coupe', topSpeed: 66, accel: 12.0, grip: 1.15, boost: 0.18, unlockStars: 6, tier: 1 },
  { id: 'daydream', name: 'Daydream', shape: 'van', topSpeed: 63, accel: 10.0, grip: 0.95, boost: 0.32, unlockStars: 0, unlockCoopTracks: 2, tier: 1 },
  { id: 'sundowner', name: 'Sundowner', shape: 'roadster', topSpeed: 69, accel: 11.0, grip: 0.92, boost: 0.22, unlockStars: 10, tier: 1 },
  { id: 'bruin', name: 'Bruin', shape: 'muscle', topSpeed: 71, accel: 10.5, grip: 0.88, boost: 0.24, unlockStars: 14, tier: 2 },
  { id: 'ironbark', name: 'Ironbark', shape: 'brute', topSpeed: 73, accel: 11.5, grip: 0.86, boost: 0.28, unlockStars: 20, tier: 3 },
  { id: 'sable', name: 'Sable', shape: 'wedge', topSpeed: 72, accel: 13.0, grip: 1.08, boost: 0.2, unlockStars: 23, tier: 3 },
  { id: 'voltaic', name: 'Voltaic', shape: 'fastback', topSpeed: 74, accel: 15.5, grip: 1.0, boost: 0.16, unlockStars: 32, tier: 4 },
  { id: 'halcyon', name: 'Halcyon', shape: 'hyper', topSpeed: 79, accel: 14.0, grip: 1.05, boost: 0.24, unlockStars: 42, tier: 5 },
  { id: 'skylance', name: 'Skylance', shape: 'formula', topSpeed: 82, accel: 16.5, grip: 1.3, boost: 0.12, unlockStars: 50, tier: 5 },
];

export const FAKE_PAINTS: PaintDef[] = [
  { name: 'Signal Amber', hex: '#ffb000' },
  { name: 'Tide Teal', hex: '#19c3b1' },
  { name: 'Coral', hex: '#ff5d5d' },
  { name: 'Chalk', hex: '#f2efe6' },
  { name: 'Violet Hour', hex: '#8a5cff' },
  { name: 'Lime Flash', hex: '#a6e22e' },
  { name: 'Deep Cobalt', hex: '#2f6bff' },
  { name: 'Rosewater', hex: '#ff8fc7' },
  { name: 'Graphite', hex: '#3a3f4b' },
  { name: 'Aurora', hex: '#3dffb5', hex2: '#7a5cff' },
];

function totalStars(results: Results): number {
  let n = 0;
  for (const r of Object.values(results)) n += r?.stars ?? 0;
  return n;
}
function totalBadges(results: Results): number {
  let n = 0;
  for (const r of Object.values(results)) if (r?.badge) n++;
  return n;
}
function isRegionUnlocked(results: Results, id: RegionId): boolean {
  const r = FAKE_REGIONS.find((x) => x.id === id);
  return !!r && totalStars(results) >= r.unlockStars;
}
function isTrackUnlocked(results: Results, id: TrackId): boolean {
  if (results[id]) return true;
  const t = FAKE_TRACKS.find((x) => x.id === id);
  if (!t || !isRegionUnlocked(results, t.region)) return false;
  if (t.index === 1) return true;
  const prev = TRACK_IDS[TRACK_IDS.indexOf(id) - 1];
  return (results[prev]?.stars ?? 0) >= 1;
}

export const fakeContent: ContentApi = {
  regions: FAKE_REGIONS,
  tracks: FAKE_TRACKS,
  cars: FAKE_CARS,
  paints: FAKE_PAINTS,
  getTrack: (id) => FAKE_TRACKS.find((t) => t.id === id) ?? FAKE_TRACKS[0],
  getCar: (id) => FAKE_CARS.find((c) => c.id === id) ?? FAKE_CARS[0],
  getRegion: (id) => FAKE_REGIONS.find((r) => r.id === id) ?? FAKE_REGIONS[0],
  isRegionUnlocked,
  isTrackUnlocked,
  isCarUnlocked: (results, id) => {
    const c = FAKE_CARS.find((x) => x.id === id);
    if (c?.unlockCoopTracks !== undefined) return Object.values(results).filter((r) => r?.coop === true).length >= c.unlockCoopTracks;
    return totalStars(results) >= (c?.unlockStars ?? 0);
  },
  isPaintUnlocked: (results, p) => p < 4 || totalBadges(results) >= 3 * (p - 3),
  totalStars,
  totalBadges,
  unlockedTrackMask(results) {
    let m = 0;
    for (let i = 0; i < TRACK_IDS.length; i++) if (isTrackUnlocked(results, TRACK_IDS[i])) m |= 1 << i;
    return m;
  },
  trackFromMask(a, b, id) {
    const i = TRACK_IDS.indexOf(id);
    return i >= 0 && ((a | b) & (1 << i)) !== 0;
  },
};

export { CAR_IDS };

/* ---------------- profile fixtures ---------------- */

type R = Results[TrackId];
const res = (stars: number, badge: boolean, place: number, timeMs: number, lap: number, coop = false): R => ({
  stars,
  badge,
  bestPlace: place,
  bestTimeMs: timeMs,
  bestLapMs: lap,
  coop,
});

/** Mid-campaign: 3 regions open, 12 stars, 2 badges. */
export function midResults(): Results {
  return {
    'saltglass-1': res(3, true, 1, 118_420, 38_900),
    'saltglass-2': res(3, true, 1, 141_030, 46_220, true),
    'saltglass-3': res(2, false, 3, 172_880, 57_010),
    'pinewake-1': res(2, false, 2, 150_300, 49_800),
    'pinewake-2': res(1, false, 5, 188_010, 61_330),
    'ochre-1': res(1, false, 4, 160_000, 53_200),
  };
}
export function allResults(): Results {
  const out: Results = {};
  TRACK_IDS.forEach((id, i) => {
    out[id] = res(3, true, 1, 120_000 + i * 4_000, 40_000 + i * 1_500, i % 4 === 0);
  });
  return out;
}
