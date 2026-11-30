// The context the table's components share: the view, my seat, names, sizes, and the few helpers they all need.
import { createContext, useContext } from 'react';
import { CARDS, PATRONS } from '../../content/cards';
import { TOKEN_UK, UK, fmt, plural, NOUNS } from '../../content/uk';
import { priceOf } from '../../engine/cost';
import { cardDef, CONTENT } from '../../engine/engine';
import type { Mode } from '../../shared/session';
import { COLORS, type CardDef, type CardId, type ColorCount, type GameView, type PatronDef, type PatronId, type PlayerView, type Price, type ReservedView, type Seat } from '../../shared/types';

export interface TableCtx {
  v: GameView;
  me: PlayerView;
  opp: PlayerView;
  names: [string, string];            // by seat
  myName: string;
  oppName: string;
  mode: Mode;
  live: boolean;                      // false while the socket is down: input is off
  cardW: number;
  cardH: number;
}

export const Table = createContext<TableCtx | null>(null);
export function useTable(): TableCtx {
  const t = useContext(Table);
  if (!t) throw new Error('outside the table');
  return t;
}

export const cardById = (id: CardId): CardDef => cardDef(CONTENT, id);
export const patronById = (id: PatronId): PatronDef => PATRONS.find((p) => p.id === id)!;
/** The three visitors in a fixed order (the content order), so that a visitor who has gone stays in place on both phones. */
export function patronsOfGame(v: GameView): PatronId[] {
  const all = new Set<PatronId>([...v.patrons, ...v.players[0].patrons, ...v.players[1].patrons]);
  return PATRONS.filter((p) => all.has(p.id)).map((p) => p.id);
}
/** Who has a visitor: a seat, or null while he is still at the fair. */
export function patronOwner(v: GameView, id: PatronId): Seat | null {
  return v.players[0].patrons.includes(id) ? 0 : v.players[1].patrons.includes(id) ? 1 : null;
}

export const priceFor = (me: PlayerView, id: CardId): Price => priceOf(cardById(id), me.discounts, me.tokens);
export const sumOf = (c: Partial<Record<string, number>>): number => Object.values(c).reduce<number>((a, b) => a + (b ?? 0), 0);

export function costText(cost: ColorCount): string {
  return COLORS.filter((c) => cost[c] > 0).map((c) => `${cost[c]} ${TOKEN_UK[c].name}`).join(', ') || UK.cardFree;
}
export function patronNeedText(need: ColorCount): string {
  return COLORS.filter((c) => need[c] > 0).map((c) => `${plural(need[c], NOUNS.card)} ${TOKEN_UK[c].card}`).join(', ');
}

/** Is this basket card drawn face down for whoever looks at the screen? (the opponent's blind ones; in hot seat also my own) */
export const faceDown = (r: ReservedView, mode: Mode): boolean => r.card === null || (r.blind && mode === 'hotseat');

/** The visitor who would come if I added `card` to my pysanky, and does not come now (4.2). */
export function patronBroughtBy(v: GameView, me: PlayerView, card: CardDef): PatronDef | null {
  const meets = (disc: ColorCount, p: PatronDef) => COLORS.every((c) => disc[c] >= p.need[c]);
  const after = { ...me.discounts, [card.color]: me.discounts[card.color] + 1 };
  let best: PatronDef | null = null;
  for (const id of v.patrons) {
    const p = patronById(id);
    if (meets(me.discounts, p) || !meets(after, p)) continue;
    if (!best || p.points > best.points) best = p;
  }
  return best;
}

export { CARDS, fmt, UK };
