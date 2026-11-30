// Two search settings against each other in the base game or with charms.
//   npx tsx scripts/duel.ts --a 5,400000 --b 3,120000 --games 100 [--pa kit] [--pb none]
import { chooseIntent } from '../src/ai/bot.ts';
import { RULE_PARAMS } from '../src/engine/core.ts';
import { applyIntent, mulberry32, newGame } from '../src/engine/engine.ts';
import type { GameState, PowerId, Seat } from '../src/shared/types.ts';

const arg = (k: string, d: string): string => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const parse = (s: string): { depth: number; nodes: number } => { const [d, n] = s.split(',').map(Number); return { depth: d, nodes: n }; };
const A = parse(arg('--a', '5,400000')), B = parse(arg('--b', '3,120000'));
const pw = (s: string): PowerId | null => (s === 'none' ? null : (s as PowerId));
const PA = pw(arg('--pa', 'none')), PB = pw(arg('--pb', 'none'));
const games = Number(arg('--games', '100'));
let aWins = 0, turns = 0;
const ms = [0, 0], worst = [0, 0], cnt = [0, 0];
for (let i = 0; i < games; i++) {
  const aSeat = (i & 1) as Seat, first = ((i >> 1) & 1) as Seat;
  let s: GameState = newGame(4242 + i * 31, { first });
  s.powers = aSeat === 0 ? [PA, PB] : [PB, PA];
  s.charges = [s.powers[0] ? RULE_PARAMS.uses[s.powers[0]] : 0, s.powers[1] ? RULE_PARAMS.uses[s.powers[1]] : 0];
  const rnd = mulberry32(99 + i);
  while (s.phase !== 'done') {
    const who = s.turn === aSeat ? 0 : 1;
    const t0 = performance.now();
    const intent = chooseIntent(s, s.turn, 'strong', { rnd, params: who === 0 ? A : B });
    const dt = performance.now() - t0;
    if (s.phase === 'play') { ms[who] += dt; cnt[who]++; worst[who] = Math.max(worst[who], dt); }
    const r = applyIntent(s, s.turn, intent);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
  }
  if (s.winner === aSeat) aWins++;
  turns += s.turnNo;
}
console.log(`A ${JSON.stringify(A)} ${PA ?? ''} vs B ${JSON.stringify(B)} ${PB ?? ''}: A wins ${aWins}/${games}, turns ${(turns / games).toFixed(1)}, ms/turn A ${(ms[0] / cnt[0]).toFixed(1)} (worst ${worst[0].toFixed(0)}) B ${(ms[1] / cnt[1]).toFixed(1)} (worst ${worst[1].toFixed(0)})`);
