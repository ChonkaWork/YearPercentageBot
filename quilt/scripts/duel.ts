// Bot-parameter duels: `tsx scripts/duel.ts --games 400 --a tv=1.2,depth=3 --b tv=1.6` (both strong unless level=greedy).
import { chooseIntent, type BotParams } from '../src/ai/bot.ts';
import { applyIntent, CONTENT, newGame, resultOf } from '../src/engine/engine.ts';
import type { BotLevel, Seat } from '../src/shared/types.ts';

type Spec = { level: BotLevel; params: Partial<BotParams> };
function spec(s: string | undefined): Spec {
  const out: Spec = { level: 'strong', params: {} };
  for (const kv of (s ?? '').split(',').filter(Boolean)) {
    const [k, v] = kv.split('=');
    if (k === 'level') out.level = v as BotLevel;
    else (out.params as Record<string, number>)[k] = Number(v);
  }
  return out;
}
const argv = process.argv.slice(2);
const get = (k: string): string | undefined => { const i = argv.indexOf(k); return i < 0 ? undefined : argv[i + 1]; };
const games = Number(get('--games') ?? 400);
const A = spec(get('--a'));
const B = spec(get('--b'));
let aWins = 0, bWins = 0, draws = 0, aScore = 0, bScore = 0, aHoles = 0, bHoles = 0, aPass = 0, bPass = 0;
for (let g = 0; g < games; g++) {
  const seed = (4242 + (g >> 2) * 104729) >>> 0;
  const aSeat: Seat = (g & 1) === 0 ? 0 : 1;
  const first: Seat = (g & 2) === 0 ? 0 : 1;
  let s = newGame(CONTENT, seed, { first });
  while (s.phase === 'play') {
    const who = s.turn === aSeat ? A : B;
    const r = applyIntent(CONTENT, s, s.turn, chooseIntent(CONTENT, s, s.turn, who.level, who.params), 0);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
  }
  const res = resultOf(CONTENT, s);
  const bSeat: Seat = aSeat === 0 ? 1 : 0;
  if (res.decidedBy === 'tie') draws++;
  if (res.winner === aSeat) aWins++; else bWins++;
  aScore += res.scores[aSeat].total; bScore += res.scores[bSeat].total;
  aHoles += res.scores[aSeat].holes; bHoles += res.scores[bSeat].holes;
  aPass += res.scores[aSeat].passes; bPass += res.scores[bSeat].passes;
}
const f = (n: number): string => (n / games).toFixed(1);
console.log(`A ${JSON.stringify(A)}  vs  B ${JSON.stringify(B)}  games ${games}`);
console.log(`A wins ${(100 * aWins / games).toFixed(1)}%  B wins ${(100 * bWins / games).toFixed(1)}%  equal totals ${draws}`);
console.log(`score A ${f(aScore)} B ${f(bScore)} | holes A ${f(aHoles)} B ${f(bHoles)} | passes A ${f(aPass)} B ${f(bPass)}`);
