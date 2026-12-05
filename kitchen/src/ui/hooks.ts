import { UK } from '../content/uk';
import { nameOf, type Who } from '../game/logLines';
import { otherSeat } from '../game/helpers';
import { useStage, type Display } from '../game/player';
import { useApp } from '../state/store';
import type { GameView, Seat } from '../shared/types';

export interface TableCtx {
  v: GameView;
  me: Seat;                 // whose kitchen is at the bottom
  them: Seat;
  t: Pick<GameView, 'coins' | 'cards' | 'marks' | 'supply'>;   // what is on screen (display values while a throw plays)
  hot: boolean;
  who: Who;
  name(seat: Seat): string;
  busy: boolean;
  display: Display | null;
}

/** The game on screen: the view, with the display table of the player while the queue plays. */
export function useTable(): TableCtx | null {
  const snap = useApp((s) => s.snap);
  const display = useStage((s) => s.display);
  const persp = useStage((s) => s.persp);
  const busy = useStage((s) => s.busy);
  const v = snap.view;
  if (!v) return null;
  const hot = snap.mode === 'hotseat';
  const me = persp ?? v.you;
  const who: Who = { names: snap.names, you: hot ? null : v.you };
  return { v, me, them: otherSeat(me), t: display ?? v, hot, who, name: (s) => nameOf(who, s), busy, display };
}

export const youLabel = (hot: boolean): string => (hot ? '' : UK.seatYou);
