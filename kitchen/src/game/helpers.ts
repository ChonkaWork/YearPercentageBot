// Small pure helpers shared by the player and the screens.
import { CONTENT } from '../content/cards';
import { buildProblem, buyProblem, markPrice } from '../engine/engine';
import type { Action, CardId, GameView, LandmarkId, Seat } from '../shared/types';

export const otherSeat = (s: Seat): Seat => (s === 0 ? 1 : 0);

/** Something this seat can buy now: a card or an upgrade (the turn is not checked). */
export function canAffordAny(v: GameView, seat: Seat): boolean {
  return CONTENT.cards.some((d) => buyProblem(CONTENT, v, seat, d.id) === null)
    || CONTENT.landmarks.some((m) => buildProblem(CONTENT, v, seat, m.id) === null);
}

export const myBuyStep = (v: GameView): boolean => v.phase === 'play' && v.yourTurn && v.step === 'buy';

export function priceOfMark(v: Pick<GameView, 'marks'>, seat: Seat, id: LandmarkId): number { return markPrice(CONTENT, v, seat, id); }
export const isFollowPrice = (v: Pick<GameView, 'marks'>, seat: Seat, id: LandmarkId): boolean =>
  markPrice(CONTENT, v, seat, id) < (CONTENT.landmarks.find((m) => m.id === id)?.cost ?? 0);

export function cardCount(v: Pick<GameView, 'cards'>, seat: Seat, id: CardId): number { return v.cards[seat][id] ?? 0; }

/** The latest throw (roll or keep) in a log, newest first search. */
export function lastThrow(log: readonly Action[]): Extract<Action, { act: 'roll' | 'keep' }> | null {
  for (let i = log.length - 1; i >= 0; i--) { const a = log[i]; if (a.act === 'roll' || a.act === 'keep') return a; }
  return null;
}

export const sumOf = (dice: readonly number[]): number => dice.reduce((x, y) => x + y, 0);
