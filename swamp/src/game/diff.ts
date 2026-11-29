// Toasts derived by diffing two consecutive views (docs/PLAN.md 3.3).
import { fmt, UK } from '../content/uk';
import { tileOf } from '../content/tiles';
import { gridOf, isCosy } from '../engine/land';
import type { GameView, Seat } from '../shared/types';

const nameOf = (names: readonly (string | null)[], seat: Seat): string => names[seat] ?? '';
const cosy = (v: GameView, seat: Seat): boolean => isCosy(gridOf(v.lands[seat], tileOf));

export function diffToasts(prev: GameView | null, next: GameView | null, names: readonly (string | null)[], hotseat = false): string[] {
  if (!prev || !next) return [];
  if (prev.phase !== 'play' || next.phase !== 'play') return [];
  if (prev.game !== next.game) return [];
  const out: string[] = [];
  const sameSeat = prev.seat === next.seat;
  const last = next.last;
  if (last && last.seq !== (prev.last?.seq ?? -1) && !hotseat) {
    if (last.seat !== next.seat) {
      if (last.placed) {
        const t = tileOf(last.tile);
        out.push(fmt(UK.toastPartnerPlaced, { name: nameOf(names, last.seat), a: UK.terrains[t.a.t], b: UK.terrains[t.b.t] }));
      } else out.push(fmt(UK.toastPartnerDrowned, { name: nameOf(names, last.seat) }));
    } else if (!last.placed) out.push(UK.toastYouDrowned);
  }
  if (next.round > prev.round) {
    if (next.round === next.rules.rounds) out.push(UK.toastLastRound);
    else if (hotseat || next.order[0] !== next.seat) out.push(fmt(UK.toastNewRound, { n: next.round, name: nameOf(names, next.order[0]) }));
    else out.push(fmt(UK.toastNewRoundYou, { n: next.round }));
  }
  if (!hotseat && sameSeat && next.options.bonuses && !cosy(prev, next.seat) && cosy(next, next.seat)) out.push(UK.toastCosy);
  return out;
}
