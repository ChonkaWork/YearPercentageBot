// The first-game hints (docs/PLAN.md 3.3). `tipFor` is pure: which hint belongs to this moment, given what has been seen.
// The profile (`tribe.hints` = { off, seen }) is loaded and saved by the store (`hints`, `setHints`).
import { isCake, roleOf } from '../content/cards';
import type { TipId } from '../content/theme/uk';
import { cakeOnRow, countRoles, other } from '../engine/rules';
import type { GameView, TurnPreview } from '../shared/types';

export interface TipUi {
  picked: boolean;                 // a move is being put together
  preview: TurnPreview | null;     // of that move
  spent: boolean;                  // a hint has already been shown in this turn
}
export interface Hints { off: boolean; seen: TipId[] }

export type TipSide = 'above' | 'below';
/** Where a hint points (test ids, the first found wins) and which side of it the bubble likes: the subject stays in sight. */
export const TIP_ANCHOR: Record<TipId, { ids: string[]; prefer: TipSide }> = {
  call: { ids: ['row'], prefer: 'above' },
  job: { ids: ['tasks'], prefer: 'below' },
  threat: { ids: ['tasks'], prefer: 'below' },
  crew: { ids: ['row'], prefer: 'above' },
  more: { ids: ['my-home'], prefer: 'above' },
  cake: { ids: [], prefer: 'below' },                 // the cake's own card, see anchorIds
  look: { ids: ['btn-flip'], prefer: 'above' },
  rowFull: { ids: ['row-slot-0'], prefer: 'below' },
  homeFull: { ids: ['btn-home'], prefer: 'above' },
  last: { ids: ['sun-bar'], prefer: 'below' },
};

export function anchorIds(id: TipId, view: GameView | null): string[] {
  if (id === 'cake') {
    const cake = view ? cakeOnRow(view.row) : null;
    return cake ? [`card-${cake}`] : [];
  }
  return TIP_ANCHOR[id].ids;
}

export function markSeen(h: Hints, id: TipId): Hints { return h.seen.includes(id) ? h : { ...h, seen: [...h.seen, id] }; }

export function tipFor(view: GameView | null, ui: TipUi, hints: Hints): TipId | null {
  if (!view || view.phase !== 'play' || hints.off || ui.spent) return null;
  const mine = view.yourTurn;
  const camp = view.camps[view.you];
  const foe = view.camps[other(view.you)];
  const idle = mine && !ui.picked;
  const held = countRoles(camp.home);
  const rules: [TipId, () => boolean][] = [
    ['call', () => idle && view.turnNo <= 2],
    ['job', () => ui.picked && !!ui.preview && ui.preview.possible.length > 0],
    ['threat', () => ui.picked && !!ui.preview && ui.preview.threats.length > 0 && hints.seen.includes('job')],
    ['crew', () => view.camps[0].done.length + view.camps[1].done.length === 1],
    ['more', () => idle && view.row.some((c) => { const r = roleOf(c); return r !== null && held[r] > 0; })],
    ['cake', () => idle && view.row.some(isCake) && foe.home.length > 0],
    // turns 1 and 2 are the first of each player: from turn 5 on I have made two moves
    ['look', () => idle && view.flipsLeft > 0 && view.deckLeft > 0 && view.turnNo >= 5],
    ['rowFull', () => mine && view.row.length >= 8],
    ['homeFull', () => camp.home.length >= 8],
    ['last', () => view.lastRound],
  ];
  return rules.find(([id, when]) => !hints.seen.includes(id) && when())?.[0] ?? null;
}
