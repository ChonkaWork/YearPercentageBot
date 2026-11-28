// Board exits and places of the night map (PLAN-V2 2.1). Pure.
import { SLOTS } from '../shared/constants2';
import { shuffle } from '../shared/rng';
import type { Dir } from '../shared/types';
import type { BoardExit, Layout2, Net, PlaceId2 } from '../shared/types2';

/** Net of each place (engine2 may not import content2, so the table is repeated here; `uk2`/`places2` hold the names). */
export const PLACE_NET: Record<PlaceId2, Net> = {
  platform: 'rail', hogsmeade: 'rail', gringotts: 'rail', quidditch: 'rail', shack: 'rail',
  cauldron: 'road', privet: 'road', burrow: 'road', godric: 'road', diagon: 'road',
};
const RAIL_PLACES: PlaceId2[] = ['platform', 'hogsmeade', 'gringotts', 'quidditch', 'shack'];
const ROAD_PLACES: PlaceId2[] = ['cauldron', 'privet', 'burrow', 'godric', 'diagon'];
/** Pairs that must sit on different sides of the map (PLAN-V2 2.1 step 2). */
export const APART_PAIRS: [PlaceId2, PlaceId2][] = [['platform', 'hogsmeade'], ['cauldron', 'privet'], ['burrow', 'quidditch']];

const FIXTURE_PLACES: PlaceId2[] = ['cauldron', 'hogsmeade', 'gringotts', 'burrow', 'diagon', 'shack', 'privet',
  'platform', 'godric', 'quidditch'];
const make = (places: PlaceId2[]): Layout2 => ({
  exits: places.map((place, slot): BoardExit => ({
    slot, cell: SLOTS[slot].cell, side: SLOTS[slot].side as Dir, net: PLACE_NET[place], place,
  })),
});
/** Same data as `content2/fixtures.ts` `FIXTURE_LAYOUT` (a test asserts they are equal). */
export function fixtureLayout(): Layout2 { return make(FIXTURE_PLACES); }

/** The five rules on the net pattern of 2.1 step 1. */
export function netPatternOk(nets: Net[]): boolean {
  const has = (slots: number[]): boolean => slots.some((s) => nets[s] === 'rail') && slots.some((s) => nets[s] === 'road');
  if (!has([2, 3, 4]) || !has([7, 8, 9]) || !has([0, 1, 5, 6])) return false;
  for (let i = 0; i < 10; i++) if (nets[i] === nets[(i + 1) % 10]) return true;
  return false;
}

/** Rejection sampling over the ten slots (PLAN-V2 2.1); falls back to the fixture layout after 500 tries. */
export function drawLayout(rng: () => number): Layout2 {
  const base: Net[] = ['rail', 'rail', 'rail', 'rail', 'rail', 'road', 'road', 'road', 'road', 'road'];
  for (let t = 0; t < 500; t++) {
    const nets = shuffle(rng, base);
    if (!netPatternOk(nets)) continue;
    const rails = shuffle(rng, RAIL_PLACES), roads = shuffle(rng, ROAD_PLACES);
    let ri = 0, di = 0;
    const places = nets.map((n) => (n === 'rail' ? rails[ri++] : roads[di++]));
    const slotOf = (p: PlaceId2): number => places.indexOf(p);
    const apart = APART_PAIRS.every(([a, b]) => SLOTS[slotOf(a)].side !== SLOTS[slotOf(b)].side);
    if (apart) return make(places);
  }
  return fixtureLayout();
}

/** The board exit on side `side` of `cell`, or null. */
export function exitAt(layout: Layout2, cell: number, side: Dir): BoardExit | null {
  for (const e of layout.exits) if (e.cell === cell && e.side === side) return e;
  return null;
}

export function slotOfPlace(layout: Layout2, place: PlaceId2): number {
  return layout.exits.findIndex((e) => e.place === place);
}
