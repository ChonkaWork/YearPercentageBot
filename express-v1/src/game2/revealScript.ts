// The reveal script of «Нічний рейс» (PLAN-V2 6.5): a pure list of steps built from a finished game. Each step says what is on stage,
// which seat gains what, the ledger row after it and the totals so far. No clock, no DOM: `revealPlayer.ts` runs it, the UI draws it.
import { buildPath2, diameterRoute, finalScores, decideWinner2, lineSteps, waveOrder, type VehiclePath } from '../engine2';
import type { Dir, Seat } from '../shared/types';
import type { Final2, Game2State, Net, QuestId } from '../shared/types2';

export type RevealCat = 'castle' | 'networks' | 'road' | 'rail' | 'ribbons' | 'quests' | 'loose' | 'total';
/** The ledger rows in screen order (the order of the stages, with the total last). */
export const REVEAL_CATS: RevealCat[] = ['castle', 'networks', 'road', 'rail', 'ribbons', 'quests', 'loose', 'total'];

export type RevealVisual =
  | { t: 'castle'; cells: number[]; full: boolean }
  | { t: 'network'; exits: number[]; wave: { cell: number; d: number }[]; ride: VehiclePath | null; points: number;
      /** Wave distance of the cell of each exit (aligned with `exits`), so the exit signs light when the wave reaches them. */
      exitAt: number[] }
  | { t: 'networksRest'; count: number; points: number }                 // networks after the third, shown as one line (count 0: none at all)
  | { t: 'line'; net: Net; cells: number[]; ride: VehiclePath | null }
  | { t: 'ribbons'; rail: [number, number]; road: [number, number]; railAward: [number, number]; roadAward: [number, number] }   // lengths and awards by seat
  | { t: 'quests'; rows: { id: QuestId; rounds: [number | null, number | null]; points: [number, number] }[] }
  | { t: 'loose'; ends: { cell: number; dir: Dir }[] }
  | { t: 'total'; winner: Seat | 'tie'; viewer: Seat; totals: [number, number] };

export interface RevealStep {
  i: number;
  cat: RevealCat;
  /** Whose board is on stage; null = both (ribbons, quests, total). */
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
  castle: 2500, network: 4000, networksRest: 2200, networksNone: 1800, line: 3500, lineShort: 2000,
  ribbons: 4000, quests: 3500, looseMin: 2500, total: 3000, reduced: 1200,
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
    castle: [null, null], networks: [null, null], road: [null, null], rail: [null, null],
    ribbons: [null, null], quests: [null, null], loose: [null, null], total: [null, null],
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

  // 1. castle
  for (const s of order) {
    const c = fin[s].castle;
    const cells = c.cells.slice().sort((a, b) => centreDist(a) - centreDist(b) || a - b);
    push('castle', s, { t: 'castle', cells, full: c.full }, only(s, c.points), MS.castle, [[s, c.points]]);
  }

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

  // 3. road, 4. rail
  for (const net of ['road', 'rail'] as const) {
    for (const s of order) {
      const line = fin[s][net];
      const pieces = g.players[s].pieces;
      const ride = line.cells.length >= 2 ? buildPath2(g.layout, pieces, lineSteps(pieces, line.cells, net)) : null;
      push(net, s, { t: 'line', net, cells: line.cells.slice(), ride }, only(s, line.points), ride ? MS.line : MS.lineShort, [[s, line.points]]);
    }
  }

  // 5. ribbons
  {
    const rail: [number, number] = [fin[0].rail.cells.length, fin[1].rail.cells.length];
    const road: [number, number] = [fin[0].road.cells.length, fin[1].road.cells.length];
    const railAward: [number, number] = [fin[0].railRibbon, fin[1].railRibbon];
    const roadAward: [number, number] = [fin[0].roadRibbon, fin[1].roadRibbon];
    const a: [number, number] = [railAward[0] + roadAward[0], railAward[1] + roadAward[1]];
    push('ribbons', null, { t: 'ribbons', rail, road, railAward, roadAward }, a, MS.ribbons, [[0, a[0]], [1, a[1]]]);
  }

  // 6. quests
  {
    const rows = g.quests.map((id, k) => ({
      id,
      rounds: [fin[0].quests[k].round, fin[1].quests[k].round] as [number | null, number | null],
      points: [fin[0].quests[k].points, fin[1].quests[k].points] as [number, number],
    }));
    const q: [number, number] = [fin[0].questPoints, fin[1].questPoints];
    push('quests', null, { t: 'quests', rows }, q, MS.quests, [[0, q[0]], [1, q[1]]]);
  }

  // 7. loose ends (the sting comes last on purpose)
  for (const s of order) {
    const ends = fin[s].loose.map((l) => ({ cell: l.cell, dir: l.dir }));
    const n = ends.length;
    const minus = fin[s].total - (fin[s].netPoints + fin[s].rail.points + fin[s].road.points + fin[s].railRibbon + fin[s].roadRibbon + fin[s].castle.points + fin[s].questPoints);
    push('loose', s, { t: 'loose', ends }, only(s, minus), Math.max(MS.looseMin, 400 + 150 * n + 800), [[s, minus]]);
  }

  // 8. total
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
