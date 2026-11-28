// End-of-game scoring (PLAN-V2 2.6, 2.7, 2.8). Pure.
import type { Seat } from '../shared/types';
import type { Final2, Game2State, Layout2, LineScore, NetScore, Placed2 } from '../shared/types2';
import { analyze2 } from './graph';
import { longestLine } from './longest';
import { netPoints, TUNING2 } from './tuning';
import { CASTLE_CELLS } from '../shared/constants2';

export interface BoardScore { networks: NetScore[]; netPoints: number; rail: LineScore; road: LineScore;
  castle: Final2['castle']; loose: Final2['loose'] }

/** One board, no ribbons, no quests (notebook, bots). */
export function scoreBoard(layout: Layout2, pieces: Placed2[]): BoardScore {
  const an = analyze2(layout, pieces);
  const networks: NetScore[] = an.networks.map((c) => ({ exits: c.exits.slice(), cells: c.cells.slice(), points: netPoints(c.exits.length) }));
  const line = (net: 'rail' | 'road'): LineScore => {
    const cells = longestLine(pieces, net);
    return { cells, points: cells.length * TUNING2.LINE_POINT };
  };
  const full = an.lit.length === CASTLE_CELLS.length;
  return {
    networks, netPoints: networks.reduce((s, n) => s + n.points, 0),
    rail: line('rail'), road: line('road'),
    castle: { cells: an.lit, full, points: an.lit.length * TUNING2.CASTLE_CELL + (full ? TUNING2.CASTLE_FULL : 0) },
    loose: an.loose,
  };
}

/** The three quests in game order: round of fulfilment and the points it pays (6 first or tied, 3 second, 0 never). */
export function questPoints(g: Game2State, seat: Seat): Final2['quests'] {
  const mine = g.players[seat].questsDone, theirs = g.players[seat === 0 ? 1 : 0].questsDone;
  return g.quests.map((id) => {
    const round = mine[id] ?? null;
    if (round === null) return { id, round, points: 0 };
    const other = theirs[id];
    return { id, round, points: other !== undefined && other < round ? TUNING2.QUEST_SECOND : TUNING2.QUEST_FIRST };
  });
}

function ribbons(a: number, b: number): [number, number] {
  if (Math.max(a, b) < TUNING2.RIBBON_MIN) return [0, 0];
  if (a === b) return [TUNING2.RIBBON_TIE, TUNING2.RIBBON_TIE];
  return a > b ? [TUNING2.RIBBON, 0] : [0, TUNING2.RIBBON];
}

export function finalScores(g: Game2State): [Final2, Final2] {
  const bs = [scoreBoard(g.layout, g.players[0].pieces), scoreBoard(g.layout, g.players[1].pieces)];
  const rail = ribbons(bs[0].rail.cells.length, bs[1].rail.cells.length);
  const road = ribbons(bs[0].road.cells.length, bs[1].road.cells.length);
  const one = (s: 0 | 1): Final2 => {
    const b = bs[s];
    const quests = questPoints(g, s);
    const qp = quests.reduce((t, q) => t + q.points, 0);
    return {
      networks: b.networks, netPoints: b.netPoints, rail: b.rail, road: b.road,
      railRibbon: rail[s], roadRibbon: road[s], castle: b.castle, quests, questPoints: qp, loose: b.loose,
      total: b.netPoints + b.rail.points + b.road.points + rail[s] + road[s] + b.castle.points + qp - b.loose.length * TUNING2.LOOSE2,
    };
  };
  return [one(0), one(1)];
}

/** Higher total; ties: fewer loose ends, then more exits in the largest network, else a shared win. */
export function decideWinner2(f: [Final2, Final2]): Seat | 'tie' {
  const keys = (x: Final2): number[] => [x.total, -x.loose.length, x.networks[0]?.exits.length ?? 0];
  const a = keys(f[0]), b = keys(f[1]);
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i] ? 0 : 1;
  return 'tie';
}
