// The staged reveal as a pure function of time (docs/PLAN.md 3.4): revealFrame(steps, elapsedMs).
import type { RevealStep } from '../../shared/types';

export const REVEAL = { lead: 500, region: 1100, bonus: 900, head: 700, end: 600 } as const;

export const stepMs = (s: RevealStep): number => (s.k === 'region' ? REVEAL.region : s.k === 'bonus' ? REVEAL.bonus : REVEAL.head);

/** Where the counter moves, in ms from the start of the step. */
function countWindow(s: RevealStep): [number, number] {
  return s.k === 'region' ? [300, 800] : s.k === 'bonus' ? [200, 600] : [200, 500];
}

/** Start time of every step; the last entry is the start of the closing hold. */
export function stepStarts(steps: readonly RevealStep[]): number[] {
  const out: number[] = [];
  let t = REVEAL.lead;
  for (const s of steps) { out.push(t); t += stepMs(s); }
  out.push(t);
  return out;
}

/** When the winner banner shows. */
export const totalMs = (steps: readonly RevealStep[]): number => stepStarts(steps)[steps.length] + REVEAL.end;

export interface RevealFrame {
  /** -1 before the first step, steps.length after the last one. */
  index: number;
  /** ms since the current step started (0 outside a step). */
  t: number;
  /** 0..1 progress through the current step. */
  progress: number;
  /** The counters to show. */
  running: [number, number];
  /** The banner and the breakdown may show. */
  finished: boolean;
}

export function revealFrame(steps: readonly RevealStep[], elapsedMs: number): RevealFrame {
  const e = Math.max(0, elapsedMs);
  const starts = stepStarts(steps);
  const endTotals: [number, number] = steps.length ? steps[steps.length - 1].running : [0, 0];
  if (e < REVEAL.lead) return { index: -1, t: 0, progress: 0, running: [0, 0], finished: false };
  for (let i = 0; i < steps.length; i++) {
    const dur = stepMs(steps[i]);
    if (e >= starts[i] + dur) continue;
    const t = e - starts[i];
    const prev: [number, number] = i > 0 ? steps[i - 1].running : [0, 0];
    const cur = steps[i].running;
    const [c0, c1] = countWindow(steps[i]);
    const k = Math.min(1, Math.max(0, (t - c0) / (c1 - c0)));
    const run = (a: number, b: number): number => Math.round(a + (b - a) * k);
    return { index: i, t, progress: t / dur, running: [run(prev[0], cur[0]), run(prev[1], cur[1])], finished: false };
  }
  return { index: steps.length, t: 0, progress: 1, running: endTotals, finished: e >= totalMs(steps) };
}

/** The final frame (skip, reduced motion, a reload in `done`). */
export const finalFrame = (steps: readonly RevealStep[]): RevealFrame => revealFrame(steps, totalMs(steps));

export type Edge = [number, number, number, number];

/** The outline of a set of cells as unit segments [x1, y1, x2, y2] in cell coordinates (cell (x, y) spans x..x+1, y..y+1). */
export function regionEdges(cells: readonly (readonly [number, number])[]): Edge[] {
  const has = new Set(cells.map(([x, y]) => `${x},${y}`));
  const out: Edge[] = [];
  for (const [x, y] of cells) {
    if (!has.has(`${x},${y - 1}`)) out.push([x, y, x + 1, y]);
    if (!has.has(`${x},${y + 1}`)) out.push([x, y + 1, x + 1, y + 1]);
    if (!has.has(`${x - 1},${y}`)) out.push([x, y, x, y + 1]);
    if (!has.has(`${x + 1},${y}`)) out.push([x + 1, y, x + 1, y + 1]);
  }
  return out;
}
