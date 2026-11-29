// What a bot sees: the public part of a view, with the lands as grids (docs/PLAN.md 5, 7).
import type { Sight } from '../ai/bots';
import { tileOf } from '../content/tiles';
import type { GameView, Seat } from '../shared/types';
import { gridOf } from './land';

export function sightOf(v: GameView, seat: Seat): Sight {
  const on = v.options.bonuses;
  return {
    size: v.rules.size,
    bonusCosy: on ? v.rules.bonusCosy : 0,
    bonusFrugal: on ? v.rules.bonusFrugal : 0,
    me: seat,
    grids: [gridOf(v.lands[0], tileOf), gridOf(v.lands[1], tileOf)],
    drowned: [v.drowned[0].length, v.drowned[1].length],
    row: v.row.map((r) => ({ tile: tileOf(r.tile), by: r.by })),
    nextRow: v.nextRow.map(tileOf),
    order: v.order.slice(),
    pick: v.pick,
  };
}
