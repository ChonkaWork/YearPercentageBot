// The 27 cards as data (docs/PLAN.md 2.5). Names are in uk.ts, and the line on a card is written from the data by `cardLine`.
import type { Card, CardDef, CardId, Hall, Keeper, NightNo } from '../shared/types.ts';

const HAND = 5;
/** Numbers of the rules that no night changes. */
export const RULES = {
  hand: HAND,                   // cards drawn at the end of a turn
  open: 4,                      // cards lying open in the storeroom
  discount: 2,                  // night 3+: what Мар'яна's first purchase of a turn costs less
  tidyBack: 3,                  // disorder that goes when an exhibit is behind the glass again
  pepMax: 5,                    // night 4+
  dozeMess: 1,                  // disorder in every hall when somebody dozes off
  dawn: 43,                     // from this turn on (six in the morning) every hall gets 1 disorder more in every danger phase
  logKeep: 160,
} as const;

export const CARDS: readonly CardDef[] = [
  // starting cards: three common ones and one of each caretaker
  { id: 'change', cost: 0, from: 1, copies: 0, effects: [{ k: 'coin', n: 1 }] },
  { id: 'mop', cost: 0, from: 1, copies: 0, effects: [{ k: 'str', n: 2 }] },
  { id: 'rag', cost: 0, from: 1, copies: 0, effects: [{ k: 'tidy', n: 1, where: 'pick' }] },
  { id: 'bucket', cost: 0, from: 1, copies: 0, own: 'stefa', effects: [{ k: 'coin', n: 1 }, { k: 'tidy', n: 1, where: 'pick' }] },
  { id: 'whistle', cost: 0, from: 1, copies: 0, own: 'hnat', effects: [{ k: 'str', n: 3 }] },
  { id: 'list', cost: 0, from: 1, copies: 0, own: 'maryana', effects: [{ k: 'coin', n: 2 }] },
  { id: 'torch', cost: 0, from: 1, copies: 0, own: 'tymko', effects: [{ k: 'str', n: 1 }, { k: 'draw', n: 1 }] },
  // the storeroom, night 1
  { id: 'gloves', cost: 3, from: 1, copies: 2, effects: [{ k: 'str', n: 2 }, { k: 'coin', n: 1 }] },
  { id: 'broom', cost: 4, from: 1, copies: 2, effects: [{ k: 'str', n: 3 }] },
  { id: 'tickets', cost: 3, from: 1, copies: 2, effects: [{ k: 'coin', n: 2 }, { k: 'draw', n: 1 }] },
  { id: 'dustpan', cost: 4, from: 1, copies: 2, effects: [{ k: 'str', n: 1 }, { k: 'tidy', n: 1, where: 'pick' }] },
  { id: 'lamp', cost: 5, from: 1, copies: 2, effects: [{ k: 'str', n: 2 }, { k: 'draw', n: 1 }] },
  { id: 'keys', cost: 4, from: 1, copies: 2, effects: [{ k: 'draw', n: 2 }] },
  { id: 'vacuum', cost: 5, from: 1, copies: 2, effects: [{ k: 'tidy', n: 2, where: 'pick' }] },
  { id: 'ladder', cost: 5, from: 1, copies: 2, effects: [{ k: 'str', n: 4 }] },
  { id: 'donation', cost: 3, from: 1, copies: 2, effects: [{ k: 'coin', n: 3 }] },
  { id: 'sign', cost: 6, from: 1, copies: 1, effects: [{ k: 'str', n: 3 }, { k: 'tidy', n: 1, where: 'pick' }] },
  // night 2: for the partner
  { id: 'radio', cost: 3, from: 2, copies: 2, effects: [{ k: 'str', n: 1 }, { k: 'gift', what: 'str', n: 2 }] },
  { id: 'sandwich', cost: 3, from: 2, copies: 2, effects: [{ k: 'coin', n: 2 }, { k: 'gift', what: 'coin', n: 1 }] },
  { id: 'note', cost: 5, from: 2, copies: 2, effects: [{ k: 'str', n: 2 }, { k: 'gift', what: 'draw', n: 1 }] },
  // night 3: either, or
  { id: 'knife', cost: 4, from: 3, copies: 2, effects: [{ k: 'str', n: 3 }], or: [{ k: 'coin', n: 3 }] },
  { id: 'ledger', cost: 2, from: 3, copies: 2, effects: [{ k: 'strPer' }] },
  // night 4: pep
  { id: 'tea', cost: 3, from: 4, copies: 2, effects: [{ k: 'str', n: 2 }, { k: 'pep', n: 1, who: 'me' }] },
  { id: 'coffee', cost: 4, from: 4, copies: 2, effects: [{ k: 'coin', n: 2 }, { k: 'pep', n: 1, who: 'both' }] },
  // night 5: helpers that stay
  { id: 'cat', cost: 7, from: 5, copies: 2, aide: true, effects: [{ k: 'tidy', n: 1, where: 'worst' }] },
  { id: 'piggy', cost: 4, from: 5, copies: 2, aide: true, effects: [{ k: 'coin', n: 1 }] },
  { id: 'record', cost: 5, from: 5, copies: 2, aide: true, effects: [{ k: 'str', n: 1 }] },
];

export const CARD_IDS: readonly CardId[] = CARDS.map((c) => c.id);
const BY_ID = new Map(CARDS.map((c) => [c.id, c]));
export function isCard(id: unknown): id is CardId { return typeof id === 'string' && BY_ID.has(id); }
export function cardOf(id: CardId): CardDef {
  const c = BY_ID.get(id);
  if (!c) throw new Error(`no such card: ${id}`);
  return c;
}
export const OWN_CARD: Record<Keeper, CardId> = { stefa: 'bucket', hnat: 'whistle', maryana: 'list', tymko: 'torch' };

/** The ten starting cards of a caretaker. */
export function startingDeck(who: Keeper): CardId[] {
  return ['change', 'change', 'change', 'change', 'change', 'change', 'mop', 'mop', 'rag', OWN_CARD[who]];
}
/** The storeroom of a night, one entry per copy. */
export function storeroom(night: NightNo): CardId[] {
  return CARDS.filter((c) => c.cost > 0 && c.from <= night).flatMap((c) => Array<CardId>(c.copies).fill(c.id));
}
/** Must the player choose something when playing it? (Those cards are left out of «Зіграти все».) */
export function needsHall(c: CardId, pick: 0 | 1 = 0): boolean {
  const d = cardOf(c);
  return (pick === 1 ? d.or ?? [] : d.effects).some((e) => e.k === 'tidy' && e.where === 'pick');
}
export function needsChoice(c: Card): boolean { return cardOf(c.c).or !== undefined || needsHall(c.c); }
export const isHall = (x: unknown): x is Hall => x === 'nature' || x === 'antiq' || x === 'home';
