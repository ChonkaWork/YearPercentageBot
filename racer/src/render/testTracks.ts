// Local test tracks (one per region) and a standalone RaceState builder, so the renderer can be
// developed and tested without the engine or the content workstream.
import { FIELD_SIZE, GRID_SPACING, SEG_LEN } from '../shared/constants';
import { mulberry32 } from '../shared/rng';
import { buildTrack } from '../shared/track';
import {
  CarKind, type CarId, type CarState, type OrbDef, type RaceState, type RegionId, type SectionDef,
  type TrackDef, type TrackId, type WeatherKind,
} from '../shared/types';

const S = (len: number, curve: number, dy: number): SectionDef => ({ len, curve, dy });

export const REGION_SECTIONS: Record<RegionId, SectionDef[]> = {
  saltglass: [S(40, 0, 0), S(90, 1.6, 4), S(70, 0, -2), S(80, -2, 3), S(60, 0, -5), S(80, 2.2, 0), S(100, 0, 0)],
  pinewake: [S(40, 0, 0), S(70, 2, 12), S(50, 0, -6), S(60, -3, 16), S(40, 0, -22), S(80, 3.5, 10), S(50, 0, -10), S(90, -2.5, 0), S(100, 0, 0)],
  ochre: [S(50, 0, 0), S(140, 0, 4), S(50, 4.5, -4), S(110, 0, 0), S(40, -4.5, 6), S(90, 0, -6), S(60, 3, 0), S(80, 0, 0)],
  neonhaven: [S(40, 0, 0), S(50, 5.5, 0), S(40, 0, 6), S(50, -5.5, -3), S(40, 0, -3), S(50, 5.5, 0), S(60, 0, 10), S(40, -5, -10), S(70, 0, 0)],
  frostfell: [S(40, 0, 0), S(80, 2.5, 25), S(60, 0, 10), S(70, -3, -12), S(50, 0, 30), S(90, 4, -30), S(70, 0, -23), S(100, 0, 0)],
  afterglow: [S(40, 0, 0), S(60, 5, 8), S(40, 0, -4), S(70, -5.5, 12), S(50, 0, -12), S(80, 3, 0), S(60, 0, 20), S(60, -4, -24), S(90, 0, 0)],
};

const WEATHER: Record<TrackId, WeatherKind> = {
  'saltglass-1': 'clear', 'saltglass-2': 'clear', 'saltglass-3': 'mist',
  'pinewake-1': 'mist', 'pinewake-2': 'mist', 'pinewake-3': 'mist',
  'ochre-1': 'clear', 'ochre-2': 'clear', 'ochre-3': 'dust',
  'neonhaven-1': 'clear', 'neonhaven-2': 'rain', 'neonhaven-3': 'rain',
  'frostfell-1': 'clear', 'frostfell-2': 'snow', 'frostfell-3': 'snow',
  'afterglow-1': 'clear', 'afterglow-2': 'aurora', 'afterglow-3': 'aurora',
};

const REGIONS = Object.keys(REGION_SECTIONS) as RegionId[];

export function localTrackDef(id: string): TrackDef {
  const region = (REGIONS.find((r) => id.startsWith(r + '-')) ?? 'saltglass') as RegionId;
  const index = (Number(id.slice(-1)) || 1) as 1 | 2 | 3;
  const tid = `${region}-${index}` as TrackId;
  return {
    id: tid, region, index, name: 'Render test ' + tid, blurb: 'Local renderer test track.', laps: 3, aiLevel: 0.5,
    weather: WEATHER[tid], maxCurve: 6, recommendedCar: 'ember', sections: REGION_SECTIONS[region],
  };
}

/** Orb lines every 70 segments plus a prism at the sharpest corner (a light copy of PLAN 1.4). */
export function harnessOrbs(track: ReturnType<typeof buildTrack>): OrbDef[] {
  const out: OrbDef[] = [];
  const lanes = [-0.6, 0, 0.6];
  for (let seg = 40, line = 0; seg < track.segCount - 30; seg += 70, line++) {
    for (let k = 0; k < 5; k++) out.push({ s: (seg + k * 3) * SEG_LEN + 1, x: lanes[line % 3], kind: 0 });
  }
  const c = track.curve[track.maxCurveSeg];
  out.push({ s: track.maxCurveSeg * SEG_LEN + 2, x: -0.85 * Math.sign(c || 1), kind: 1 });
  return out;
}

const CAR_ROSTER: Array<[CarId, number]> = [
  ['ember', 0], ['tidewing', 1], ['bruin', 2], ['sable', 4], ['voltaic', 5], ['halcyon', 9], ['tidewing', 7], ['ember', 3],
];

export function makeHarnessRace(def: TrackDef): RaceState {
  const track = buildTrack(def);
  const orbs = harnessOrbs(track);
  const cars: CarState[] = [];
  for (let slot = 0; slot < FIELD_SIZE; slot++) {
    const [carId, paint] = CAR_ROSTER[slot];
    const s = -GRID_SPACING * (slot + 1);
    cars.push({
      slot, kind: slot === 7 ? CarKind.Human : slot === 6 ? CarKind.Remote : CarKind.Ai, owned: slot !== 6,
      carId, paint, name: slot === 6 ? 'PARTNER' : 'CAR' + slot, isPartner: slot === 6,
      s, x: slot % 2 ? 0.4 : -0.4, v: 0, ps: s, px: slot % 2 ? 0.4 : -0.4, steer: 0, flags: 0, meter: 25, boostT: 0,
      orbs: 0, bumps: 0, lap: 1, lapStartMs: 0, bestLapMs: -1, finishMs: -1, place: slot + 1,
      paceIndex: -1, lane: 1, targetX: 0, targetV: 0,
    });
  }
  const order = new Uint8Array(FIELD_SIZE);
  for (let i = 0; i < FIELD_SIZE; i++) order[i] = i;
  return {
    cfg: { trackId: def.id, seed: 1, mode: 'coop', localSlot: 7, entries: [] },
    track, trackDef: def, laps: def.laps, orbs, orbsPerLap: orbs.length - 1,
    orbTaken: new Uint8Array(orbs.length), tick: 0, timeMs: 0, phase: 'racing', cars, order,
    rng: mulberry32(1), events: { push() {}, drain() {} }, firstHumanFinishMs: -1,
  };
}
