// The staged reveal at the end of the game (docs/PLAN.md 12). Pure: `revealScript(view)` lists what happens when,
// `revealFrame(script, t)` is the picture at time t. `Reveal.tsx` only drives a clock and draws the frame.
import { taskOf } from '../content/cards';
import type { GameView, Result, Seat, TaskId } from '../shared/types';

export const REVEAL_MS = {
  jobs: 1000,          // the first job drops
  job: 350,
  jobFast: 200,        // from the seventh pair on
  tie: 300,            // «equal points» to the first figure
  person: 150,
  second: 900,
  winner: 600,
  table: 1200,
  max: 9000,
} as const;

export type RevealEvent = { at: number } & (
  | { k: 'close' }
  | { k: 'noTasks'; seat: Seat }
  | { k: 'job'; seat: Seat; task: TaskId; points: number; total: number }
  | { k: 'tie' }                       // equal points: the people are counted
  | { k: 'count'; n: number }          // the n-th figure of each fire walks in
  | { k: 'second' }                    // equal points and people
  | { k: 'winner' }
  | { k: 'table' }
);

export interface RevealScript {
  events: RevealEvent[];
  ms: number;                          // when the table appears
  winner: Seat;
  decidedBy: Result['decidedBy'];
}

export function revealScript(v: GameView): RevealScript {
  const res = v.result!;
  const events: RevealEvent[] = [{ at: 0, k: 'close' }];
  const order: [Seat, Seat] = [v.opener, v.opener === 0 ? 1 : 0];
  const lists = [res.scores[0].tasks, res.scores[1].tasks];
  for (const seat of order) if (lists[seat].length === 0) events.push({ at: REVEAL_MS.jobs, k: 'noTasks', seat });
  let t: number = REVEAL_MS.jobs;
  const total: [number, number] = [0, 0];
  for (let k = 0; k < Math.max(lists[0].length, lists[1].length); k++) {
    for (const seat of order) {
      const task = lists[seat][k];
      if (task === undefined) continue;
      const points = taskOf(task).points;
      total[seat] += points;
      events.push({ at: t, k: 'job', seat, task, points, total: total[seat] });
      t += k < 6 ? REVEAL_MS.job : REVEAL_MS.jobFast;
    }
  }
  if (res.decidedBy !== 'points') {
    events.push({ at: t, k: 'tie' });
    t += REVEAL_MS.tie;
    const most = Math.max(res.scores[0].people, res.scores[1].people);
    for (let n = 1; n <= most; n++) { events.push({ at: t, k: 'count', n }); t += REVEAL_MS.person; }
    if (res.decidedBy === 'second') { events.push({ at: t, k: 'second' }); t += REVEAL_MS.second; }
  }
  t += REVEAL_MS.winner;
  events.push({ at: t, k: 'winner' });
  t += REVEAL_MS.table;
  events.push({ at: t, k: 'table' });
  // a long evening is told a little faster
  const squeeze = t > REVEAL_MS.max ? REVEAL_MS.max / t : 1;
  if (squeeze < 1) for (const e of events) e.at = Math.round(e.at * squeeze);
  return { events, ms: Math.round(t * squeeze), winner: res.winner, decidedBy: res.decidedBy };
}

export interface RevealFrame {
  jobs: [TaskId[], TaskId[]];          // the job cards that have dropped under each fire
  score: [number, number];             // the number under each fire
  noTasks: [boolean, boolean];
  tie: boolean;
  counted: number;                     // figures walked in so far (each fire shows min(counted, its people))
  second: boolean;
  winner: boolean;
}

export function revealFrame(sc: RevealScript, t: number): RevealFrame {
  const f: RevealFrame = { jobs: [[], []], score: [0, 0], noTasks: [false, false], tie: false, counted: 0, second: false, winner: false };
  for (const e of sc.events) {
    if (e.at > t) break;
    switch (e.k) {
      case 'noTasks': f.noTasks[e.seat] = true; break;
      case 'job': f.jobs[e.seat].push(e.task); f.score[e.seat] = e.total; break;
      case 'tie': f.tie = true; break;
      case 'count': f.counted = e.n; break;
      case 'second': f.second = true; break;
      case 'winner': f.winner = true; break;
      default: break;
    }
  }
  return f;
}
