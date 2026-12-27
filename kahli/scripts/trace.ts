// Prints one bot game turn by turn:  npm run trace -- 7 strong greedy [free]
import { chooseIntent } from '../src/ai/bot.ts';
import { RULES as R } from '../src/content/rules.ts';
import { applyIntent, legalIntents, newGame, resultOf } from '../src/engine/engine.ts';
import { viewFor } from '../src/engine/view.ts';
import type { BotLevel, Seat } from '../src/shared/types.ts';

const [seedArg, a = 'strong', b = 'strong', variant] = process.argv.slice(2);
const levels = [a, b] as [BotLevel, BotLevel];
let s = newGame(R, Number(seedArg ?? 1), { free: variant === 'free' });
const L: Record<string, string> = { green: 'G', ochre: 'O', terra: 'T', cobalt: 'B', cream: 'C' };
let seen = 0;
const show = (): void => {
  for (const e of s.log) {
    if (e.seq <= seen) continue;
    seen = e.seq;
    if (e.k === 'round') console.log(`\n== round ${e.round}, seat ${e.seat} opens${e.refilled ? ' (box poured into the bag)' : ''}\n   trays ${s.trays.map((t) => t.map((x) => L[x]).join('') || '-').join(' ')}`);
    else if (e.k === 'pick') console.log(`  ${e.seat}: ${e.n}${L[e.color]} from ${e.from} -> ${e.to}${e.broke ? `, broke ${e.broke}` : ''}${e.spilled ? `, spilled ${e.spilled}` : ''}${e.rooster ? ' + rooster' : ''}`);
    else if (e.k === 'tile') console.log(`  ${e.seat}: sets ${L[e.color]} at row ${e.row + 1} col ${e.col + 1}: h ${e.h}, v ${e.v} = +${e.points} -> ${e.score}`);
    else if (e.k === 'dump') console.log(`  ${e.seat}: shelf ${e.row + 1} had no column, ${e.n} tiles broke`);
    else if (e.k === 'floor') console.log(`  ${e.seat}: shards -${e.penalty} (lost ${e.lost}) -> ${e.score}`);
    else if (e.k === 'bonus') console.log(`  ${e.seat}: bonus rows ${e.rows}, cols ${e.cols}, kinds ${e.colors} = +${e.points} -> ${e.score}`);
    else console.log(`  ${e.seat}: ${e.k}`);
  }
};
show();
while (s.phase !== 'done') {
  const seat: Seat = s.phase === 'draft' ? s.turn : (legalIntents(R, s, 0).length > 0 ? 0 : 1);
  const r = applyIntent(R, s, seat, chooseIntent(R, viewFor(R, s, seat), levels[seat]), 0);
  if (!r.ok) throw new Error(r.error);
  s = r.state;
  show();
}
for (const p of s.players) console.log('\n' + p.wall.map((row) => row.map((t) => (t ? L[t] : '.')).join(' ')).join('\n'));
console.log(JSON.stringify(resultOf(R, s)));
