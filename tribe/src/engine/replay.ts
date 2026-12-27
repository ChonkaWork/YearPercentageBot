// Plays log entries back onto the table a phone was showing (docs/PLAN.md 6): the pictures between the last view and the new
// one, so that a turn can be shown step by step on both phones. Pure; the log carries everything that is needed.
import type { Camp, GameView, LogEntry, Rules, Seat } from '../shared/types.ts';
import { other } from './rules.ts';

/** The part of a view that a turn changes. A GameView is a Shown as it is. */
export type Shown = Pick<GameView, 'row' | 'tasks' | 'camps' | 'deckLeft' | 'gone' | 'lastRound'>;

/** The table after one log entry. */
export function applyEntry(t: Shown, e: LogEntry): Shown {
  const without = (list: string[], cards: string[]): string[] => list.filter((c) => !cards.includes(c));
  const setCamp = (seat: Seat, f: (c: Camp) => Partial<Camp>): [Camp, Camp] => {
    const next = { ...t.camps[seat], ...f(t.camps[seat]) };
    return seat === 0 ? [next, t.camps[1]] : [t.camps[0], next];
  };
  switch (e.k) {
    case 'start': return { ...t, row: e.cards.slice() };
    case 'arrive': return { ...t, row: [...t.row, e.card], deckLeft: t.deckLeft - 1 };
    case 'last': return { ...t, lastRound: true };
    case 'call': return { ...t, row: without(t.row, e.cards), camps: setCamp(e.seat, (c) => ({ home: [...c.home, ...e.cards] })) };
    case 'lure': {
      const camps = setCamp(e.seat, (c) => ({ home: [...c.home, e.card] }));
      const foe = other(e.seat);
      camps[foe] = { ...camps[foe], home: without(camps[foe].home, [e.card]) };
      return { ...t, row: without(t.row, [e.cake]), gone: [...t.gone, e.cake], camps };
    }
    case 'pass': return t;
    case 'task': {
      const tasks = t.tasks.slice(); tasks[e.slot] = null;
      return { ...t, tasks, row: [...t.row, ...e.crew], camps: setCamp(e.seat, (c) => ({ home: without(c.home, e.crew), score: e.score, done: [...c.done, e.task] })) };
    }
    case 'back': return { ...t, row: [...t.row, ...e.cards], camps: setCamp(e.seat, (c) => ({ home: without(c.home, e.cards) })) };
    case 'leave': return { ...t, row: without(t.row, e.cards), gone: [...t.gone, ...e.cards] };
    case 'open': { const tasks = t.tasks.slice(); tasks[e.slot] = e.task; return { ...t, tasks }; }
  }
}

/**
 * The entries that lead from one view to the next, or null when they cannot be played back: another game, or the log no
 * longer reaches back to the old view (after a long time away). Then the new view is simply shown.
 */
export function entriesBetween(rules: Rules, prev: GameView | null, next: GameView): LogEntry[] | null {
  if (!prev || prev.game !== next.game || prev.seq > next.seq) return null;
  const fresh = next.log.filter((e) => e.seq > prev.seq);
  return fresh.length === next.seq - prev.seq && fresh.length <= rules.logKeep ? fresh : null;
}
