// Taking dye by tapping jars (docs/PLAN.md 4.1) and the dead-end test (5.3). Pure.
import { RULES } from '../content/cards.ts';
import { priceOf } from '../engine/cost.ts';
import { cardDef, CONTENT } from '../engine/engine.ts';
import { COLORS, type Color, type GameView, type Rules, type TokenCount } from '../shared/types.ts';

/** Which toast explains a refusal (UK.toastPairLow, toastBankEmpty, toastTakeFull). */
export type TakeToast = 'pairLow' | 'bankEmpty' | 'takeFull';
export interface TapResult { pick: Color[]; toast: TakeToast | null }

/** What a tap on the jar of `c` does to the pick in progress. */
export function tapJar(pick: readonly Color[], c: Color, bank: TokenCount, rules: Rules = RULES): TapResult {
  const same = (p: readonly Color[]) => p.length > 0 && p.every((x) => x === c);
  if (pick.length === 1 && same(pick)) {
    if (bank[c] >= rules.pairMin) return { pick: [c, c], toast: null };       // 1. a pair
    return { pick: [], toast: 'pairLow' };                                      // 2. not enough for a pair
  }
  if (pick.length === 2 && same(pick)) return { pick: [], toast: null };       // 3. the pair is withdrawn
  if (pick.includes(c)) return { pick: pick.filter((x) => x !== c), toast: null };   // 4. one of several is withdrawn
  if (bank[c] <= 0) return { pick: [...pick], toast: 'bankEmpty' };            // 5.
  if ((pick.length === 2 && pick[0] === pick[1]) || pick.length >= rules.takeDifferent) return { pick: [...pick], toast: 'takeFull' };   // 6.
  return { pick: [...pick, c], toast: null };                                  // 7.
}

/** Is the pick still a legal take on this view? (A pick survives a reconnect only while it is.) */
export function pickLegal(pick: readonly Color[], bank: TokenCount, rules: Rules = RULES): boolean {
  if (pick.length === 0) return true;
  if (pick.length === 2 && pick[0] === pick[1]) return bank[pick[0]] >= rules.pairMin;
  if (new Set(pick).size !== pick.length || pick.length > rules.takeDifferent) return false;
  return pick.every((c) => bank[c] > 0);
}

/** Only `pass` is legal: no dye in the bank, nothing can be put aside, nothing can be painted. */
export function canOnlyPass(view: GameView): boolean {
  if (view.phase !== 'play' || !view.yourTurn || view.pending > 0) return false;
  if (COLORS.some((c) => view.bank[c] > 0)) return false;
  const me = view.players[view.you];
  const canAside = me.reserved.length < RULES.reserveLimit && (view.rows.some((r) => r.some((id) => id !== null)) || view.deckLeft.some((n) => n > 0));
  if (canAside) return false;
  const ids = [...view.rows.flat(), ...me.reserved.map((r) => r.card)];
  for (const id of ids) {
    if (id && priceOf(cardDef(CONTENT, id), me.discounts, me.tokens).affordable) return false;
  }
  return true;
}
