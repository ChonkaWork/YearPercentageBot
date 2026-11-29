// What a move would do, computed from the view alone. The UI shows it before the player confirms (docs/PLAN.md 4.5).
import type { GameView, PieceDef, Rules, Seat } from '../shared/types.ts';

export interface MovePreview {
  threadAfter: number;      // after paying or spinning, and after the bells
  from: number; to: number;
  bells: number; income: number;
  latky: number;            // bonus patches picked up on the way
  next: Seat | null;        // who moves afterwards; null when the game ends with this move
}

/** `what` is a patch for a buy, or 'pass'. The actor is `view.turn`. */
export function previewMove(rules: Rules, view: GameView, what: PieceDef | 'pass'): MovePreview {
  const seat = view.turn;
  const other: Seat = seat === 0 ? 1 : 0;
  const me = view.players[seat];
  const them = view.players[other];
  const from = me.pos;
  const to = what === 'pass' ? Math.min(rules.end, them.pos + 1) : Math.min(rules.end, me.pos + what.time);
  const spiders = me.spiders + (what === 'pass' ? 0 : what.spiders);
  const bells = rules.bells.filter((b) => from < b && b <= to).length;
  const income = bells * (rules.bellBase + spiders);
  const threadAfter = me.thread + (what === 'pass' ? to - from : -what.cost) + income;
  const latky = view.latky.filter((b) => from < b && b <= to).length;
  const over = to >= rules.end && them.pos >= rules.end;
  return { threadAfter, from, to, bells, income, latky, next: over ? null : (to <= them.pos ? seat : other) };
}
