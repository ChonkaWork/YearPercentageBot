// npm run sim: strong vs strong over the shipped pairs, variant matches, strong vs greedy, greedy vs random.
import { applyEnv } from './lib/env';
// Writes docs/BALANCE.md and docs/balance.json (PLAN 4.3, 4.5).
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { MAP_PAIRS as SHIPPED } from '../src/content/maps';
import type { MapPair } from '../src/shared/types';
import { BEAM, DEFAULT_WEIGHTS, VARIANTS } from '../src/ai';
import { ORDER_IDS, TUNING } from '../src/engine';
import { MAPGEN_PARAMS } from '../src/content/mapgen';
import { buildReport, renderMarkdown } from '../src/sim/metrics';
import type { MatchResult } from '../src/sim/metrics';
import type { GameResult } from '../src/sim/runner';
import { chunks, runPool } from './lib/pool';
import type { Job } from './lib/jobs';
import { PairedGame, summarisePaired } from '../src/content/fairness';

applyEnv();
const args = process.argv.slice(2);
const num = (name: string, d: number): number => { const i = args.indexOf(`--${name}`); return i >= 0 ? Number(args[i + 1]) : d; };
const games = num('games', 3000), variantGames = num('variant-games', 600), pairGames = num('pair-games', 1200);
const noWrite = args.includes('--no-write');
const pairsArg = args.indexOf('--pairs');
const MAP_PAIRS: MapPair[] = pairsArg >= 0 ? (JSON.parse(readFileSync(args[pairsArg + 1], 'utf8')) as MapPair[]) : SHIPPED;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDirArg = args.indexOf('--out-dir');
const docsDir = outDirArg >= 0 ? args[outDirArg + 1] : join(root, 'docs');
const CHUNK = 20;
const t0 = Date.now();
const log = (s: string): void => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s] ${s}`);

const strong = { level: 'strong' as const };
const jobs: Job[] = [];
const tags: string[] = [];
const add = (tag: string, j: Job): void => { jobs.push(j); tags.push(tag); };

for (const [from, to] of chunks(games, CHUNK)) add('main', { kind: 'mirror', pairs: MAP_PAIRS, from, to, seedBase: 100000, botA: strong, botB: strong });
for (const p of MAP_PAIRS) {
  for (let i = 0; i < pairGames; i += CHUNK) {
    add(`pair:${p.id}`, { kind: 'paired', pair: p, bot: strong, seeds: Array.from({ length: Math.min(CHUNK, pairGames - i) }, (_, k) => 5_000_000 + i + k) });
  }
}
for (const [from, to] of chunks(variantGames, CHUNK)) {
  add('greedy', { kind: 'match', pairs: MAP_PAIRS, from, to, seedBase: 200000, subject: strong, other: { level: 'greedy' } });
  add('random', { kind: 'match', pairs: MAP_PAIRS, from, to, seedBase: 300000, subject: { level: 'greedy' }, other: { level: 'random' } });
  for (const [name, w] of Object.entries(VARIANTS)) {
    add(`var:${name}`, { kind: 'match', pairs: MAP_PAIRS, from, to, seedBase: 400000, subject: strong, other: { level: 'strong', w } });
  }
}
log(`${jobs.length} jobs`);
let last = 0;
const results = await runPool(jobs, (d, n) => { if (Date.now() - last > 15000) { last = Date.now(); log(`${d}/${n} jobs`); } });

const pick = <T,>(tag: string): T[] => results.flatMap((r, i) => (tags[i] === tag ? (r as unknown as T[]) : []));
const main = pick<GameResult>('main');
const pairedByPair = MAP_PAIRS.map((p) => ({ id: p.id, games: pick<PairedGame>(`pair:${p.id}`) }));
// Per-pair rows are built from paired games; adapt them to GameResult-like rows for the table.
const pairRuns: GameResult[] = [];
for (const { id, games: gs } of pairedByPair) {
  for (const g of gs) {
    pairRuns.push({
      seed: g.seed, pairId: id, swap: false, winner: g.a === 1 ? 0 : g.a === 0 ? 1 : 'tie', scores: [g.scoreA, g.scoreB],
      looseEnds: [g.looseA, g.looseB], skipped: [g.skippedA, g.skippedB], colours: [0, 0], deliveryPts: [0, 0], haltPts: [0, 0], orderPts: [0, 0],
      firstDelivery: [0, 0], orders: [], ordersDone: [[], []], faceRolled: [], faceSkipped: [], wand: [],
      allFour: [0, 0], pieces: [0, 0], botMs: [0, 0], botCalls: [0, 0],
    });
  }
}
void summarisePaired;

let commit = 'unknown';
try { commit = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim(); } catch { /* not a git checkout */ }
const constants: Record<string, unknown> = {
  DELIVERY: TUNING.DELIVERY, HALT: TUNING.HALT, ORDER_FIRST: TUNING.ORDER_FIRST, ORDER_SECOND: TUNING.ORDER_SECOND, LOOSE_END: TUNING.LOOSE_END,
  ORDER_LONG_N: TUNING.ORDER_LONG_N, ORDER_TIDY_N: TUNING.ORDER_TIDY_N, ORDER_N: TUNING.ORDER_N,
  TRACK_WEIGHTS: TUNING.TRACK_WEIGHTS, MAGIC_WEIGHTS: TUNING.MAGIC_WEIGHTS, MAPGEN: MAPGEN_PARAMS, BEAM, 'bot weights': { ...DEFAULT_WEIGHTS }, ORDER_POOL: ORDER_IDS.length,
};
const variants: Record<string, MatchResult[]> = {};
for (const name of Object.keys(VARIANTS)) variants[name] = pick<MatchResult>(`var:${name}`);
const report = buildReport({
  generated: new Date().toISOString().slice(0, 10), commit, constants, orderIds: ORDER_IDS, main, pairRuns,
  vsGreedy: pick<MatchResult>('greedy'), greedyVsRandom: pick<MatchResult>('random'), variants,
});
for (const t of report.targets) console.log(`${t.pass ? 'ok  ' : 'FAIL'} ${t.id.padEnd(4)} ${t.metric}: ${t.result} (target ${t.target})`);
if (!noWrite) {
  if (outDirArg >= 0) mkdirSync(docsDir, { recursive: true });
  writeFileSync(join(docsDir, 'BALANCE.md'), renderMarkdown(report));
  const { generated, commit: c, constants: k, targets, pairs, faces, orders, scores, variants: v } = report;
  writeFileSync(join(docsDir, 'balance.json'), JSON.stringify({
    generated, commit: c, constants: k,
    targets: targets.map((t) => ({ id: t.id, target: t.target, result: t.result, pass: t.pass })),
    pairs, faces: { rows: faces, wand: report.wand }, orders, scores, variants: v,
  }, null, 2));
  log('wrote docs/BALANCE.md and docs/balance.json');
}
log('done');
