// Picking: group → target → confirm (docs/PLAN.md 5.2). Pure; the UI keeps the result in the store.
import { shelfError, previewPick, tilesAt } from '../engine/rules';
import type { GameView, PickPreview, Rules, Source, Target, Color } from '../shared/types';

export type Sel = { from: Source; color: Color; to: Target | null };
export type WhyNot = 'whyShelfFull' | 'whyShelfColor' | 'whyRowHas';

/** Same group again → null (deselect); another group → a new selection without a target. */
export function tapGroup(_view: GameView, sel: Sel | null, from: Source, color: Color): Sel | null {
  if (sel && sel.from === from && sel.color === color) return null;
  return { from, color, to: null };
}

/** The shards always take a pick; a shelf only when `shelfError` says so, else the reason as a `UK` key. */
export function tapTarget(rules: Rules, view: GameView, sel: Sel, to: Target): { sel: Sel } | { why: WhyNot } {
  if (to === 'floor') return { sel: { ...sel, to } };
  const err = shelfError(rules, view.players[view.you], to, sel.color);
  if (err === null) return { sel: { ...sel, to } };
  if (err === 'shelf_color') return { why: 'whyShelfColor' };
  if (err === 'row_has') return { why: 'whyRowHas' };
  return { why: 'whyShelfFull' };
}

/** What the pick would do; null until a target is chosen. */
export function previewOf(rules: Rules, view: GameView, sel: Sel): PickPreview | null {
  if (sel.to === null) return null;
  return previewPick(rules, view, view.players[view.you], sel.from, sel.color, sel.to);
}

/** After a new view: the group still exists and the target still accepts it (and it is still my turn). */
export function stillLegal(rules: Rules, view: GameView, sel: Sel): boolean {
  if (view.phase !== 'draft' || !view.yourTurn) return false;
  if (tilesAt(view, sel.from, sel.color) === 0) return false;
  if (sel.to === null || sel.to === 'floor') return true;
  return shelfError(rules, view.players[view.you], sel.to, sel.color) === null;
}

/** The shelves that accept the group, for lighting them up. */
export function shelvesFor(rules: Rules, view: GameView, sel: Sel): { lit: number[]; dim: number[] } {
  const lit: number[] = [];
  const dim: number[] = [];
  for (let i = 0; i < rules.shelves.length; i++) (shelfError(rules, view.players[view.you], i, sel.color) === null ? lit : dim).push(i);
  return { lit, dim };
}
