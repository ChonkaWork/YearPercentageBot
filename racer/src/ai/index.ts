// WS0 stub. WS2 replaces the contents (keeping these exports and signatures).
import { FIELD_SIZE, LANE_X } from '../shared/constants';
import {
  CarKind,
  type CarId,
  type InputFrame,
  type RaceEntry,
  type RaceState,
  type CarState,
  type TrackId,
} from '../shared/types';

const NAMES = ['VEX', 'ORLA', 'KITE', 'DUNE', 'MAKO', 'JUNO', 'RIVA'];
const PACE = [1, 0, 3, 2, 5, 4, 6];

export function buildRoster(_trackId: TrackId, _seed: number, aiCount: number): RaceEntry[] {
  const out: RaceEntry[] = [];
  for (let i = 0; i < aiCount; i++) {
    out.push({
      kind: CarKind.Ai,
      owned: true,
      carId: 'ember',
      paint: i % 4,
      name: NAMES[i % NAMES.length],
      isPartner: false,
      paceIndex: PACE[i % PACE.length],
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
  const humanCount = opts.mode === 'solo' ? 1 : 2;
  const entries = buildRoster(opts.trackId, opts.seed, FIELD_SIZE - humanCount);
  let localSlot = FIELD_SIZE - 1;
  let partnerSlot = -1;
  if (opts.mode === 'coop') {
    // host on P7 (slot 6) when raceId is odd, guest on P7 when even
    const hostSlot = opts.raceId % 2 === 1 ? FIELD_SIZE - 2 : FIELD_SIZE - 1;
    const guestSlot = hostSlot === FIELD_SIZE - 2 ? FIELD_SIZE - 1 : FIELD_SIZE - 2;
    localSlot = opts.localIsHost ? hostSlot : guestSlot;
    partnerSlot = opts.localIsHost ? guestSlot : hostSlot;
  }
  const slots = opts.mode === 'solo' ? [FIELD_SIZE - 1] : [FIELD_SIZE - 2, FIELD_SIZE - 1];
  const local = opts.humans.find((h) => h.isLocal) ?? opts.humans[0];
  const other = opts.humans.find((h) => h !== local) ?? local;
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

export function aiDecide(_race: RaceState, car: CarState): void {
  car.targetV = 50;
  car.targetX = LANE_X[car.slot % 3];
}

export function botInput(_race: RaceState, _slot: number, _skill: number, out: InputFrame): void {
  out.steer = 0;
  out.throttle = 1;
  out.brake = 0;
  out.boost = false;
}
