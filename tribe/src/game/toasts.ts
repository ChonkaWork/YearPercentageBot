// The toasts of docs/PLAN.md 9.3. `toastsFor` is pure: the previous and the next snapshot in, the toasts out.
// Not here: a rejected intent (sessionHost.ts toasts it) and `hotseatPass` (the game screen).
import { cardName, fmt, nick, UK } from '../content/theme/uk';
import { vibrate } from '../platform';
import type { Snapshot } from '../shared/session';
import type { GameView, Seat } from '../shared/types';
import { useApp } from '../state/store';
import { snapshotHooks } from './sessionHost';

export interface ToastOut {
  text: string;
  /** About the game: said only after the playback of the move is over. */
  late?: boolean;
  /** «Your turn»: the phone buzzes, and the toast is stale as soon as the turn has passed. */
  turn?: boolean;
}

const nameOf = (snap: Snapshot, seat: Seat): string => snap.names[seat] ?? UK.hotseatNames[seat]!;

const unplayed = (v: GameView): boolean => v.turnNo === 1 && !v.log.some((e) => e.k === 'call' || e.k === 'lure' || e.k === 'pass');

export function toastsFor(prev: Snapshot, next: Snapshot): ToastOut[] {
  const out: ToastOut[] = [];
  const a = prev.view;
  const b = next.view;

  // the partner's connection (online only, and only while my own link is fine)
  if (next.mode === 'online' && next.status === 'game' && prev.status === 'game' && prev.link === 'online' && next.link === 'online') {
    const other: Seat = next.seat === 0 ? 1 : 0;
    if (prev.connected[other] && !next.connected[other]) out.push({ text: fmt(UK.partnerAway, { name: nameOf(next, other) }) });
    if (!prev.connected[other] && next.connected[other]) out.push({ text: fmt(UK.partnerBack, { name: nameOf(next, other) }) });
  }
  if (!b || b.phase !== 'play') return out;
  const hot = next.mode === 'hotseat';

  // a new game: a fresh deal nobody has moved in yet
  if ((!a || a.game !== b.game) && unplayed(b)) {
    out.push(!hot && b.turn === b.you ? { text: UK.toastFirstYou, late: true } : { text: fmt(UK.toastFirst, { name: nick(nameOf(next, b.turn)) }), late: true });
    return out;
  }
  if (!a || a.game !== b.game) return out;

  for (const e of b.log) {
    if (e.seq <= a.seq) continue;
    if (e.k === 'lure' && e.seat !== b.you) out.push({ text: fmt(UK.toastLured, { name: nick(nameOf(next, e.seat)), card: cardName(e.card) }), late: true });
    else if (e.k === 'last') out.push({ text: UK.toastLast, late: true });
  }
  if (!hot && !a.yourTurn && b.yourTurn) out.push({ text: UK.toastYourTurn, late: true, turn: true });
  return out;
}

let waiting: ToastOut[] = [];
let unsubscribe: (() => void) | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

/** Says what is waiting, unless a playback is on the screen: then as soon as it is over. */
function flush(): void {
  timer = null;
  if (waiting.length === 0) return;
  const st = useApp.getState();
  if (st.play) {
    unsubscribe ??= useApp.subscribe((s) => {
      if (s.play) return;
      unsubscribe?.();
      unsubscribe = null;
      flush();
    });
    return;
  }
  const view = st.snap.view;
  const texts = waiting;
  waiting = [];
  // the end of the game is told by the reveal, not by toasts
  if (!view || view.phase !== 'play') return;
  for (const t of texts) {
    if (t.turn && !view.yourTurn) continue;
    st.pushToast(t.text);
    if (t.turn) vibrate(30);
  }
}

function onSnapshot(prev: Snapshot, next: Snapshot): void {
  // «your turn» is stale once I have moved
  if (next.view && !next.view.yourTurn && useApp.getState().toasts.some((t) => t.text === UK.toastYourTurn)) {
    useApp.setState((s) => ({ toasts: s.toasts.filter((t) => t.text !== UK.toastYourTurn) }));
  }
  for (const t of toastsFor(prev, next)) {
    if (t.late) waiting.push(t);
    else useApp.getState().pushToast(t.text);
  }
  // the playback is created by another listener of the same snapshot: look once all of them have run
  if (waiting.length > 0 && timer === null) timer = setTimeout(flush, 0);
}

export function installToasts(): void {
  if (!snapshotHooks.includes(onSnapshot)) snapshotHooks.push(onSnapshot);
}
