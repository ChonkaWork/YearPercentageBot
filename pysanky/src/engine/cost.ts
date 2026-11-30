// Prices and counts (docs/PLAN.md 2.5). Pure helpers shared by the engine, the bots and the UI preview.
import { COLORS, TOKENS, type CardDef, type ColorCount, type Price, type TokenCount } from '../shared/types.ts';

export const zeroColors = (): ColorCount => ({ yellow: 0, red: 0, green: 0, blue: 0, black: 0 });
export const zeroTokens = (): TokenCount => ({ yellow: 0, red: 0, green: 0, blue: 0, black: 0, wax: 0 });

export function tokenCount(t: TokenCount): number {
  let n = 0;
  for (const k of TOKENS) n += t[k];
  return n;
}

/** Bought cards per colour. */
export function discountsOf(cards: readonly CardDef[]): ColorCount {
  const d = zeroColors();
  for (const c of cards) d[c.color]++;
  return d;
}

/** The price of `card` for a player with these discounts and tokens: dyes first, wax only for what is missing. */
export function priceOf(card: CardDef, discounts: ColorCount, tokens: TokenCount): Price {
  const discount = zeroColors();
  const pay = zeroTokens();
  const missing = zeroColors();
  let need = 0;
  for (const c of COLORS) {
    discount[c] = Math.min(card.cost[c], discounts[c]);
    const rest = card.cost[c] - discount[c];
    pay[c] = Math.min(rest, tokens[c]);
    missing[c] = rest - pay[c];
    need += missing[c];
  }
  const wax = Math.min(need, tokens.wax);
  pay.wax = wax;
  // the wax covers the missing dyes in ring order; what is left stays missing
  let left = wax;
  for (const c of COLORS) {
    const use = Math.min(left, missing[c]);
    missing[c] -= use;
    left -= use;
  }
  const short = need - wax;
  return { discount, pay, missing, short, affordable: short === 0 };
}
