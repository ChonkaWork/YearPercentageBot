// End-of-game scoring (classic rules): networks + longest road + longest rail + centre - errors, plus the river and lake bonuses of the
// expansions that are on. Pure.
import { CENTRE_CELLS, NETWORK_POINTS } from '../shared/constants2';
import type { Seat } from '../shared/types';
import type { Expansions, Final2, Game2State, Layout2, LineScore, NetScore, Placed2 } from '../shared/types2';
import { analyze2, routeErrors } from './graph';
import { lakeScore } from './lakes';
import { longestLine } from './longest';
import { riverScore } from './rivers';

/** Points of a network that joins `n` distinct exits (clamped to the table). */
export function netPoints(n: number): number {
  return NETWORK_POINTS[Math.max(0, Math.min(n, NETWORK_POINTS.length - 1))];
}

export interface BoardScore {
  networks: NetScore[]; netPoints: number; rail: LineScore; road: LineScore;
  centre: Final2['centre']; errors: Final2['errors']; river?: Final2['river']; lake?: Final2['lake']; total: number;
}

/** One board: every part of the score (also the notebook and the bots). `exp`: the expansions of the game (default both off). */
export function scoreBoard(layout: Layout2, pieces: Placed2[], exp?: Expansions): BoardScore {
  const an = analyze2(layout, pieces);
  const networks: NetScore[] = an.networks.map((c) => ({ exits: c.exits.slice(), cells: c.cells.slice(), points: netPoints(c.exits.length) }));
  const line = (net: 'rail' | 'road'): LineScore => {
    const cells = longestLine(pieces, net);
    return { cells, points: cells.length };
  };
  const filled = new Set(pieces.map((p) => p.cell));
  const centreCells = CENTRE_CELLS.filter((c) => filled.has(c));
  const errors = routeErrors(layout, pieces);
  const np = networks.reduce((s, n) => s + n.points, 0);
  const rail = line('rail'), road = line('road');
  const river = exp?.rivers ? riverScore(layout, pieces) : undefined;
  const lake = exp?.lakes ? lakeScore(pieces) : undefined;
  return {
    networks, netPoints: np, rail, road, centre: { cells: [...centreCells], points: centreCells.length }, errors,
    ...(river ? { river } : {}), ...(lake ? { lake } : {}),
    total: np + rail.points + road.points + centreCells.length - errors.length + (river?.points ?? 0) + (lake?.points ?? 0),
  };
}

export function finalScores(g: Game2State): [Final2, Final2] {
  const one = (s: 0 | 1): Final2 => scoreBoard(g.layout, g.players[s].pieces, g.expansions);
  return [one(0), one(1)];
}

/** Higher total; ties: fewer errors; else a shared win. */
export function decideWinner2(f: [Final2, Final2]): Seat | 'tie' {
  if (f[0].total !== f[1].total) return f[0].total > f[1].total ? 0 : 1;
  if (f[0].errors.length !== f[1].errors.length) return f[0].errors.length < f[1].errors.length ? 0 : 1;
  return 'tie';
}
