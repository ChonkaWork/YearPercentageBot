import { FIELD_SIZE } from './constants';
import { CarKind, type RaceEntry, type SectionDef, type TrackDef } from './types';

/** A 520-segment oval: two straights and two curves, flat start and finish, closed hills. */
export const TEST_SECTIONS: SectionDef[] = [
  { len: 60, curve: 0, dy: 0 },
  { len: 100, curve: 3, dy: 6 },
  { len: 100, curve: 0, dy: 0 },
  { len: 100, curve: 3, dy: -6 },
  { len: 160, curve: 0, dy: 0 },
];

export function makeTestTrackDef(sections: SectionDef[] = TEST_SECTIONS): TrackDef {
  return {
    id: 'saltglass-1',
    region: 'saltglass',
    index: 1,
    name: 'Test Oval',
    blurb: 'Two straights and two curves.',
    laps: 3,
    aiLevel: 0.1,
    weather: 'clear',
    maxCurve: 6,
    recommendedCar: 'ember',
    sections,
  };
}

const AI_NAMES = ['VEX', 'ORLA', 'KITE', 'DUNE', 'MAKO', 'JUNO', 'RIVA'];
const AI_PACE = [1, 0, 3, 2, 5, 4, 6];

/** FIELD_SIZE entries in grid order. Solo: human on slot 7. Co-op: local human on 7, partner on 6. */
export function makeEntries(mode: 'solo' | 'coop'): RaceEntry[] {
  const out: RaceEntry[] = [];
  const humans = mode === 'solo' ? 1 : 2;
  for (let slot = 0; slot < FIELD_SIZE; slot++) {
    if (slot >= FIELD_SIZE - humans) {
      const partner = mode === 'coop' && slot === FIELD_SIZE - 2;
      out.push({
        kind: partner ? CarKind.Remote : CarKind.Human,
        owned: !partner,
        carId: 'ember',
        paint: partner ? 1 : 0,
        name: partner ? 'PARTNER' : 'RACER',
        isPartner: partner,
        paceIndex: -1,
      });
    } else {
      out.push({
        kind: CarKind.Ai,
        owned: true,
        carId: 'ember',
        paint: slot % 4,
        name: AI_NAMES[slot % AI_NAMES.length],
        isPartner: false,
        paceIndex: AI_PACE[slot % AI_PACE.length],
      });
    }
  }
  return out;
}
