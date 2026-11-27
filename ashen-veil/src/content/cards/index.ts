import type { CardDef, CardPool, CardRarity } from '../../engine/types';
import { GRAVEBOUND_CARDS } from './gravebound';
import { KNIGHT_CARDS } from './knight';
import { CURSE_CARDS, NEUTRAL_CARDS, STATUS_CARDS } from './neutral';
import { WITCH_CARDS } from './witch';

export const ALL_CARDS: CardDef[] = [
  ...KNIGHT_CARDS,
  ...WITCH_CARDS,
  ...GRAVEBOUND_CARDS,
  ...NEUTRAL_CARDS,
  ...CURSE_CARDS,
  ...STATUS_CARDS,
];

const BY_ID = new Map<string, CardDef>(ALL_CARDS.map((c) => [c.id, c]));
if (BY_ID.size !== ALL_CARDS.length) throw new Error('Duplicate card id in content');

export function getCardDef(id: string): CardDef {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`Unknown card ${id}`);
  return def;
}

export function hasCardDef(id: string): boolean {
  return BY_ID.has(id);
}

export function cardsInPool(pool: CardPool, rarity?: CardRarity): CardDef[] {
  return ALL_CARDS.filter((c) => c.pool === pool && (rarity === undefined || c.rarity === rarity));
}

/** Cards that can be offered as rewards / in shops (excludes starters, specials, curses). */
export function rewardableCards(pool: CardPool): CardDef[] {
  return ALL_CARDS.filter(
    (c) => c.pool === pool && (c.rarity === 'common' || c.rarity === 'uncommon' || c.rarity === 'rare'),
  );
}
