import { CAR_IDS, FIELD_SIZE, PAINT_COUNT } from '../shared/constants';
import { mulberry32, hashString, type Rng } from '../shared/rng';
import { CarKind, type CarId, type RaceEntry, type TrackId } from '../shared/types';
import { getCar, getTrack } from '../content';
import { DRIVER_NAMES } from './names';

/** AI pace indices on grid slots 0.. (P1 first), truncated to the AI count. */
export const GRID_PACE: readonly number[] = [1, 0, 3, 2, 5, 4, 6];

function shuffledIndices(n: number, rng: Rng): number[] {
  const a: number[] = [];
  for (let i = 0; i < n; i++) a.push(i);
  for (let i = n - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}

export function buildRoster(trackId: TrackId, seed: number, aiCount: number): RaceEntry[] {
  const rng = mulberry32((seed ^ hashString(`roster:${trackId}`)) >>> 0);
  const names = shuffledIndices(DRIVER_NAMES.length, rng);
  const paints = shuffledIndices(PAINT_COUNT, rng);
  // cosmetic car choice: any car at or below the track's recommended tier (CAR_IDS is garage order, not tier order)
  const maxTier = getCar(getTrack(trackId).recommendedCar).tier;
  const pool = CAR_IDS.filter((id) => getCar(id).tier <= maxTier);
  const out: RaceEntry[] = [];
  for (let i = 0; i < aiCount; i++) {
    const carId: CarId = pool[rng.int(pool.length)];
    out.push({
      kind: CarKind.Ai,
      owned: true,
      carId,
      paint: paints[i % PAINT_COUNT],
      name: DRIVER_NAMES[names[i % names.length]],
      isPartner: false,
      paceIndex: GRID_PACE[i % GRID_PACE.length],
    });
  }
  return out;
}

export function buildEntries(opts: {
  trackId: TrackId;
  seed: number;
  mode: 'solo' | 'coop';
  humans: { carId: CarId; paint: number; name: string; isLocal: boolean }[];
  raceId: number;
  localIsHost: boolean;
}): { entries: RaceEntry[]; localSlot: number; partnerSlot: number } {
  const coop = opts.mode === 'coop';
  const entries = buildRoster(opts.trackId, opts.seed, FIELD_SIZE - (coop ? 2 : 1));
  // host on P7 (slot 6) when raceId is odd, guest on P7 when even
  const hostSlot = opts.raceId % 2 === 1 ? FIELD_SIZE - 2 : FIELD_SIZE - 1;
  const guestSlot = hostSlot === FIELD_SIZE - 2 ? FIELD_SIZE - 1 : FIELD_SIZE - 2;
  const localSlot = coop ? (opts.localIsHost ? hostSlot : guestSlot) : FIELD_SIZE - 1;
  const partnerSlot = coop ? (opts.localIsHost ? guestSlot : hostSlot) : -1;
  const local = opts.humans.find((h) => h.isLocal) ?? opts.humans[0];
  const other = opts.humans.find((h) => h !== local) ?? local;
  const slots = coop ? [FIELD_SIZE - 2, FIELD_SIZE - 1] : [FIELD_SIZE - 1];
  for (const slot of slots) {
    const mine = slot === localSlot;
    const h = mine ? local : other;
    entries[slot] = {
      kind: mine ? CarKind.Human : CarKind.Remote,
      owned: mine,
      carId: h.carId,
      paint: h.paint,
      name: h.name,
      isPartner: !mine,
      paceIndex: -1,
    };
  }
  return { entries, localSlot, partnerSlot };
}
