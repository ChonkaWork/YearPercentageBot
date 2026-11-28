import { CAR_IDS, FIELD_SIZE, PAINT_COUNT, REGION_IDS, TRACK_IDS } from '../shared/constants';
import type { CarId, FinalRow, Profile, RaceOutcome, RegionId, TrackId } from '../shared/types';
import { getCar } from './cars';
import { getRegion } from './regions';

type Results = Profile['results'];

export function starsForPlace(place: number): number {
  return place === 1 ? 3 : place >= 2 && place <= 3 ? 2 : place >= 4 && place <= 5 ? 1 : 0;
}

export function totalStars(results: Results): number {
  let n = 0;
  for (const r of Object.values(results)) n += r?.stars ?? 0;
  return n;
}

export function totalBadges(results: Results): number {
  let n = 0;
  for (const r of Object.values(results)) if (r?.badge) n++;
  return n;
}

export function isRegionUnlocked(results: Results, id: RegionId): boolean {
  if (!REGION_IDS.includes(id)) return false;
  return totalStars(results) >= getRegion(id).unlockStars;
}

export function isTrackUnlocked(results: Results, id: TrackId): boolean {
  const idx = TRACK_IDS.indexOf(id);
  if (idx < 0) return false;
  if (results[id]) return true; // a stored result keeps a track open (co-op)
  const region = id.split('-')[0] as RegionId;
  if (!isRegionUnlocked(results, region)) return false;
  const n = Number(id.split('-')[1]);
  if (n === 1) return true;
  const prev = TRACK_IDS[idx - 1];
  return (results[prev]?.stars ?? 0) >= 1;
}

/** Number of different tracks finished in co-op. */
export function coopTrackCount(results: Results): number {
  let n = 0;
  for (const r of Object.values(results)) if (r?.coop === true) n++;
  return n;
}

export function isCarUnlocked(results: Results, id: CarId): boolean {
  if (!CAR_IDS.includes(id)) return false;
  const def = getCar(id);
  if (def.unlockCoopTracks !== undefined) return coopTrackCount(results) >= def.unlockCoopTracks;
  return totalStars(results) >= def.unlockStars;
}

export function isPaintUnlocked(results: Results, paint: number): boolean {
  if (!Number.isInteger(paint) || paint < 0 || paint >= PAINT_COUNT) return false;
  if (paint <= 3) return true;
  return totalBadges(results) >= 3 * (paint - 3);
}

/** bit i = TRACK_IDS[i] */
export function unlockedTrackMask(results: Results): number {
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

const DNF = 99;
const finished = (r: FinalRow): boolean => r.timeMs >= 0;
const effPlace = (r: FinalRow): number => (finished(r) ? r.place : DNF);

function lapBetter(a: number, b: number): number {
  // 1 if a is the faster best lap, -1 if b, 0 for a tie. -1 (no lap) loses to any real lap.
  const av = a > 0;
  const bv = b > 0;
  if (av && !bv) return 1;
  if (bv && !av) return -1;
  if (!av && !bv) return 0;
  return a < b ? 1 : a > b ? -1 : 0;
}

export function computeOutcome(input: OutcomeInput): RaceOutcome {
  const rows = input.rows.slice().sort((a, b) => a.place - b.place);
  const mine = rows.find((r) => r.isLocal);
  const place = mine ? mine.place : FIELD_SIZE;
  const meEff = mine ? effPlace(mine) : DNF;
  const orbsTotal = input.orbsPerLap * input.laps;

  const partnerRow = input.mode === 'coop' ? rows.find((r) => r.isPartner) : undefined;
  const team = input.mode === 'coop' && !!partnerRow && !!input.partner;

  let teamPlace = place;
  let stars = starsForPlace(meEff);
  let tandem = false;
  let badge: boolean;
  let duel: RaceOutcome['duel'] = null;

  if (team && partnerRow && input.partner) {
    const pEff = effPlace(partnerRow);
    const bestEff = Math.min(meEff, pEff);
    teamPlace = bestEff < DNF ? bestEff : Math.min(place, partnerRow.place);
    stars = starsForPlace(bestEff);
    tandem = meEff <= 4 && pEff <= 4;
    if (tandem) stars = Math.min(3, stars + 1);
    // (orbsA + orbsB) / (2 * total) >= 0.75, in integers
    badge = orbsTotal > 0 && bestEff <= 5 && 4 * (input.me.orbs + input.partner.orbs) >= 3 * 2 * orbsTotal;
    if (mine && finished(mine) && finished(partnerRow)) {
      let a = 0;
      let b = 0;
      if (mine.place < partnerRow.place) a += 3;
      else if (partnerRow.place < mine.place) b += 3;
      if (input.me.orbs > input.partner.orbs) a += 1;
      else if (input.partner.orbs > input.me.orbs) b += 1;
      const lap = lapBetter(input.me.bestLapMs, input.partner.bestLapMs);
      if (lap > 0) a += 1;
      else if (lap < 0) b += 1;
      duel = { me: a, partner: b };
    }
  } else {
    badge = orbsTotal > 0 && meEff <= 5 && 4 * input.me.orbs >= 3 * orbsTotal;
  }

  return {
    trackId: input.trackId,
    mode: input.mode,
    rows,
    place,
    teamPlace,
    stars,
    badge,
    tandem,
    timeMs: mine ? mine.timeMs : -1,
    bestLapMs: input.me.bestLapMs,
    orbs: input.me.orbs,
    orbsTotal,
    duel,
  };
}

export function newUnlocks(
  before: Results,
  after: Results,
): { regions: RegionId[]; tracks: TrackId[]; cars: CarId[]; paints: number[] } {
  const regions = REGION_IDS.filter((r) => !isRegionUnlocked(before, r) && isRegionUnlocked(after, r));
  // a track that was simply raced (has a result now) is not a "new" unlock
  const tracks = TRACK_IDS.filter((t) => !isTrackUnlocked(before, t) && isTrackUnlocked(after, t) && !after[t]);
  const cars = CAR_IDS.filter((c) => !isCarUnlocked(before, c) && isCarUnlocked(after, c));
  const paints: number[] = [];
  for (let p = 0; p < PAINT_COUNT; p++) if (!isPaintUnlocked(before, p) && isPaintUnlocked(after, p)) paints.push(p);
  return { regions: [...regions], tracks: [...tracks], cars: [...cars], paints };
}
