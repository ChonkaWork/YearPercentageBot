// Prints one bot-vs-bot game move by move: `tsx scripts/trace.ts --seed 7 --a strong --b strong`.
import { chooseIntent } from '../src/ai/bot.ts';
import { applyIntent, CONTENT, newGame, offersOf, resultOf } from '../src/engine/engine.ts';
import { pieceOf } from '../src/content/pieces.ts';
import type { BotLevel } from '../src/shared/types.ts';

const argv = process.argv.slice(2);
const get = (k: string, d: string): string => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const levels = [get('--a', 'strong'), get('--b', 'strong')] as BotLevel[];
let s = newGame(CONTENT, Number(get('--seed', '7')), { first: 0 });
while (s.phase === 'play') {
  const seat = s.turn;
  const me = s.players[seat];
  const offers = s.pending ? '' : offersOf(CONTENT, s).map((o) => { const d = pieceOf(o.piece); return `${o.piece}(${d.cost}/${d.time}/${d.spiders})${o.affordable ? '' : '$'}${o.fits ? '' : 'x'}`; }).join(' ');
  const intent = chooseIntent(CONTENT, s, seat, levels[seat]);
  const r = applyIntent(CONTENT, s, seat, intent, 0);
  if (!r.ok) throw new Error(r.error);
  s = r.state;
  const l = s.last!;
  console.log(`${String(l.seq).padStart(2)} P${seat} pos ${String(l.from).padStart(2)}->${String(l.to).padStart(2)} thr ${String(me.thread).padStart(2)}->${String(s.players[seat].thread).padStart(2)} sp ${s.players[seat].spiders} ${l.kind}${l.piece ? ' ' + l.piece : ''}${l.bells ? ' BELL+' + l.income : ''}${l.latky ? ' LATKA' : ''}${l.cat ? ' CAT' : ''}   [${offers}]`);
}
for (const seat of [0, 1] as const) {
  console.log(`\nP${seat}`);
  for (const row of s.players[seat].rows) console.log([...Array(CONTENT.rules.grid)].map((_, x) => ((row >> x) & 1 ? '#' : '.')).join(''));
}
console.log(JSON.stringify(resultOf(CONTENT, s).scores));
