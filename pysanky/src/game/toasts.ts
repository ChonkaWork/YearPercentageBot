// The toasts of docs/PLAN.md 9.3 as a pure function of two consecutive snapshots, and the hook that shows them.
// Rejections are not here: `sessionHost.ts` toasts `errorText(lastError)` itself.
import { PATRON_UK, UK, cardName, fmt } from '../content/uk';
import { cardOf, patronOf } from '../content/cards';
import type { Snapshot } from '../shared/session';
import { useApp } from '../state/store';
import { snapshotHooks } from './sessionHost';

export interface ToastSpec { text: string; kind: 'info' | 'error' }

const info = (text: string): ToastSpec => ({ text, kind: 'info' });

/**
 * The toasts for what happened between `prev` and `next`: the entries with `seq > prev.view.seq`, then a lost or regained
 * partner. Nothing for the first view of a game, a rematch deal or the end of the game (the reveal tells that story).
 */
export function toastsFor(prev: Snapshot, next: Snapshot): ToastSpec[] {
  const out: ToastSpec[] = [];
  const a = prev.view;
  const b = next.view;
  const hot = next.mode === 'hotseat';
  const nameOf = (seat: 0 | 1): string => next.names[seat] ?? '';

  if (a && b && a.game === b.game && a.phase === 'play' && b.phase === 'play') {
    const fresh = b.log.filter((e) => e.seq > a.seq);
    for (const e of fresh) {
      if (e.k === 'patron') {
        const patron = PATRON_UK[e.patron]?.name ?? e.patron;
        const n = patronOf(e.patron).points;
        out.push(info(fmt(e.seat === b.you && !hot ? UK.toastPatronYours : UK.toastPatronTheirs, { patron, n })));
      } else if (e.k === 'last') {
        const n = b.players[e.seat].points;
        out.push(info(e.seat === b.you && !hot ? fmt(UK.toastLastRoundYou, { n }) : fmt(UK.toastLastRound, { name: nameOf(e.seat), n })));
      } else if (e.k === 'reserve' && e.from === 'deck') {
        if (hot) out.push(info(UK.hotseatDrawn));
        else if (e.seat === b.you && e.card) { const c = cardOf(e.card); out.push(info(fmt(UK.toastDrawn, { card: cardName(c.motif, c.color) }))); }
      }
    }
    // the plain «your turn» only when nothing more interesting has to be said
    if (out.length === 0 && !hot && !a.yourTurn && b.yourTurn) out.push(info(UK.toastYourTurn));
  }

  // the other player drops out and comes back (online only; the first `connected` of a lobby is not a return)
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
    // the game just ended: whatever is still queued is stale, the reveal speaks now
    if (next.view?.phase === 'done' && prev.view?.phase !== 'done') useApp.setState({ toasts: [] });
    for (const t of toastsFor(prev, next)) useApp.getState().pushToast(t.text, t.kind);
  });
}
