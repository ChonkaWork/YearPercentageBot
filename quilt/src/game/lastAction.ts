// Toasts from `view.last` (docs/PLAN.md 8.3). Pure: the previous and the next view in, the toasts out.
import { pieceOf, RULES } from '../content/pieces';
import { fmt, NOUNS, plural, UK } from '../content/uk';
import type { GameView, Seat } from '../shared/types';

export interface ToastSpec { text: string; kind: 'info' | 'error' }

const nameOf = (names: readonly (string | null)[], seat: Seat): string => names[seat] ?? UK.hotseatNames[seat];

/** True when the player to move changed to `next.you` with this view. */
export function becameMyTurn(prev: GameView | null, next: GameView | null): boolean {
  if (!next || !next.yourTurn || !prev || !prev.last && !next.last) return false;
  if (next.last?.seq === prev.last?.seq) return false;
  return !prev.yourTurn || prev.you !== next.you;
}

/** At most the toasts of one accepted action. Nothing for the first view a client receives (a reload must not replay history). */
export function toastsFor(prev: GameView | null, next: GameView | null, names: readonly (string | null)[], hotseat = false): ToastSpec[] {
  if (!prev || !next || !next.last || next.last.seq === prev.last?.seq || next.game !== prev.game) return [];
  const last = next.last;
  const out: ToastSpec[] = [];
  const info = (text: string): void => { out.push({ text, kind: 'info' }); };
  const actor = nameOf(names, last.seat);
  const mine = !hotseat && last.seat === next.you;

  if (!mine && !hotseat) {
    if (last.kind === 'buy' && last.piece) info(fmt(UK.logBuy, { name: actor, acc: pieceOf(last.piece).acc, threads: plural(last.paid, NOUNS.thread) }));
    else if (last.kind === 'pass') info(fmt(UK.logPass, { name: actor, threads: plural(last.earned, NOUNS.thread) }));
    else if (last.kind === 'patch') info(fmt(UK.logPatch, { name: actor }));
  }
  if (last.bells > 0) {
    const threads = plural(last.income, NOUNS.thread);
    info(mine ? fmt(UK.toastBell, { threads }) : fmt(UK.toastBellTheirs, { name: actor, threads }));
  }
  if (last.latky > 0) info(mine ? UK.toastLatkaYours : fmt(UK.toastLatkaTheirs, { name: actor }));
  if (last.cat) info(mine ? UK.toastCatYours : fmt(UK.toastCatTheirs, { name: actor }));
  if (next.phase === 'play' && last.to >= RULES.end && last.from < RULES.end) info(fmt(UK.toastArrived, { name: actor }));
  if (becameMyTurn(prev, next) && !hotseat) info(UK.toastYourTurn);
  return out;
}
