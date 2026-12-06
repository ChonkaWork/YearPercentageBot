// The toasts of docs/PLAN.md 4.1 and 4.5 as a pure function of two consecutive snapshots, and the hook that shows them.
// Rejected intents are not here: `sessionHost.ts` toasts `errorText(lastError)` itself.
import { UK, fmt } from '../content/uk';
import type { Snapshot } from '../shared/session';
import { useApp } from '../state/store';
import { snapshotHooks } from './sessionHost';

export interface ToastSpec { text: string; kind: 'info' | 'error' }

const info = (text: string): ToastSpec => ({ text, kind: 'info' });

/**
 * The toasts for what happened between `prev` and `next`: a draft (to the ghost), the candle getting low and the last
 * notch, a lost or regained partner. Nothing for the first view of a game, a rematch deal or the end of the game.
 */
export function toastsFor(prev: Snapshot, next: Snapshot): ToastSpec[] {
  const out: ToastSpec[] = [];
  const a = prev.view;
  const b = next.view;
  const nameOf = (seat: 0 | 1): string => next.names[seat] ?? '';

  if (a && b && a.game === b.game && a.phase !== 'done' && b.phase !== 'done') {
    // the hand was blown away: only the one who holds the hand has anything to see
    if (b.role === 'ghost' && b.events.some((e) => e.k === 'draft' && e.seq > a.seq)) out.push(info(UK.draftDone));
    if (b.candle < a.candle) {
      if (b.candle === 0) out.push(info(UK.candleLast));
      else if (b.candle <= 2) out.push(info(UK.candleLow));
    }
  }

  // the other player drops out and comes back (online only)
  if (next.mode === 'online' && prev.status === 'game' && next.status === 'game' && next.link === 'online' && prev.link === 'online') {
    const opp = next.seat === 0 ? 1 : 0;
    if (prev.connected[opp] && !next.connected[opp]) out.push(info(fmt(UK.partnerAway, { name: nameOf(opp) })));
    else if (!prev.connected[opp] && next.connected[opp]) out.push(info(fmt(UK.partnerBack, { name: nameOf(opp) })));
  }
  return out;
}

let installed = false;

/** Shows the toasts of `toastsFor` for every snapshot the session produces. Call once at start-up. */
export function installToasts(): void {
  if (installed) return;
  installed = true;
  snapshotHooks.push((prev, next) => {
    // the game just ended: whatever is still queued is stale, the finale speaks now
    if (next.view?.phase === 'done' && prev.view?.phase !== 'done') useApp.setState({ toasts: [] });
    for (const t of toastsFor(prev, next)) useApp.getState().pushToast(t.text, t.kind);
  });
}
