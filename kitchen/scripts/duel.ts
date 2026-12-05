// One policy against another over fixed seeds. A side is `smart`, `greedy`, or smart-bot params as k=v,k=v:
//   npx tsx scripts/duel.ts cardCostW=1,raceW=0.5 smart 2000
//   npx tsx scripts/duel.ts smart greedy 2000
import { CONTENT } from '../src/content/cards.ts';
import { bot, pct, quantile, series } from './lab.ts';

function side(arg = 'smart') {
  if (arg === 'smart' || arg === 'greedy') return bot(arg);
  const params: Record<string, number> = {};
  for (const kv of arg.split(',')) { const [k, v] = kv.split('='); params[k] = Number(v); }
  return bot('smart', params);
}
const games = Number(process.argv[4] ?? 2000);
const r = series(CONTENT, side(process.argv[2]), side(process.argv[3]), games, Number(process.argv[5] ?? 1000));
console.log(`${process.argv[2] ?? 'smart'} vs ${process.argv[3] ?? 'smart'}: A wins ${pct(r.aWins, games)}, first wins ${pct(r.firstWins, games)}, turns p50 ${quantile(r.logs.map((g) => g.turns), 0.5)}`);
