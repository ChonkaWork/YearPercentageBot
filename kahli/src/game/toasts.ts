// Toasts of docs/PLAN.md 9.3 and 3.6. `toastsFor` is pure: the previous and the next snapshot in, the toasts out.
// Not here: rejected intents (sessionHost.ts toasts them), `hotseatPass` (GameScreen), the vibration of «your turn» (sessionHost.ts).
// `toastLastRound*` and the next-round toasts are WS-B's: the tiling overlay shows them when it reaches the tile.
import { UK, fmt } from '../content/uk';
import type { Snapshot } from '../shared/session';
import type { GameView, Seat } from '../shared/types';
import { useApp } from '../state/store';
import { snapshotHooks } from './sessionHost';

export interface ToastOut { text: string; /** shown only after the end-of-round playback has finished */ afterTiling?: boolean }

const nameOf = (snap: Snapshot, seat: Seat): string => snap.names[seat] ?? UK.hotseatNames[seat];

/** Same game, and a draft view on both sides; a new round or a new game is not «it became my turn». */
function becameMyTurn(a: GameView, b: GameView): boolean {
  return a.game === b.game && a.round === b.round && a.phase === 'draft' && b.phase === 'draft' && !a.yourTurn && b.yourTurn;
}

export function toastsFor(prev: Snapshot, next: Snapshot): ToastOut[] {
  const out: ToastOut[] = [];
  const a = prev.view;
  const b = next.view;

  // the partner's connection (online only, and only while my own link is fine)
  if (next.mode === 'online' && next.status === 'game' && prev.status === 'game' && prev.link === 'online' && next.link === 'online') {
    const other = (1 - next.seat) as Seat;
    if (prev.connected[other] && !next.connected[other]) out.push({ text: fmt(UK.partnerAway, { name: nameOf(next, other) }) });
    if (!prev.connected[other] && next.connected[other]) out.push({ text: fmt(UK.partnerBack, { name: nameOf(next, other) }) });
  }
  if (!a || !b || a.game !== b.game) return out;

  const hot = next.mode === 'hotseat';
  if (!hot && becameMyTurn(a, b)) out.push({ text: UK.toastYourTurn, afterTiling: true });   // the opponent may open the next round while I still watch the points

  for (const e of b.log) {
    if (e.seq <= a.seq) continue;
    if (e.k === 'pick' && e.rooster) {
      out.push({ text: !hot && e.seat === b.you ? UK.toastRoosterYou : fmt(UK.toastRoosterTheirs, { name: nameOf(next, e.seat) }) });
    } else if (e.k === 'round' && e.refilled) {
      out.push({ text: UK.toastRefill, afterTiling: true });
    }
  }
  return out;
}

let pending: string[] = [];
let waiting: (() => void) | null = null;

/** Pushes now, or once the end-of-round playback is over (the playback is the store's `tiling`). */
function pushWhenFree(text: string): void {
  const st = useApp.getState();
  if (!(st.tiling as unknown)) { st.pushToast(text); return; }
  pending.push(text);
  if (waiting) return;
  waiting = useApp.subscribe((s) => {
    if (s.tiling as unknown) return;
    const texts = pending;
    pending = [];
    waiting?.();
    waiting = null;
    for (const t of texts) s.pushToast(t);
  });
}

export function installToasts(): void {
  // the playback of the last round ends in the reveal: a «last round» toast must not sit over its headline
  useApp.subscribe((s, prev) => {
    if (prev.tiling && !s.tiling && s.snap.view?.phase === 'done' && s.toasts.length > 0) useApp.setState({ toasts: [] });
  });
  // «your turn» from the last pick of a round is stale once the playback is up
  useApp.subscribe((s, prev) => {
    if (!prev.tiling && s.tiling && s.toasts.some((t) => t.text === UK.toastYourTurn)) useApp.setState({ toasts: s.toasts.filter((t) => t.text !== UK.toastYourTurn) });
  });
  snapshotHooks.push((prev, next) => {
    for (const t of toastsFor(prev, next)) {
      // the playback is created by another hook of the same snapshot: look after all of them have run
      if (t.afterTiling) setTimeout(() => pushWhenFree(t.text), 0);
      else useApp.getState().pushToast(t.text);
    }
  });
}
