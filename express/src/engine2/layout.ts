// The fixed exits of the night map (classic rules): twelve, three per side at index 1, 3 and 5. Both players share this layout in every
// game. Top and bottom sides read road, rail, road; left and right sides read rail, road, rail. Pure.
import { SLOTS } from '../shared/constants2';
import type { Dir } from '../shared/types';
import type { BoardExit, Layout2, Net, PlaceId2 } from '../shared/types2';

/** Net of each place (engine2 may not import content2, so the table is repeated here; `uk2`/`places2` hold the names). */
export const PLACE_NET: Record<PlaceId2, Net> = {
  platform: 'rail', hogsmeade: 'rail', gringotts: 'rail', quidditch: 'rail', shack: 'rail', hagrid: 'rail',
  cauldron: 'road', privet: 'road', burrow: 'road', godric: 'road', diagon: 'road', honey: 'road',
};

/** The place on each slot (slot order of `SLOTS`). */
export const FIXED_PLACES: PlaceId2[] = ['godric', 'hogsmeade', 'honey', 'quidditch', 'burrow', 'shack',
  'diagon', 'platform', 'privet', 'gringotts', 'cauldron', 'hagrid'];

export function fixedLayout(): Layout2 {
  return {
    exits: FIXED_PLACES.map((place, slot): BoardExit => ({
      slot, cell: SLOTS[slot].cell, side: SLOTS[slot].side as Dir, net: SLOTS[slot].net, place,
    })),
  };
}

/** The board exit on side `side` of `cell`, or null. */
export function exitAt(layout: Layout2, cell: number, side: Dir): BoardExit | null {
  for (const e of layout.exits) if (e.cell === cell && e.side === side) return e;
  return null;
}

export function slotOfPlace(layout: Layout2, place: PlaceId2): number {
  return layout.exits.findIndex((e) => e.place === place);
}
