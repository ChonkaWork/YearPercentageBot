// Everything the parts of the table draw from, worked out once per picture: the shown table, who may do what, what glows.
import { guideFor, points, type Guide } from '../../ai/guide.ts';
import type { Names } from '../../content/uk.ts';
import { forecast } from '../../engine/preview.ts';
import { choosing, glowOf, hallChanges, NO_GLOW, type Choosing, type Glow } from '../../game/choose.ts';
import { layoutFor, type TableLayout } from '../../game/layout.ts';
import { isMove, onStage } from '../../game/playback.ts';
import type { Mode } from '../../shared/session.ts';
import { HALLS, other, type Forecast, type GameView, type Hall, type Seat } from '../../shared/types.ts';
import type { AppState, Beat } from '../../state/store.ts';
import { drawnView } from './playbackControl.ts';

export interface Table {
  v: GameView;                          // as it is drawn
  real: GameView;                       // the newest view: what a tap would act on
  me: Seat; mate: Seat; names: Names; mode: Mode;
  L: TableLayout;
  beat: Beat | null;
  stage: boolean;                       // the danger stage is up
  museum: boolean;                      // what is shown is the museum's part of a turn, or a turn that is just ending
  busy: boolean;                        // that, or it is still to be shown: no input
  mine: boolean;                        // my part of my turn
  theirs: boolean;                      // the partner's part of their turn
  guide: Guide | null; point: boolean;
  choosing: Choosing | null;
  changes: Record<Hall, number> | null; // what the chosen card would do to each hall
  glow: Glow;
  forecast: Forecast;
  /** The place up to which a meter is outlined red. */
  reach: Record<Hall, number>;
  /** Halls that the next danger phase can fill to the brim. */
  risky: Record<Hall, boolean>;
}

const forecasts = new WeakMap<GameView, Forecast>();
export function forecastOf(v: GameView): Forecast {
  let f = forecasts.get(v);
  if (!f) { f = forecast(v); forecasts.set(v, f); }
  return f;
}
const guides = new WeakMap<GameView, Guide>();
export function guideOf(v: GameView): Guide {
  let g = guides.get(v);
  if (!g) { g = guideFor(v); guides.set(v, g); }
  return g;
}

export function tableOf(s: AppState, W: number, H: number): Table | null {
  const real = s.snap.view; const v = drawnView(s);
  if (!real || !v) return null;
  const step = s.queue[0] ?? null;
  const busy = s.queue.some((x) => !isMove(x));
  const museum = step !== null && !isMove(step) && step.head.k !== 'won';
  const stage = step !== null && (onStage(step) || (museum && s.beat !== null && step.head.k !== 'turn' && step.head.k !== 'end'));
  const open = real.phase === 'play' && !busy;
  const mine = open && real.yourTurn;
  const guide = mine ? guideOf(real) : null;
  const point = points(real) && !s.hints.off;
  const picked = open ? choosing(real, s.chosen) : null;
  const f = museum ? { halls: { nature: { min: 0, max: 0 }, antiq: { min: 0, max: 0 }, home: { min: 0, max: 0 } }, risk: 0, hall: null } : forecastOf(v);
  const reach = Object.fromEntries(HALLS.map((h) => [h, museum ? s.omen?.[h] ?? v.halls[h].mess : Math.min(v.limit, v.halls[h].mess + Math.max(0, f.halls[h].max))])) as Record<Hall, number>;
  return {
    v, real, me: v.you, mate: other(v.you), names: [s.snap.names[0] ?? '', s.snap.names[1] ?? ''], mode: s.snap.mode,
    L: layoutFor(W, H, real.setup.night === 6),
    beat: s.beat, stage, museum, busy, mine, theirs: open && !real.yourTurn, guide, point, choosing: picked,
    changes: hallChanges(real, picked),
    glow: s.queue.length > 0 && !picked ? NO_GLOW : glowOf(real, guide, point, picked, s.botWants),
    forecast: f, reach,
    risky: Object.fromEntries(HALLS.map((h) => [h, reach[h] >= v.limit])) as Record<Hall, boolean>,
  };
}
