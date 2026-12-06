// The staged reveal after a pick (docs/PLAN.md 4.4) as pure functions: what to show and when.
// The view of a right pick already holds the next spread, so the plan carries everything needed to draw the OLD round.
import { fmt, UK } from '../content/uk.ts';
import type { GameEvent, GameView } from '../shared/types.ts';

export type Stage = 'lift' | 'verdict' | 'settle' | 'done';

export interface RevealPlan {
  seq: number;              // seq of the pick event
  round: number;            // the round the pick belongs to (the one to keep on screen)
  card: number;
  hit: boolean;
  first: boolean;           // a hit with the very first dream of this memory
  visions: number;          // dreams that were on the table when the pick was made
  outBefore: number[];      // wrong picks of that round made before this one
  line: number;             // seq % 4: which of the four lines
  endsGame: boolean;        // the pick won the game or burned the last notch
}
export interface Step { at: number; stage: Stage }

/** Timeline in ms from the pick (4.4). */
export const TIMES = { verdict: 900, settle: 2400, done: 3200 } as const;
/** Under prefers-reduced-motion: no movement, a cross-fade to the end state, then the input is free. */
export const TIMES_REDUCED = { verdict: 0, settle: 300, done: 1500 } as const;

type PickEvent = Extract<GameEvent, { k: 'pick' }>;

/** The last pick the screen has not played yet (several at once after a reconnect: only the last one is replayed). */
export function planReveal(view: GameView, seenSeq: number): RevealPlan | null {
  let ev: PickEvent | null = null;
  for (const e of view.events) if (e.k === 'pick' && e.seq > seenSeq) ev = e;
  if (!ev) return null;
  const round = view.rounds[ev.round];
  if (!round) return null;
  const at = round.out.indexOf(ev.card);
  const outBefore = ev.hit ? round.out.slice() : at >= 0 ? round.out.slice(0, at) : round.out.slice();
  const endedAfter = view.events.some((e) => e.k === 'end' && e.seq > ev!.seq && e.round === ev!.round);
  return {
    seq: ev.seq, round: ev.round, card: ev.card, hit: ev.hit, first: ev.hit && outBefore.length === 0,
    visions: Math.min(round.visions.length, outBefore.length + 1), outBefore, line: ev.seq % 4, endsGame: endedAfter,
  };
}

export function hasUnseenPick(view: GameView, seenSeq: number): boolean {
  return planReveal(view, seenSeq) !== null;
}

export function stepsFor(plan: RevealPlan, reduced: boolean): Step[] {
  const t = reduced ? TIMES_REDUCED : TIMES;
  const steps: Step[] = reduced ? [] : [{ at: 0, stage: 'lift' }];
  steps.push({ at: t.verdict, stage: 'verdict' });
  // a wrong pick has nothing to slide away: the dimming just lifts, so `settle` is only a marker
  steps.push({ at: t.settle, stage: 'settle' });
  steps.push({ at: t.done, stage: 'done' });
  void plan;
  return steps;
}

/** The stage that is current `ms` after the pick. */
export function stageAt(plan: RevealPlan, ms: number, reduced: boolean): Stage {
  let cur: Stage = reduced ? 'verdict' : 'lift';
  for (const s of stepsFor(plan, reduced)) if (ms >= s.at) cur = s.stage;
  return cur;
}

/** The line shown at the verdict, for the medium (or the one phone) and for the ghost. */
export function verdictLine(plan: RevealPlan, ghost: boolean, mediumName: string): { main: string; extra: string | null } {
  if (ghost) {
    return { main: fmt(plan.hit ? UK.revealGhostHit : UK.revealGhostMiss, { name: mediumName }), extra: null };
  }
  return { main: plan.hit ? UK.revealHit[plan.line] : UK.revealMiss[plan.line], extra: plan.first ? UK.revealHitFirst : null };
}

/** Vibration for the verdict: a double tick for a right pick, one long one for a wrong pick (4.4). */
export const vibrationFor = (hit: boolean): number | number[] => (hit ? [30, 60, 30] : 220);
