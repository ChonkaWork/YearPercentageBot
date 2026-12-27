// «What changed» after the opponent's move (docs/PLAN.md 5.4). Pure.
import type { Color, GameView, LogEntry, Source, Target } from '../shared/types';

export type PickEntry = Extract<LogEntry, { k: 'pick' }>;
export interface Changes {
  entry: PickEntry | null;   // the opponent's last pick since I last acted
  from: Source | null;       // where they took from
  pushed: Color[];           // kinds that arrived in the middle
  shelf: Target | null;      // where it went on their board
  rooster: boolean;
}

export function changesSince(view: GameView, sinceSeq: number): Changes {
  let entry: PickEntry | null = null;
  for (const e of view.log) if (e.k === 'pick' && e.seat !== view.you && e.seq > sinceSeq && (!entry || e.seq > entry.seq)) entry = e;
  if (!entry) return { entry: null, from: null, pushed: [], shelf: null, rooster: false };
  return { entry, from: entry.from, pushed: [...new Set(entry.pushed)], shelf: entry.to, rooster: entry.rooster };
}
