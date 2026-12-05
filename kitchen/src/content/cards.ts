// The balanced set of «Кубик масла». Numbers come from the sim (docs/BALANCE.md); do not retune by hand.
import type { CardDef, Content, LandmarkDef, Rules } from '../shared/types.ts';

export const RULES: Rules = {
  startCoins: [2, 2],
  startCards: ['herbs', 'bakery'],
  tip: 1,
  terraceBonus: 1,
  lastChance: true,
  logMax: 12,
};

/** Market order: by family, then by number. The UI shows them in this order. */
export const CARDS: CardDef[] = [
  // Постачальники: pay on anyone's throw
  { id: 'herbs',     kind: 'supplier', nums: [1],      cost: 2, effect: { k: 'bank', n: 1 }, copies: 4, art: 'herbs' },
  { id: 'hens',      kind: 'supplier', nums: [4],      cost: 3, effect: { k: 'bank', n: 1 }, copies: 4, art: 'hens' },
  { id: 'cheese',    kind: 'supplier', nums: [8],      cost: 3, effect: { k: 'bank', n: 3 }, copies: 4, art: 'cheese' },
  { id: 'apiary',    kind: 'supplier', nums: [10, 11], cost: 4, effect: { k: 'bank', n: 4 }, copies: 4, art: 'apiary' },
  // Цехи: pay on your own throw
  { id: 'bakery',    kind: 'station',  nums: [3],      cost: 2, effect: { k: 'bank', n: 2 }, copies: 4, art: 'bakery' },
  { id: 'coffee',    kind: 'station',  nums: [5, 6],   cost: 4, effect: { k: 'bank', n: 2 }, copies: 4, art: 'coffee' },
  { id: 'varenyky',  kind: 'station',  nums: [7],      cost: 5, effect: { k: 'bankPer', n: 2, per: 'supplier' }, copies: 4, art: 'varenyky' },
  { id: 'borshch',   kind: 'station',  nums: [9, 10],  cost: 5, effect: { k: 'bank', n: 6 }, copies: 4, art: 'borshch' },
  // Принади: the opponent's throw, the thrower pays
  { id: 'kiosk',     kind: 'lure',     nums: [2, 3], cost: 2, effect: { k: 'take', n: 1 }, copies: 4, art: 'kiosk' },
  { id: 'truck',     kind: 'lure',     nums: [6],      cost: 3, effect: { k: 'take', n: 2 }, copies: 4, art: 'truck' },
  { id: 'sweets',    kind: 'lure',     nums: [9, 10], cost: 3, effect: { k: 'take', n: 4 }, copies: 4, art: 'sweets' },
  // Родзинки: one per player, your own throw
  { id: 'blogger',   kind: 'special',  nums: [7],      cost: 4, effect: { k: 'bankPerMark', n: 3 }, copies: 2, art: 'blogger' },
  { id: 'inspector', kind: 'special',  nums: [8],      cost: 3, effect: { k: 'fine', n: 4, perLure: 1 }, copies: 2, art: 'inspector' },
  { id: 'banquet',   kind: 'special',  nums: [11, 12], cost: 5, effect: { k: 'bankPer', n: 3, per: 'station' }, copies: 2, art: 'banquet' },
];

/** Build order is free, except that the star comes last and wins the game. */
export const LANDMARKS: LandmarkDef[] = [
  { id: 'stove',   cost: 5,  follow: 3,  art: 'stove' },     // «Друга плита»: you may throw two dice
  { id: 'terrace', cost: 9,  follow: 6,  art: 'terrace' },   // «Літня тераса»: +terraceBonus on each of your own throws
  { id: 'recipe',  cost: 13, follow: 9,  art: 'recipe' },    // «Бабусин рецепт»: once per turn you may throw again
  { id: 'table',   cost: 18, follow: 13, art: 'table' },     // «Столик шефа»: a double gives you one extra turn
  { id: 'star',    cost: 28, follow: 22, art: 'star' },      // «Зірка від критика»: needs the other four; wins
];

export const CONTENT: Content = { id: 'kitchen-1', rules: RULES, cards: CARDS, landmarks: LANDMARKS };

export function cardOf(c: Content, id: string): CardDef | undefined { return c.cards.find((x) => x.id === id); }
export function markOf(c: Content, id: string): LandmarkDef | undefined { return c.landmarks.find((x) => x.id === id); }
