// Job definitions shared by the worker threads and the in-process fallback.
import { playGame, playPaired } from '../../src/sim/runner';
import type { BotSpec, GameResult } from '../../src/sim/runner';
import type { MatchResult } from '../../src/sim/metrics';
import type { PairedGame } from '../../src/content/fairness';
import type { MapPair, Seat } from '../../src/shared/types';

export type Job =
  | { kind: 'paired'; pair: MapPair; bot: BotSpec; seeds: number[] }
  | { kind: 'mirror'; pairs: MapPair[]; from: number; to: number; seedBase: number; botA: BotSpec; botB: BotSpec }
  | { kind: 'match'; pairs: MapPair[]; from: number; to: number; seedBase: number; subject: BotSpec; other: BotSpec };

export type JobResult = PairedGame[] | GameResult[] | MatchResult[];

/** Game index i: pair i % P; seat 0 plays map B on every second lap through the pairs; the subject sits in seat 0 on every second pair of laps. */
export function matchGame(i: number, pairs: MapPair[]): { pair: MapPair; swap: boolean; subjectSeat: Seat } {
  const P = pairs.length, lap = Math.floor(i / P);
  return { pair: pairs[i % P], swap: lap % 2 === 1, subjectSeat: (Math.floor(lap / 2) % 2) as Seat };
}

export function runJob(job: Job): JobResult {
  if (job.kind === 'paired') {
    return job.seeds.map((seed) => {
      const { a, res } = playPaired(seed, job.pair, job.bot);
      const swap = res.swap;
      const sa = swap ? 1 : 0, sb = swap ? 0 : 1;
      return { seed, a, scoreA: res.scores[sa], scoreB: res.scores[sb], looseA: res.looseEnds[sa], looseB: res.looseEnds[sb],
        skippedA: res.skipped[sa], skippedB: res.skipped[sb] };
    });
  }
  if (job.kind === 'mirror') {
    const out: GameResult[] = [];
    for (let i = job.from; i < job.to; i++) {
      const { pair, swap } = matchGame(i, job.pairs);
      out.push(playGame(job.seedBase + i, pair, swap, job.botA, job.botB));
    }
    return out;
  }
  const out: MatchResult[] = [];
  for (let i = job.from; i < job.to; i++) {
    const { pair, swap, subjectSeat } = matchGame(i, job.pairs);
    const bots = subjectSeat === 0 ? [job.subject, job.other] : [job.other, job.subject];
    out.push({ res: playGame(job.seedBase + i, pair, swap, bots[0], bots[1]), subject: subjectSeat });
  }
  return out;
}
