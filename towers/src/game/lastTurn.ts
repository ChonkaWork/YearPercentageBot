// Toasts that follow a new view (docs/PLAN.md 9.3) and the partner's presence. Pure: texts in, texts out.
import { POWERS } from '../content/powers.ts';
import { fmt, UK } from '../content/uk.ts';
import { posOf } from '../engine/engine.ts';
import { canClimbNow } from '../ai/search.ts';
import type { Snapshot } from '../shared/session.ts';
import type { Seat } from '../shared/types.ts';

/** The toasts for the step from `prev` to `next` (only when `seq` moved inside one game; not in hot seat). */
export function lastTurnToasts(prev: Snapshot, next: Snapshot): string[] {
  const a = prev.view;
  const b = next.view;
  if (!a || !b || next.mode === 'hotseat' || a.game !== b.game || a.seq === b.seq || b.phase === 'done' || !b.last) return [];
  const out: string[] = [];
  const them: Seat = b.you === 0 ? 1 : 0;
  const theirName = next.names[them] ?? '';
  if (b.last.seat === them && b.last.charm) {
    const power = POWERS.find((p) => p.id === b.powers[them]);
    if (power) out.push(fmt(UK.toastCharmUsed, { name: theirName, charm: power.name }));
  }
  if (b.phase !== 'pick' && !a.yourTurn && b.yourTurn) out.push(UK.toastYourTurn);
  if (b.phase === 'play' && b.last.seat === them && canClimbNow(posOf(b), them)) out.push(fmt(UK.toastThreat, { name: theirName }));
  return out;
}

/** «зникає зі зв'язку» / «знову тут» for the other seat of an online game. */
export function presenceToast(prev: Snapshot, next: Snapshot): string | null {
  if (next.mode !== 'online' || next.status !== 'game' || prev.link !== 'online' || next.link !== 'online' || prev.status !== 'game') return null;
  const them: Seat = next.seat === 0 ? 1 : 0;
  const name = next.names[them] ?? '';
  if (prev.connected[them] && !next.connected[them]) return fmt(UK.partnerAway, { name });
  if (!prev.connected[them] && next.connected[them]) return fmt(UK.partnerBack, { name });
  return null;
}
