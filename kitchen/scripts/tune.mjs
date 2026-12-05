// Coordinate search over the smart bot's parameters (dev tool; the result is typed into src/ai/bots.ts by hand).
// A candidate's score is its mean win share against the current best, the greedy bot and two fixed sparring partners.
//   node scripts/tune.mjs [games per pairing] [sweeps]
import { execFile } from 'node:child_process';

const games = Number(process.argv[2] ?? 1000);
const sweeps = Number(process.argv[3] ?? 2);
let best = { oppW: 0.7, slot: 1.5, raceW: 0.4, cardCostW: 1.3, minRate: 0.6, purse: 0.5 };
const steps = { oppW: 0.25, slot: 1, raceW: 0.2, cardCostW: 0.3, minRate: 0.4, purse: 0.25 };
const str = (p) => Object.entries(p).map(([k, v]) => `${k}=${+v.toFixed(3)}`).join(',');

function duel(a, b) {
  return new Promise((res, rej) => execFile('npx', ['tsx', 'scripts/duel.ts', a, b, String(games)], (e, out) => {
    if (e) return rej(e);
    res(Number(/A wins ([\d.]+)%/.exec(out)[1]));
  }));
}
async function pool(jobs, n = 4) {
  const out = new Array(jobs.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const k = i++; out[k] = await jobs[k](); } }));
  return out;
}
const sparring = ['greedy', 'raceW=0,purse=1', 'raceW=0.8,purse=1'];
async function score(p) {
  const r = await pool([str(best), ...sparring].map((b) => () => duel(str(p), b)));
  return { mean: r.reduce((a, b) => a + b, 0) / r.length, r };
}

let base = await score(best);
console.log('start', str(best), base.mean.toFixed(1), base.r.join(' '));
for (let s = 0; s < sweeps; s++) {
  for (const k of Object.keys(steps)) {
    for (const dir of [1, -1]) {
      const cand = { ...best, [k]: Math.max(0, best[k] + dir * steps[k]) };
      if (cand[k] === best[k]) continue;
      const sc = await score(cand);
      console.log(k, cand[k], sc.mean.toFixed(1), sc.r.join(' '));
      // the first number is the share against the current best: it must not lose to it
      if (sc.r[0] >= 51 && sc.mean > base.mean + 0.3) { best = cand; base = await score(best); console.log('  -> new best', str(best), base.mean.toFixed(1)); break; }
    }
  }
  for (const k of Object.keys(steps)) steps[k] /= 2;
}
console.log('best', str(best));
