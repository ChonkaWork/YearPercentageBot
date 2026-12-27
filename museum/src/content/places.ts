// Where names and lines stand on the smallest phone, 360 px wide (docs/PLAN.md 4). The components take their widths, sizes and
// numbers of lines from here, and uk.test.ts proves that every text of the game fits. Change a number here and the test tells
// whether something falls out.
import type { Place } from './fit.ts';

export const PLACES = {
  /** A card in the hand, 65 px wide, 3 px inside: its name, and what it does. */
  handName: { w: 59, lines: 2, size: 9.5, face: 'head' },
  handLine: { w: 59, lines: 4, size: 9.5, face: 'text' },
  /** A card in the storeroom, 83 px wide, 4 px inside; the price tag takes 13 px beside the name. */
  storeName: { w: 62, lines: 2, size: 10, face: 'head' },
  storeLine: { w: 75, lines: 3, size: 9.5, face: 'text' },
  /** An exhibit on the table, 110 px wide, 4 px inside. */
  exhibitName: { w: 102, lines: 2, size: 11, face: 'head' },
  exhibitLine: { w: 102, lines: 2, size: 10.5, face: 'bold' },
  /** The brass plate of a hall. */
  hallPlate: { w: 72, lines: 1, size: 11, face: 'head' },
  /** The strip where the museum tells what happens: the danger phase, one step at a time. */
  dangerText: { w: 224, lines: 4, size: 14, face: 'text' },
  /** The hint line over the buttons: 36 px high; on screens under 600 px 30 px high and smaller. */
  hint: { w: 336, lines: 2, size: 13, face: 'text' },
  hintLow: { w: 336, lines: 2, size: 12, face: 'text' },
  /** Buttons of the action bar: «Зіграти все» and «Завершити хід», 122 px wide. */
  button: { w: 110, lines: 1, size: 14, face: 'bold' },
  /** The wide button of a sheet or a screen, 328 px. */
  wide: { w: 300, lines: 1, size: 16, face: 'bold' },
  /** The same button while it waits for the partner. */
  wait: { w: 300, lines: 2, size: 14, face: 'bold' },
  /** A level in the setup, a third of the width. */
  level: { w: 96, lines: 1, size: 13, face: 'bold' },
  /** A caretaker in the setup, 164 px wide: the name to the right of a portrait of 40 px, everything else under both. */
  keeperName: { w: 106, lines: 1, size: 14, face: 'head' },
  keeperText: { w: 150, lines: 3, size: 11.5, face: 'text' },
  /** The name of a night in the setup, in the intro, in the result. */
  nightName: { w: 300, lines: 1, size: 20, face: 'title' },
  /** A hint for the first nights. */
  tipHead: { w: 280, lines: 1, size: 15, face: 'head' },
  tipText: { w: 280, lines: 4, size: 13, face: 'text' },
  toast: { w: 304, lines: 2, size: 13, face: 'text' },
  /** The three tabs of the help. */
  tab: { w: 96, lines: 1, size: 13, face: 'bold' },
} as const satisfies Record<string, Place>;
export type PlaceId = keyof typeof PLACES;
