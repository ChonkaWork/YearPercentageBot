// npx tsx scripts/confirm-maps.ts --in candidates.json --out confirmed.json [--games 1200] [--seed 7000000]
// Re-measures given map pairs with N fresh strong-vs-strong paired games (like stage 3b of gen-maps) and pools them with the pair's earlier stats,
// so that pairs that narrowly failed the strict filter can be ranked by fairness. Writes the pairs with updated `stats`.
import { applyEnv } from './lib/env';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { summarisePaired, toPairStats } from '../src/content/fairness';
import type { PairedGame } from '../src/content/fairness';
import type { MapPair } from '../src/shared/types';
import { chunks, runPool } from './lib/pool';
import type { Job } from './lib/jobs';

applyEnv();
const args = process.argv.slice(2);
const opt = (name: string, d?: string): string | undefined => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : d; };
const input = resolve(opt('in')!), out = resolve(opt('out')!), games = Number(opt('games', '1200')), seedBase = Number(opt('seed', '7000000'));
const pairs = JSON.parse(readFileSync(input, 'utf8')) as MapPair[];
const t0 = Date.now();
for (const [i, p] of pairs.entries()) {
  const jobs: Job[] = chunks(games, 25).map(([from, to]) => ({
    kind: 'paired', pair: p, bot: { level: 'strong' }, seeds: Array.from({ length: to - from }, (_, k) => seedBase + i * 100_000 + from + k),
  }));
  const gs = (await runPool(jobs)).flat() as PairedGame[];
  const s = summarisePaired(gs);
  const before = p.stats;
  // pool with the earlier measurement (same size or more): weighted by games
  if (before) {
    const n0 = before.games, n1 = s.games, w = (a: number, b: number): number => (a * n0 + b * n1) / (n0 + n1);
    p.stats = { games: n0 + n1, winShareA: Math.round(w(before.winShareA, s.winShareA) * 1000) / 1000, meanA: Math.round(w(before.meanA, s.meanA) * 1000) / 1000,
      meanB: Math.round(w(before.meanB, s.meanB) * 1000) / 1000, sdA: Math.round(w(before.sdA, s.sdA) * 1000) / 1000, sdB: Math.round(w(before.sdB, s.sdB) * 1000) / 1000 };
  } else p.stats = toPairStats(s);
  console.log(`[${((Date.now() - t0) / 60000).toFixed(1)}m] ${p.id}: fresh ${(s.winShareA * 100).toFixed(1)}% (${s.games}); pooled ${(p.stats.winShareA * 100).toFixed(1)}% (${p.stats.games}) dMean ${(p.stats.meanA - p.stats.meanB).toFixed(2)}`);
  writeFileSync(out, JSON.stringify(pairs.slice(0, i + 1), null, 2) + '\n');
}
