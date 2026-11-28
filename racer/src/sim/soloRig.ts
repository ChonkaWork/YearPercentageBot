// Test helper: a full solo race with a bot-driven human, headless and fast.
import { buildEntries } from '../ai';
import { TRACK_IDS } from '../shared/constants';
import { botInput } from '../ai';
import { getCar, getTrack } from '../content';
import { createRace, finalRows, isRaceOver, stepRace } from '../engine';
import { CarKind, type CarId, FinalRow, InputFrame, TrackId } from '../shared/types';

export interface SoloResult {
  place: number;
  timeMs: number;
  rows: FinalRow[];
  aiTimes: number[]; // finish times of AI cars (-1 = did not finish)
  aiBehindM: number[]; // metres each AI was behind the human when the human finished, AI cars only (negative = ahead)
  avgSpeed: number; // human average speed over the race distance, m/s
}

export function carTiersBelow(trackId: TrackId, tiers: number): CarId | null {
  const tier = getCar(getTrack(trackId).recommendedCar).tier - tiers;
  // the plain tier-ladder car (the original six); the garage extras share tiers with them
  return tier >= 0 ? (['ember', 'tidewing', 'bruin', 'sable', 'voltaic', 'halcyon'] as const)[tier] : null;
}

export function runSolo(trackId: TrackId, skill: number, seed: number, carId?: CarId): SoloResult {
  const car = carId ?? getTrack(trackId).recommendedCar;
  const { entries, localSlot } = buildEntries({
    trackId,
    seed,
    mode: 'solo',
    humans: [{ carId: car, paint: 0, name: 'BOT', isLocal: true }],
    raceId: 1,
    localIsHost: true,
  });
  const race = createRace({ trackId, seed, mode: 'solo', localSlot, entries });
  const inp: InputFrame = { steer: 0, throttle: 0, brake: 0, boost: false };
  let guard = 0;
  let aiBehindM: number[] | null = null;
  while (!isRaceOver(race) && guard++ < 60 * 60 * 10) {
    botInput(race, localSlot, skill, inp);
    stepRace(race, inp);
    race.events.drain(() => {});
    if (aiBehindM === null && race.cars[localSlot].finishMs >= 0) {
      aiBehindM = race.cars.filter((c) => c.kind === CarKind.Ai).map((c) => race.cars[localSlot].s - c.s);
    }
  }
  const rows = finalRows(race);
  const me = rows.find((r) => r.isLocal)!;
  return {
    place: me.place,
    timeMs: me.timeMs,
    rows,
    aiTimes: rows.filter((r) => !r.human).map((r) => r.timeMs),
    aiBehindM: aiBehindM ?? [],
    avgSpeed: (race.laps * race.track.length) / ((me.timeMs - 0) / 1000),
  };
}

export { TRACK_IDS };
