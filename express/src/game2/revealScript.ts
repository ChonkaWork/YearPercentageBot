// The reveal script of «Нічний рейс» (classic rules): a pure list of steps built from a finished game. Each step says what is on stage,
// which seat gains what, the ledger row after it and the totals so far. No clock, no DOM: `revealPlayer.ts` runs it, the UI draws it.
import { buildPath2, diameterRoute, finalScores, decideWinner2, lineSteps, waveOrder, type VehiclePath } from '../engine2';
import type { Dir, Seat } from '../shared/types';
import type { Final2, Game2State, Net } from '../shared/types2';

export type RevealCat = 'networks' | 'road' | 'rail' | 'centre' | 'river' | 'lake' | 'errors' | 'total';
/** The ledger rows of a game without expansions, in screen order (the order of the stages, with the total last). */
export const REVEAL_CATS: RevealCat[] = ['networks', 'road', 'rail', 'centre', 'errors', 'total'];
/** The ledger rows of a game: the river and lake rows (after the centre, before the errors) only for the expansions that are on. */
export const revealCatsOf = (e: { rivers: boolean; lakes: boolean }): RevealCat[] =>
  ['networks', 'road', 'rail', 'centre', ...(e.rivers ? ['river' as const] : []), ...(e.lakes ? ['lake' as const] : []), 'errors', 'total'];

export type RevealVisual =
  | { t: 'centre'; cells: number[] }
  | { t: 'river'; cells: number[]; bonus: number }                       // the scoring river in travel order; `bonus` 3 for both ends at the edge
  | { t: 'lake'; cells: number[] }                                      // the smallest lake
  | { t: 'network'; exits: number[]; wave: { cell: number; d: number }[]; ride: VehiclePath | null; points: number;
      /** Wave distance of the cell of each exit (aligned with `exits`), so the exit signs light when the wave reaches them. */
      exitAt: number[] }
  | { t: 'networksRest'; count: number; points: number }                 // networks after the third, shown as one line (count 0: none at all)
  | { t: 'line'; net: Net; cells: number[]; ride: VehiclePath | null }
  | { t: 'errors'; ends: { cell: number; dir: Dir }[] }
  | { t: 'total'; winner: Seat | 'tie'; viewer: Seat; totals: [number, number] };

export interface RevealStep {
  i: number;
  cat: RevealCat;
  /** Whose board is on stage; null = both (total). */
  seat: Seat | null;
  visual: RevealVisual;
  /** Points this step adds, by seat. */
  delta: [number, number];
  /** The ledger row after this step (null = still hidden). Values are by seat. */
  ledger: { cat: RevealCat; value: [number | null, number | null] };
  /** Totals after this step. */
  running: [number, number];
  /** Nominal duration in milliseconds. */
  ms: number;
}

/** Nominal durations (PLAN-V2 6.5 table). */
export const MS = {
  centre: 2500, network: 4000, networksRest: 2200, networksNone: 1800, line: 3500, lineShort: 2000,
  errorsMin: 2500, total: 3000, reduced: 1200,
} as const;
/** How many networks get a step of their own; the rest is one line. */
export const NETWORK_STEPS = 3;

const centreDist = (c: number): number => Math.abs((c % 7) - 3) + Math.abs(Math.floor(c / 7) - 3);

export function buildRevealScript(g: Game2State, viewer: Seat, o: { reduced?: boolean } = {}): RevealStep[] {
  const reduced = !!o.reduced;
  const fin: [Final2, Final2] = g.final ?? finalScores(g);
  const winner = g.winner ?? decideWinner2(fin);
  const order: Seat[] = viewer === 0 ? [0, 1] : [1, 0];
  const ledgerVals: Record<RevealCat, [number | null, number | null]> = {
    networks: [null, null], road: [null, null], rail: [null, null], centre: [null, null], river: [null, null], lake: [null, null],
    errors: [null, null], total: [null, null],
  };
  const running: [number, number] = [0, 0];
  const steps: RevealStep[] = [];

  const push = (cat: RevealCat, seat: Seat | null, visual: RevealVisual, delta: [number, number], ms: number, set: Array<[Seat, number]>): void => {
    for (const [s, v] of set) ledgerVals[cat][s] = cat === 'networks' ? (ledgerVals[cat][s] ?? 0) + v : v;
    running[0] += delta[0];
    running[1] += delta[1];
    steps.push({
      i: steps.length, cat, seat, visual, delta, running: [running[0], running[1]],
      ledger: { cat, value: [ledgerVals[cat][0], ledgerVals[cat][1]] }, ms: reduced ? MS.reduced : ms,
    });
  };
  const only = (seat: Seat, v: number): [number, number] => (seat === 0 ? [v, 0] : [0, v]);

  // 2. networks
  for (const s of order) {
    const pieces = g.players[s].pieces;
    const nets = fin[s].networks;
    nets.slice(0, NETWORK_STEPS).forEach((n) => {
      const wave = waveOrder(g.layout, pieces, n);
      const dOf = new Map(wave.map((w) => [w.cell, w.d]));
      const rs = diameterRoute(g.layout, pieces, n);
      push('networks', s, {
        t: 'network', exits: n.exits.slice(), wave, points: n.points,
        ride: rs.length > 0 ? buildPath2(g.layout, pieces, rs) : null,
        exitAt: n.exits.map((slot) => dOf.get(g.layout.exits[slot].cell) ?? 0),
      }, only(s, n.points), MS.network, [[s, n.points]]);
    });
    if (nets.length > NETWORK_STEPS) {
      const rest = nets.slice(NETWORK_STEPS);
      const p = rest.reduce((t, n) => t + n.points, 0);
      push('networks', s, { t: 'networksRest', count: rest.length, points: p }, only(s, p), MS.networksRest, [[s, p]]);
    } else if (nets.length === 0) {
      push('networks', s, { t: 'networksRest', count: 0, points: 0 }, [0, 0], MS.networksNone, [[s, 0]]);
    }
  }

  // 2b. road and rail
  for (const net of ['road', 'rail'] as const) {
    for (const s of order) {
      const line = fin[s][net];
      const pieces = g.players[s].pieces;
      const ride = line.cells.length >= 2 ? buildPath2(g.layout, pieces, lineSteps(pieces, line.cells, net)) : null;
      push(net, s, { t: 'line', net, cells: line.cells.slice(), ride }, only(s, line.points), ride ? MS.line : MS.lineShort, [[s, line.points]]);
    }
  }

  // 4. centre
  for (const s of order) {
    const c = fin[s].centre;
    const cells = c.cells.slice().sort((a, b) => centreDist(a) - centreDist(b) || a - b);
    push('centre', s, { t: 'centre', cells }, only(s, c.points), MS.centre, [[s, c.points]]);
  }

  // 4b. expansions: the best river, the smallest lake
  if (g.expansions.rivers) {
    for (const s of order) {
      const r = fin[s].river;
      push('river', s, { t: 'river', cells: r ? r.cells.slice() : [], bonus: r?.bonus ?? 0 }, only(s, r?.points ?? 0), MS.centre, [[s, r?.points ?? 0]]);
    }
  }
  if (g.expansions.lakes) {
    for (const s of order) {
      const l = fin[s].lake;
      push('lake', s, { t: 'lake', cells: l ? l.cells.slice() : [] }, only(s, l?.points ?? 0), MS.centre, [[s, l?.points ?? 0]]);
    }
  }

  // 5. errors (the sting comes last on purpose)
  for (const s of order) {
    const ends = fin[s].errors.map((l) => ({ cell: l.cell, dir: l.dir }));
    const n = ends.length;
    push('errors', s, { t: 'errors', ends }, only(s, 0 - n), Math.max(MS.errorsMin, 400 + 150 * n + 800), [[s, 0 - n]]);
  }

  // 6. total
  const totals: [number, number] = [fin[0].total, fin[1].total];
  ledgerVals.total = [totals[0], totals[1]];
  steps.push({
    i: steps.length, cat: 'total', seat: null, visual: { t: 'total', winner, viewer, totals }, delta: [0, 0],
    ledger: { cat: 'total', value: [totals[0], totals[1]] }, running: [running[0], running[1]], ms: reduced ? MS.reduced : MS.total,
  });
  return steps;
}

/** Nominal length of a script in milliseconds. */
export const scriptMs = (s: RevealStep[]): number => s.reduce((t, x) => t + x.ms, 0);
