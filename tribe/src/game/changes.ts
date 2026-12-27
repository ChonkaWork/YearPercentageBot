// «What changed» since my last turn (docs/PLAN.md 5.4). Pure: everything comes from the log of the view.
import type { CardId, GameView, LogEntry } from '../shared/types';

export interface Changes {
  entries: LogEntry[];          // everything after what I have seen
  fresh: CardId[];              // cards on the path that came in those entries
  lured: CardId | null;         // somebody who left my fire for a cake
}

/** The seq of the last entry of my latest finished turn; 0 when I have not had one. */
export function myLastSeq(view: GameView): number {
  let seq = 0;
  for (const e of view.log) if (e.seat === view.you && e.turn < view.turnNo && e.seq > seq) seq = e.seq;
  return seq;
}

export function changesSince(view: GameView, seenSeq?: number): Changes {
  const since = seenSeq ?? myLastSeq(view);
  const entries = view.log.filter((e) => e.seq > since);
  const came = new Set<CardId>();
  let lured: CardId | null = null;
  for (const e of entries) {
    if (e.k === 'arrive') came.add(e.card);
    else if (e.k === 'task') e.crew.forEach((c) => came.add(c));
    else if (e.k === 'back') e.cards.forEach((c) => came.add(c));
    else if (e.k === 'lure' && e.seat !== view.you) lured = e.card;
  }
  return { entries, fresh: view.row.filter((c) => came.has(c)), lured };
}
