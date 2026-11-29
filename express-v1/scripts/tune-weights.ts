// Win share of candidate bot weights against the default weights (env WBASE, WOTHER, CHUH_* overrides). usage: tsx scripts/tune-weights.ts pairs.json games 'json' 'json' ...
import { applyEnv } from './lib/env';
import { readFileSync } from 'node:fs';
import { DEFAULT_WEIGHTS } from '../src/ai';
import { subjectShare } from '../src/sim/metrics';
import type { MatchResult } from '../src/sim/metrics';
import type { MapPair } from '../src/shared/types';
import { chunks, runPool } from './lib/pool';
import type { Job } from './lib/jobs';
applyEnv();
const pairs = JSON.parse(readFileSync(process.argv[2], 'utf8')) as MapPair[];
const games = Number(process.argv[3]);
const base = process.env.WBASE ? { ...DEFAULT_WEIGHTS, ...JSON.parse(process.env.WBASE) } : DEFAULT_WEIGHTS;
const otherW = process.env.WOTHER ? { ...DEFAULT_WEIGHTS, ...JSON.parse(process.env.WOTHER) } : base;
for (const c of process.argv.slice(4)) {
  const { beam, ...rest } = JSON.parse(c) as { beam?: number };
  const w = { ...base, ...rest };
  const jobs: Job[] = chunks(games, 20).map(([from, to]) => ({ kind: 'match', pairs, from, to, seedBase: 700000, subject: { level: 'strong', w, beam }, other: { level: 'strong', w: otherW } }));
  const res = (await runPool(jobs)).flat() as MatchResult[];
  const loose = res.reduce((s, m) => s + m.res.looseEnds[m.subject], 0) / res.length;
  const sc = res.reduce((s, m) => s + m.res.scores[m.subject], 0) / res.length;
  const scs = res.map((m) => m.res.scores[m.subject]);
  const mu = sc, sdv = Math.sqrt(scs.reduce((t, x) => t + (x - mu) ** 2, 0) / scs.length);
  console.log(c.padEnd(60), (subjectShare(res) * 100).toFixed(1) + '%', 'loose', loose.toFixed(1), 'score', sc.toFixed(1), 'sd', sdv.toFixed(1));
}
