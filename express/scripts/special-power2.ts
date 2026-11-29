// Marginal power of each special piece: strong with only kind K (or `all`) vs strong that places no special.
// usage: npx tsx scripts/special-power2.ts roadFork,railFork,roadCross,railCross,stCorner,stThrough,all 150   (env overrides as in lib2/env2.ts)
import { applyEnv2 } from './lib2/env2';
import { DEFAULT_WEIGHTS2, VARIANTS2 } from '../src/ai2';
import { chunks2, runPool2 } from './lib2/pool2';
import type { Job2 } from './lib2/jobs2';
import { subjectShare } from '../src/sim2/metrics';
import type { MatchResult2 } from '../src/sim2/runner';
applyEnv2();
const kinds = process.argv[2].split(','), n = Number(process.argv[3]);
const jobs: Job2[] = []; const tags: string[] = [];
for (const k of kinds) for (const [from, to] of chunks2(n, 10)) {
  jobs.push({ kind: 'match', from, to, seedBase: 900000, subject: { level: 'strong', w: { ...DEFAULT_WEIGHTS2, specialKinds: k === 'all' ? undefined : [k] } }, other: { level: 'strong', w: VARIANTS2.noSpecials } });
  tags.push(k);
}
const res = await runPool2(jobs);
for (const k of kinds) {
  const ms = res.flatMap((r, i) => (tags[i] === k ? (r as MatchResult2[]) : []));
  const used = ms.map((m) => m.res.seats[m.subject].specials.length).reduce((a, b) => a + b, 0) / ms.length;
  console.log(k, 'win share vs noSpecials', (100 * subjectShare(ms)).toFixed(1), '% used/game', used.toFixed(2));
}
