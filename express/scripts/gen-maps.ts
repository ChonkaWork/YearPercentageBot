// npm run maps -- --target 12 --seed 2026 [--resume] [--from N] [--out file] [--raw N] [--no-confirm] [--minutes M] [--rejected file]
// --minutes M stops after M minutes (time box); --rejected file keeps candidates that failed stage 3 / 3b (with stats) to ship the closest ones.
import { applyEnv } from './lib/env';
// Generates map pairs and keeps those that pass the three fairness stages (PLAN 3.3).
// --raw N skips the filter and writes N unfiltered candidate pairs (used to tune the balance constants).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generatePair, mapRuleViolations } from '../src/content/mapgen';
import { STAGES, passesStage, summarisePaired, toPairStats } from '../src/content/fairness';
import type { PairedGame, PairedSummary } from '../src/content/fairness';
import { hash32, mulberry32 } from '../src/shared/rng';
import type { MapPair } from '../src/shared/types';
import { chunks, runPool } from './lib/pool';
import type { Job } from './lib/jobs';

applyEnv();
const args = process.argv.slice(2);
const opt = (name: string): string | undefined => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const target = Number(opt('target') ?? 12), seed = Number(opt('seed') ?? 2026), raw = Number(opt('raw') ?? 0);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(opt('out') ?? join(root, 'src', 'content', 'mapPairs.json'));
const progressFile = join(tmpdir(), `chuh-maps-${hash32(...Array.from(out).map((c) => c.charCodeAt(0)))}.progress`);
const t0 = Date.now();
const minutes = Number(opt('minutes') ?? 0);
const rejectedFile = opt('rejected') ? resolve(opt('rejected')!) : null;
const rejectedList: MapPair[] = rejectedFile && existsSync(rejectedFile) ? (JSON.parse(readFileSync(rejectedFile, 'utf8')) as MapPair[]) : [];
const log = (s: string): void => console.log(`[${((Date.now() - t0) / 60000).toFixed(1)}m] ${s}`);

const name = (n: number): string => `p${String(n).padStart(2, '0')}`;
function relabel(p: MapPair, n: number): MapPair {
  const id = name(n);
  return { ...p, id, a: { ...p.a, id: `${id}a` }, b: { ...p.b, id: `${id}b` } };
}

async function pairedGames(pair: MapPair, bot: 'greedy' | 'strong', games: number, seedBase: number): Promise<PairedGame[]> {
  const jobs: Job[] = chunks(games, 25).map(([from, to]) => ({
    kind: 'paired', pair, bot: { level: bot }, seeds: Array.from({ length: to - from }, (_, k) => seedBase + from + k),
  }));
  const res = await runPool(jobs);
  return res.flat() as PairedGame[];
}

const fmt = (s: PairedSummary): string =>
  `A ${(s.winShareA * 100).toFixed(1)}% dMean ${(s.meanA - s.meanB).toFixed(1)} sd ${s.sdRatio.toFixed(2)} dLoose ${(s.looseA - s.looseB).toFixed(2)} dSkip ${(s.skippedA - s.skippedB).toFixed(2)}`;

let pairs: MapPair[] = [];
let attempt = Number(opt('from') ?? 0);
if (!raw && args.includes('--resume') && existsSync(out)) {
  pairs = JSON.parse(readFileSync(out, 'utf8')) as MapPair[];
  if (opt('from') === undefined && existsSync(progressFile)) attempt = Number(readFileSync(progressFile, 'utf8')) || 0;
  log(`resuming with ${pairs.length} pairs, next candidate ${attempt}`);
}
const save = (): void => writeFileSync(out, JSON.stringify(pairs, null, 2) + '\n');

while (pairs.length < (raw || target)) {
  if (minutes && Date.now() - t0 > minutes * 60000) { log(`time box of ${minutes} min reached`); break; }
  const rng = mulberry32(hash32(seed, attempt));
  const cand = generatePair(rng);
  const me = attempt++;
  if (!cand) { log(`candidate ${me}: no pair`); continue; }
  const bad = [...mapRuleViolations(cand.a), ...mapRuleViolations(cand.b)];
  if (bad.length) throw new Error(`generator produced an invalid map: ${bad.join('; ')}`);
  if (raw) {
    pairs.push(relabel(cand, pairs.length + 1));
    save();
    continue;
  }
  const seedBase = 1_000_000 + me * 10_000;
  let summary: PairedSummary | null = null;
  let failedAt = 0;
  let stage3: PairedGame[] = [];
  for (const st of STAGES) {
    const gs = await pairedGames(cand, st.bot, st.games, seedBase + st.stage * 2000);
    if (st.stage === 3) stage3 = gs;
    summary = summarisePaired(gs);
    if (!passesStage(st.stage, summary)) { failedAt = st.stage; break; }
  }
  if (!failedAt && !args.includes('--no-confirm')) {
    // Stage 3b (not in PLAN 3.3): a second, independent 1200-game run must pass stage 3 as well. Its games are pooled into the stats.
    const again = await pairedGames(cand, 'strong', 1200, seedBase + 9000);
    const second = summarisePaired(again);
    if (!passesStage(3, second)) { failedAt = 4; summary = second; }
    else summary = summarisePaired([...stage3, ...again]);
  }
  if (failedAt && rejectedFile && failedAt >= 3) {
    const r = relabel(cand, 900 + rejectedList.length + 1);
    r.stats = toPairStats(summary!);
    rejectedList.push(r);
    writeFileSync(rejectedFile, JSON.stringify(rejectedList, null, 2) + '\n');
  }
  if (failedAt) { log(`candidate ${me}: rejected at stage ${failedAt === 4 ? '3b' : failedAt} (${fmt(summary!)})`); writeFileSync(progressFile, String(attempt)); continue; }
  const accepted = relabel(cand, pairs.length + 1);
  accepted.stats = toPairStats(summary!);
  pairs.push(accepted);
  save();
  writeFileSync(progressFile, String(attempt));
  log(`candidate ${me}: ACCEPTED as ${accepted.id} (${fmt(summary!)}); ${pairs.length}/${target}`);
}
log(`wrote ${pairs.length} pairs to ${out}`);
