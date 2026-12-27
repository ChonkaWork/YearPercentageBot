// A turn is shown, not just applied (docs/PLAN.md 6): the steps between two views and what stands on the table during each.
// Pure; the timers live in src/ui/game/playbackControl.ts.
import { entriesBetween, type Shown } from '../engine/replay';
import type { CardId, GameView, LogEntry, Rules } from '../shared/types';

export interface Step { entry: LogEntry; ms: number }

/** Between two steps under reduced motion. */
export const STILL_MS = 150;
const PER_PERSON = 80;

export function stepMs(e: LogEntry): number {
  switch (e.k) {
    case 'call': return 300 + PER_PERSON * e.cards.length;
    case 'lure': return 450;
    case 'task': return 500 + PER_PERSON * e.crew.length;
    case 'back': return 250 + PER_PERSON * e.cards.length;
    case 'leave': return 250;
    case 'open': return 300;
    case 'arrive': return 250;
    case 'last': return 600;
    case 'pass': case 'start': return 0;
  }
}

/** Null: show the new view at once. */
export function playbackOf(rules: Rules, shown: GameView | null, next: GameView): Step[] | null {
  const entries = entriesBetween(rules, shown, next);
  if (!entries || entries.every((e) => stepMs(e) === 0)) return null;
  return entries.map((entry) => ({ entry, ms: stepMs(entry) }));
}

/** How many turns are still to be shown: beyond two it is better to jump to the newest view. */
export function turnsWaiting(steps: readonly Step[]): number {
  return new Set(steps.filter((s) => s.entry.k === 'call' || s.entry.k === 'lure' || s.entry.k === 'pass').map((s) => s.entry.turn)).size;
}

/**
 * The table as drawn while `entry` plays. The path holds eight places, so those whom the following `leave` pushes out go
 * while the others are still coming; `rest` = the entries after this one.
 */
export function drawn(table: Shown, entry: LogEntry, rest: readonly LogEntry[]): Shown {
  if (entry.k !== 'arrive' && entry.k !== 'task' && entry.k !== 'back' && entry.k !== 'last') return table;
  const gone = new Set<CardId>();
  for (const e of rest) {
    if (e.k === 'leave') e.cards.forEach((c) => gone.add(c));
    else if (e.k !== 'back' && e.k !== 'last') break;
  }
  return gone.size ? { ...table, row: table.row.filter((c) => !gone.has(c)) } : table;
}
