// WS0 stub. WS3 replaces the contents (keeping these exports and signatures).
import { FIELD_SIZE, TRACK_IDS } from '../shared/constants';
import { makeTestTrackDef } from '../shared/testkit';
import type {
  CarDef,
  CarId,
  FinalRow,
  Profile,
  RaceOutcome,
  RegionDef,
  RegionId,
  TrackDef,
  TrackId,
} from '../shared/types';

export const REGIONS: RegionDef[] = [
  { id: 'saltglass', name: 'Saltglass Coast', tagline: 'Wide seaside boulevards.', unlockStars: 0, tracks: ['saltglass-1'] },
];

export const TRACKS: TrackDef[] = [makeTestTrackDef()];

export const CARS: CarDef[] = [
  { id: 'ember', name: 'Ember', shape: 'hatch', topSpeed: 64, accel: 11.0, grip: 1.0, boost: 0.2, unlockStars: 0, tier: 0 },
  { id: 'tidewing', name: 'Tidewing', shape: 'coupe', topSpeed: 66, accel: 12.0, grip: 1.15, boost: 0.18, unlockStars: 6, tier: 1 },
  { id: 'bruin', name: 'Bruin', shape: 'muscle', topSpeed: 71, accel: 10.5, grip: 0.88, boost: 0.24, unlockStars: 14, tier: 2 },
  { id: 'sable', name: 'Sable', shape: 'wedge', topSpeed: 72, accel: 13.0, grip: 1.08, boost: 0.2, unlockStars: 23, tier: 3 },
  { id: 'voltaic', name: 'Voltaic', shape: 'fastback', topSpeed: 74, accel: 15.5, grip: 1.0, boost: 0.16, unlockStars: 32, tier: 4 },
  { id: 'halcyon', name: 'Halcyon', shape: 'hyper', topSpeed: 79, accel: 14.0, grip: 1.05, boost: 0.24, unlockStars: 42, tier: 5 },
];

export const PAINTS: { name: string; hex: string; hex2?: string }[] = [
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

export function getTrack(id: TrackId): TrackDef {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0];
}
export function getCar(id: CarId): CarDef {
  return CARS.find((c) => c.id === id) ?? CARS[0];
}
export function getRegion(id: RegionId): RegionDef {
  return REGIONS.find((r) => r.id === id) ?? REGIONS[0];
}

// campaign.ts stubs (rules from 1.5; the unlock functions are permissive until WS3)
export function starsForPlace(place: number): number {
  return place === 1 ? 3 : place <= 3 ? 2 : place <= 5 ? 1 : 0;
}
export function totalStars(results: Profile['results']): number {
  let n = 0;
  for (const r of Object.values(results)) n += r?.stars ?? 0;
  return n;
}
export function totalBadges(results: Profile['results']): number {
  let n = 0;
  for (const r of Object.values(results)) if (r?.badge) n++;
  return n;
}
export function isRegionUnlocked(_results: Profile['results'], _id: RegionId): boolean {
  return true;
}
export function isTrackUnlocked(_results: Profile['results'], _id: TrackId): boolean {
  return true;
}
export function isCarUnlocked(_results: Profile['results'], _id: CarId): boolean {
  return true;
}
export function isPaintUnlocked(_results: Profile['results'], _paint: number): boolean {
  return true;
}
export function unlockedTrackMask(results: Profile['results']): number {
  let m = 0;
  for (let i = 0; i < TRACK_IDS.length; i++) if (isTrackUnlocked(results, TRACK_IDS[i])) m |= 1 << i;
  return m;
}
export function trackFromMask(maskA: number, maskB: number, id: TrackId): boolean {
  const i = TRACK_IDS.indexOf(id);
  return i >= 0 && ((maskA | maskB) & (1 << i)) !== 0;
}

export interface OutcomeInput {
  trackId: TrackId;
  mode: RaceOutcome['mode'];
  rows: FinalRow[];
  laps: number;
  orbsPerLap: number;
  me: { orbs: number; bestLapMs: number };
  partner: null | { orbs: number; bestLapMs: number };
}
export function computeOutcome(input: OutcomeInput): RaceOutcome {
  const rows = input.rows.slice().sort((a, b) => a.place - b.place);
  const mine = rows.find((r) => r.isLocal) ?? rows[rows.length - 1];
  const place = mine ? mine.place : FIELD_SIZE;
  const stars = starsForPlace(place);
  const orbsTotal = input.orbsPerLap * input.laps;
  return {
    trackId: input.trackId,
    mode: input.mode,
    rows,
    place,
    teamPlace: place,
    stars,
    badge: orbsTotal > 0 && input.me.orbs / orbsTotal >= 0.75 && place <= 5,
    tandem: false,
    timeMs: mine ? mine.timeMs : -1,
    bestLapMs: input.me.bestLapMs,
    orbs: input.me.orbs,
    orbsTotal,
    duel: null,
  };
}
export function newUnlocks(
  _before: Profile['results'],
  _after: Profile['results'],
): { regions: RegionId[]; tracks: TrackId[]; cars: CarId[]; paints: number[] } {
  return { regions: [], tracks: [], cars: [], paints: [] };
}
