// Size experiment (docs/SIZE8-EXPERIMENT.md). One variant per process; the board size and round count come from CHUH_GRID / CHUH_ROUNDS,
// the maps from --pairs (default: the shipped ones), same-map mode always on.
//   CHUH_SAMEMAP=1 CHUH_GRID=8 CHUH_ROUNDS=8 tsx scripts/size8.ts --label B --pairs src/content/mapPairs8.json --games 1500 --out /tmp/B.json
import { readFileSync, writeFileSync } from 'node:fs';
import { applyEnv } from './lib/env';
import { MAP_PAIRS as SHIPPED } from '../src/content/maps';
import type { MapPair } from '../src/shared/types';
import { GRID, ROUNDS } from '../src/shared/constants';
import { ORDER_IDS } from '../src/engine';
import { FACES } from '../src/sim/runner';
import type { GameResult } from '../src/sim/runner';
import type { MatchResult } from '../src/sim/metrics';
import { subjectShare } from '../src/sim/metrics';
import { DEFAULT_WEIGHTS } from '../src/ai';
import { chunks, runPool } from './lib/pool';
import type { Job } from './lib/jobs';

applyEnv();
process.env.CHUH_TIME = '1';
const args = process.argv.slice(2);
const opt = (n: string): string | undefined => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };
const label = opt('label') ?? 'X', games = Number(opt('games') ?? 1500), gGames = Number(opt('greedy-games') ?? games);
const out = opt('out') ?? `/tmp/size8-${label}.json`;
const pairs: MapPair[] = opt('pairs') ? (JSON.parse(readFileSync(opt('pairs')!, 'utf8')) as MapPair[]) : SHIPPED;
if (process.env.CHUH_SAMEMAP !== '1') throw new Error('set CHUH_SAMEMAP=1');
const t0 = Date.now();
const strong = { level: 'strong' as const };
// Same map + same dice + same deterministic bot = identical games (every game ties), so "close game" statistics need two different
// players: the standard strong bot against a second strong bot with a different style (fewer orders, more halts, shorter horizon).
const ALT = { ...DEFAULT_WEIGHTS, future: 0.4, halt: 1.1, order: 0.3, mobility: 0.1, piecesPerRound: 1.8 };
const jobs: Job[] = [], tags: string[] = [];
for (const [from, to] of chunks(games, 10)) { jobs.push({ kind: 'mirror', pairs, from, to, seedBase: 100000, botA: strong, botB: strong }); tags.push('main'); }
for (const [from, to] of chunks(gGames, 10)) { jobs.push({ kind: 'match', pairs, from, to, seedBase: 200000, subject: strong, other: { level: 'greedy' } }); tags.push('greedy'); }
for (const [from, to] of chunks(games, 10)) { jobs.push({ kind: 'match', pairs, from, to, seedBase: 300000, subject: strong, other: { level: 'strong', w: ALT } }); tags.push('duel'); }
let last = 0;
const results = await runPool(jobs, (d, n) => { if (Date.now() - last > 20000) { last = Date.now(); console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s] ${d}/${n}`); } });
const main = results.flatMap((r, i) => (tags[i] === 'main' ? (r as GameResult[]) : []));
const vs = results.flatMap((r, i) => (tags[i] === 'greedy' ? (r as MatchResult[]) : []));

const duel = results.flatMap((r, i) => (tags[i] === 'duel' ? (r as MatchResult[]) : []));
const seats = (f: (r: GameResult, s: 0 | 1) => number): number[] => main.flatMap((r) => [f(r, 0), f(r, 1)]);
const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const sd = (xs: number[]): number => { const m = mean(xs); return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, xs.length - 1)); };
const scores = seats((r, s) => r.scores[s]);
const four = seats((r, s) => r.allFour[s]);
const dist: Record<string, number> = {};
for (let k = 0; k <= ROUNDS; k++) dist[k === 0 ? 'never' : `r${k}`] = four.filter((x) => x === k).length / four.length;
const fourDone = four.filter((x) => x > 0);
const pos = seats((r, s) => r.deliveryPts[s] + r.haltPts[s] + r.orderPts[s]);
const posTot = pos.reduce((a, b) => a + b, 0);
const sumOf = (f: (r: GameResult, s: 0 | 1) => number): number => seats(f).reduce((a, b) => a + b, 0);
const faces = FACES.map((f, i) => {
  const rolled = main.reduce((a, r) => a + r.faceRolled[i], 0), sk = main.reduce((a, r) => a + r.faceSkipped[i], 0);
  return { face: f, rolled, skipRate: rolled ? sk / rolled : 0 };
});
const orders = ORDER_IDS.map((id) => {
  const g = main.filter((r) => r.orders.includes(id));
  const one = g.filter((r) => r.ordersDone.some((d) => d[r.orders.indexOf(id)] > 0)).length;
  const per = g.flatMap((r) => [0, 1].map((s) => r.ordersDone[s][r.orders.indexOf(id)] > 0));
  return { order: id, inPlay: g.length, byOne: g.length ? one / g.length : 0, perPlayer: mean(per.map(Number)) };
});
const free = GRID * GRID - 9;
const res = {
  label, grid: GRID, rounds: ROUNDS, maps: pairs.length * 2, games: main.length, greedyGames: vs.length,
  meanScore: mean(scores), sdScore: sd(scores),
  mirrorClose5: mean(main.map((r) => Number(Math.abs(r.scores[0] - r.scores[1]) < 5))),
  duelGames: duel.length, duelMeanScore: mean(duel.flatMap((m) => m.res.scores)), duelSdScore: sd(duel.flatMap((m) => m.res.scores)),
  close5: mean(duel.map((m) => Number(Math.abs(m.res.scores[0] - m.res.scores[1]) < 5))),
  tie: mean(duel.map((m) => Number(m.res.scores[0] === m.res.scores[1]))),
  duelStandardShare: subjectShare(duel),
  duelMeanMargin: mean(duel.map((m) => Math.abs(m.res.scores[0] - m.res.scores[1]))),
  strongVsGreedy: subjectShare(vs),
  allFourDist: dist, allFourMean: mean(fourDone), allFourBy4: four.filter((x) => x > 0 && x <= 4).length / four.length,
  allFourBy6: four.filter((x) => x > 0 && x <= 6).length / four.length, allFourNever: dist.never,
  housesEnd: mean(seats((r, s) => r.colours[s])),
  share: { deliveries: sumOf((r, s) => r.deliveryPts[s]) / posTot, halts: sumOf((r, s) => r.haltPts[s]) / posTot, orders: sumOf((r, s) => r.orderPts[s]) / posTot },
  pts: { deliveries: mean(seats((r, s) => r.deliveryPts[s])), halts: mean(seats((r, s) => r.haltPts[s])), orders: mean(seats((r, s) => r.orderPts[s])) },
  looseEnds: mean(seats((r, s) => r.looseEnds[s])),
  boardFill: mean(seats((r, s) => r.pieces[s] / free)), piecesEnd: mean(seats((r, s) => r.pieces[s])),
  skippedPerPlayer: mean(seats((r, s) => r.skipped[s])),
  faces, orders,
  botMsPerTurn: sumOf((r, s) => r.botMs[s]) / sumOf((r, s) => r.botCalls[s]),
  seconds: (Date.now() - t0) / 1000,
};
writeFileSync(out, JSON.stringify(res, null, 2));
console.log(JSON.stringify({ ...res, faces: undefined, orders: undefined, allFourDist: undefined }, null, 1));
