// Constants of «Нічний рейс» in its classic form (the roll-and-write railway rules, docs/DEVIATIONS-V2.md «Класичні правила»).
// Dice weights, scores and specials are fixed by the rules, so there are no tunables here beyond the assumed special-die faces.
export const ROUNDS2 = 7;
/** Revision of the night rules. Saves and room files of another revision are dropped, a new game starts instead. */
export const NIGHT_RULES_REV = 3;
/** The three identical route dice: each face appears once. */
export const ROUTE_FACES = ['roadS', 'roadC', 'roadT', 'railS', 'railC', 'railT'] as const;
/**
 * Faces of the special die. ASSUMED: the rulebook shows the three kinds (overpass, straight station, curve station) but not how many
 * faces carry each one, so every kind has two of the six faces.
 */
export const SPECIAL_DIE_FACES = { via: 2, stS: 2, stC: 2 } as const;
/** Network score by the number of distinct exits it joins (index = exits; 0 and 1 give nothing). */
export const NETWORK_POINTS = [0, 0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 45] as const;
export const SPECIALS_PER_ROUND = 1, SPECIALS_PER_GAME = 3;
/** The 9 central cells (rows 2-4, columns 2-4): one point per filled cell. */
export const CENTRE_CELLS = [16, 17, 18, 23, 24, 25, 30, 31, 32] as const;
/** The twelve exit slots, clockwise from the top left; three per side at index 1, 3 and 5. `side` is the Dir of the board edge. */
export const SLOTS = [
  { cell: 1, side: 0, net: 'road' }, { cell: 3, side: 0, net: 'rail' }, { cell: 5, side: 0, net: 'road' },
  { cell: 13, side: 1, net: 'rail' }, { cell: 27, side: 1, net: 'road' }, { cell: 41, side: 1, net: 'rail' },
  { cell: 47, side: 2, net: 'road' }, { cell: 45, side: 2, net: 'rail' }, { cell: 43, side: 2, net: 'road' },
  { cell: 35, side: 3, net: 'rail' }, { cell: 21, side: 3, net: 'road' }, { cell: 7, side: 3, net: 'rail' },
] as const;
