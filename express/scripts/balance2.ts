// npm run sim2: strong vs strong, variant matches, strong vs greedy, greedy vs random (PLAN-V2 5.3).
// Writes docs/BALANCE-V2.md and docs/balance-v2.json. Flags: --games N --variant-games N --no-write --out-dir DIR --quick
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyEnv2 } from './lib2/env2';
import { BEAM2, DEFAULT_WEIGHTS2, SIM_NOISE, VARIANTS2 } from '../src/ai2';
import { TUNING2 } from '../src/engine2';
import { buildReport, renderMarkdown } from '../src/sim2/metrics';
import type { MatchResult2, GameResult2 } from '../src/sim2/runner';
import { chunks2, runPool2 } from './lib2/pool2';
import type { Job2 } from './lib2/jobs2';

applyEnv2();
const args = process.argv.slice(2);
const num = (name: string, d: number): number => { const i = args.indexOf(`--${name}`); return i >= 0 ? Number(args[i + 1]) : d; };
const games = num('games', 3000), variantGames = num('variant-games', 600), greedyGames = num('greedy-games', 600), randomGames = num('random-games', 300);
const only = args.indexOf('--only') >= 0 ? args[args.indexOf('--only') + 1].split(',') : null;   // tags to run (main, greedy, random, var:<name>)
const noWrite = args.includes('--no-write');
const outDirArg = args.indexOf('--out-dir');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const docsDir = outDirArg >= 0 ? args[outDirArg + 1] : join(root, 'docs');
const CHUNK = 10;
const t0 = Date.now();
const log = (s: string): void => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s] ${s}`);

const strong = { level: 'strong' as const };
const jobs: Job2[] = [];
const tags: string[] = [];
const add = (tag: string, j: Job2): void => { if (!only || only.includes(tag)) { jobs.push(j); tags.push(tag); } };

for (const [from, to] of chunks2(games, CHUNK)) add('main', { kind: 'mirror', from, to, seedBase: 100000, a: strong, b: strong });
for (const [from, to] of chunks2(greedyGames, CHUNK)) add('greedy', { kind: 'match', from, to, seedBase: 200000, subject: strong, other: { level: 'greedy' } });
for (const [from, to] of chunks2(randomGames, 50)) add('random', { kind: 'match', from, to, seedBase: 300000, subject: { level: 'greedy' }, other: { level: 'random' } });
for (const [name, w] of Object.entries(VARIANTS2)) {
  for (const [from, to] of chunks2(variantGames, CHUNK)) add(`var:${name}`, { kind: 'match', from, to, seedBase: 400000, subject: strong, other: { level: 'strong', w } });
}
log(`${jobs.length} jobs`);
let last = 0;
const results = await runPool2(jobs, (d, n) => { if (Date.now() - last > 15000) { last = Date.now(); log(`${d}/${n} jobs`); } });
const pick = <T,>(tag: string): T[] => results.flatMap((r, i) => (tags[i] === tag ? (r as unknown as T[]) : []));

let commit = 'unknown';
try { commit = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim(); } catch { /* not a git checkout */ }
const constants: Record<string, unknown> = {
  NET_SCALE: TUNING2.NET_SCALE, LINE_POINT: TUNING2.LINE_POINT, RIBBON: TUNING2.RIBBON, RIBBON_TIE: TUNING2.RIBBON_TIE, RIBBON_MIN: TUNING2.RIBBON_MIN,
  CASTLE_CELL: TUNING2.CASTLE_CELL, CASTLE_FULL: TUNING2.CASTLE_FULL, QUEST_FIRST: TUNING2.QUEST_FIRST, QUEST_SECOND: TUNING2.QUEST_SECOND,
  QUEST_N: TUNING2.QUEST_N, LOOSE2: TUNING2.LOOSE2, SPECIALS_PER_GAME: TUNING2.SPECIALS_PER_GAME, RAIL_WEIGHTS: TUNING2.RAIL_WEIGHTS,
  ROAD_WEIGHTS: TUNING2.ROAD_WEIGHTS, FREE_WEIGHTS: TUNING2.FREE_WEIGHTS, MAGIC2_WEIGHTS: TUNING2.MAGIC2_WEIGHTS,
  BEAM2, noise: SIM_NOISE, 'bot weights': { ...DEFAULT_WEIGHTS2 },
};
const variants: Record<string, MatchResult2[]> = {};
for (const name of Object.keys(VARIANTS2)) variants[name] = pick<MatchResult2>(`var:${name}`);
const report = buildReport({
  generated: new Date().toISOString().slice(0, 10), commit, noise: SIM_NOISE, beam: BEAM2, constants,
  main: pick<GameResult2>('main'), vsGreedy: pick<MatchResult2>('greedy'), greedyVsRandom: pick<MatchResult2>('random'), variants,
});
for (const t of report.targets) console.log(`${t.pass ? 'ok  ' : 'FAIL'} ${t.id.padEnd(4)} ${t.metric}: ${t.result} (target ${t.target})`);
if (args.includes('--json')) console.log(JSON.stringify({ categories: report.categories, stages: report.stages, quests: report.quests, specials: report.specials, magicFaces: report.magicFaces }));
if (!noWrite) {
  if (outDirArg >= 0) mkdirSync(docsDir, { recursive: true });
  writeFileSync(join(docsDir, 'BALANCE-V2.md'), renderMarkdown(report));
  writeFileSync(join(docsDir, 'balance-v2.json'), JSON.stringify(report, null, 2));
  log('wrote docs/BALANCE-V2.md and docs/balance-v2.json');
}
log('done');
