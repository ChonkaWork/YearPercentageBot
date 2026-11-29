// The staged reveal at the end of the game (docs/PLAN.md 10) as a pure timeline: `revealScript` lists the timed steps,
// `frameAt` says what is on the screen at time t. Reveal.tsx only draws a frame.
import type { Cell, Result, Seat } from '../shared/types';

export type StepId = 'rooster' | 'quilts' | 'moth' | 'cat' | 'total' | 'table';

export interface Bite { at: number; seat: Seat; cell: Cell }
export interface RevealScript {
  steps: { id: StepId; at: number }[];
  bites: Bite[];
  threadMs: number;                 // how long the thread counters roll up
  catWalkMs: number;
  catTo: Seat | null;
  totalMs: number;                  // the time of the table
}

const T = { rooster: 0, quilts: 1600, moth: 2800, mothIn: 700, threadMs: 800, catWalk: 900, catToTotal: 1200, totalToTable: 800, biteCap: 180, biteSpan: 3500 };

/** `holes[seat]` are the empty cells of that quilt. `cat` is who got the cat (null: nobody). */
export function revealScript(_result: Result, holes: readonly [readonly Cell[], readonly Cell[]], cat: Seat | null = null): RevealScript {
  const total = holes[0].length + holes[1].length;
  const interval = total === 0 ? 0 : Math.min(T.biteCap, T.biteSpan / total);
  const bites: Bite[] = [];
  const idx: [number, number] = [0, 0];
  let seat: Seat = 0;
  const start = T.moth + T.mothIn;
  for (let i = 0; i < total; i++) {
    if (idx[seat] >= holes[seat].length) seat = seat === 0 ? 1 : 0;
    bites.push({ at: Math.round(start + i * interval), seat, cell: holes[seat][idx[seat]++] });
    seat = seat === 0 ? 1 : 0;
  }
  const mothEnd = total === 0 ? start + 700 : Math.round(start + total * interval) + 300;
  const catAt = mothEnd;
  const totalAt = catAt + T.catToTotal;
  const steps: RevealScript['steps'] = [
    { id: 'rooster', at: T.rooster }, { id: 'quilts', at: T.quilts }, { id: 'moth', at: T.moth },
    { id: 'cat', at: catAt }, { id: 'total', at: totalAt }, { id: 'table', at: totalAt + T.totalToTable },
  ];
  return { steps, bites, threadMs: T.threadMs, catWalkMs: T.catWalk, catTo: cat, totalMs: totalAt + T.totalToTable };
}

export interface Frame {
  step: StepId;
  threadK: number;                  // 0..1, how far the thread counters have rolled up
  bitten: [number, number];         // bites done per seat
  mothIn: boolean;
  catK: number;                     // 0..1, the cat's walk
  catLanded: boolean;
  totals: boolean;                  // the final totals are shown
}

export function frameAt(script: RevealScript, t: number): Frame {
  let step: StepId = 'rooster';
  for (const s of script.steps) if (t >= s.at) step = s.id;
  const at = (id: StepId): number => script.steps.find((s) => s.id === id)!.at;
  const bitten: [number, number] = [0, 0];
  for (const b of script.bites) if (t >= b.at) bitten[b.seat]++;
  const catAt = at('cat');
  return {
    step,
    threadK: Math.max(0, Math.min(1, (t - at('quilts')) / script.threadMs)),
    bitten,
    mothIn: t >= at('moth'),
    catK: Math.max(0, Math.min(1, (t - catAt) / script.catWalkMs)),
    catLanded: t >= catAt + script.catWalkMs,
    totals: t >= at('total'),
  };
}
