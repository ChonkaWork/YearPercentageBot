// Job definitions shared by the worker threads and the in-process fallback.
import { matchGame2, runBatch2 } from '../../src/sim2/runner';
import type { BotSpec2, GameResult2, MatchResult2 } from '../../src/sim2/runner';
import type { Expansions } from '../../src/shared/types2';

export type Job2 =
  | { kind: 'mirror'; from: number; to: number; seedBase: number; a: BotSpec2; b: BotSpec2; expansions?: Expansions }
  | { kind: 'match'; from: number; to: number; seedBase: number; subject: BotSpec2; other: BotSpec2; expansions?: Expansions };
export type JobResult2 = GameResult2[] | MatchResult2[];

export function runJob2(job: Job2): JobResult2 {
  if (job.kind === 'mirror') return runBatch2(job.from, job.to, job.seedBase, job.a, job.b, job.expansions);
  const out: MatchResult2[] = [];
  for (let i = job.from; i < job.to; i++) out.push(matchGame2(i, job.seedBase, job.subject, job.other, job.expansions));
  return out;
}
