import { CONTENT } from '../src/content/cards.ts';
import { bot, pct, quantile, series } from './lab.ts';
const N = Number(process.argv[2] ?? 2000);
if (process.argv[3]) CONTENT.rules.startCoins = [Number(process.argv[3]), Number(process.argv[4])];
const out: string[] = [`start ${CONTENT.rules.startCoins.join('/')}`];
for (const [name, a, b] of [['SS', 'smart', 'smart'], ['GG', 'greedy', 'greedy'], ['SG', 'smart', 'greedy']] as const) {
  const r = series(CONTENT, bot(a), bot(b), N);
  const ch = r.logs.filter((g) => g.chance);
  out.push(`${name}: A ${pct(r.aWins, N)} first ${pct(r.firstWins, N)} draws ${pct(r.logs.filter((g) => g.draw).length, N)} chance ${pct(ch.length, N)} rev ${pct(ch.filter((g) => g.winner !== g.first).length, Math.max(1, ch.length))} t50 ${quantile(r.logs.map((g) => g.turns), .5)}`);
}
console.log(out.join(' | '));
