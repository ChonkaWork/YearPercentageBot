import { describe, expect, it } from 'vitest';
import { newGame, applyIntent } from '../engine/engine';
import { viewFor } from '../engine/view';
import { fmt, UK } from '../content/uk';
import { tileOf } from '../content/tiles';
import { gridOf, legalPlacements } from '../engine/land';
import type { GameState, Seat } from '../shared/types';
import { diffToasts } from './diff';

const names: [string, string] = ['Оля', 'Андрій'];

function started(): GameState {
  let s = newGame({ seed: 7 });
  for (const seat of [0, 1] as Seat[]) { const o = applyIntent(s, seat, { t: 'ready', on: true }, 0); if (o.ok) s = o.state; }
  return s;
}
function pick(s: GameState): GameState {
  const seat = s.order[s.pick];
  const slot = s.row.find((r) => r.by === null)!;
  const t = tileOf(slot.tile);
  const g = gridOf(s.lands[seat], tileOf);
  const spot = legalPlacements(g, t, 6)[0];
  const o = spot ? applyIntent(s, seat, { t: 'place', tile: slot.tile, ...spot }, 1) : applyIntent(s, seat, { t: 'drown', tile: slot.tile }, 1);
  if (!o.ok) throw new Error(o.error);
  return o.state;
}

describe('diffToasts', () => {
  it('nothing without two play views', () => {
    expect(diffToasts(null, null, names)).toEqual([]);
    const s = started();
    expect(diffToasts(viewFor(s, 0), null, names)).toEqual([]);
  });

  it('the partner placed a tile: names and terrains; my own placement says nothing', () => {
    const s0 = started();
    const first = s0.order[0];
    const s1 = pick(s0);
    const other = (1 - first) as Seat;
    const toasts = diffToasts(viewFor(s0, other), viewFor(s1, other), names);
    expect(toasts.length).toBeGreaterThanOrEqual(1);
    expect(toasts[0]).toContain(names[first]);
    expect(diffToasts(viewFor(s0, first), viewFor(s1, first), names).filter((t) => t.includes(UK.toastYouDrowned))).toEqual([]);
  });

  it('a new round announces who picks first', () => {
    let s = started();
    const before = viewFor(s, 0);
    for (let i = 0; i < 3; i++) s = pick(s);
    const mid = viewFor(s, 0);
    s = pick(s);
    const after = viewFor(s, 0);
    expect(after.round).toBe(2);
    const t = diffToasts(mid, after, names);
    const firstName = names[after.order[0]];
    expect(t.some((x) => x === fmt(UK.toastNewRound, { n: 2, name: firstName }) || x === fmt(UK.toastNewRoundYou, { n: 2 }))).toBe(true);
    expect(before.round).toBe(1);
  });

  it('no toasts for a new game', () => {
    const a = viewFor(started(), 0);
    const b = { ...a, game: a.game + 1 };
    expect(diffToasts(a, b, names)).toEqual([]);
  });
});
