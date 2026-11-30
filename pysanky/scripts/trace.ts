// Prints one bot-vs-bot game turn by turn: `npx tsx scripts/trace.ts --seed 7 --a strong --b greedy`.
import { chooseIntent } from '../src/ai/bot.ts';
import { applyIntent, CONTENT, newGame, pointsOf, resultOf } from '../src/engine/engine.ts';
import { viewFor } from '../src/engine/view.ts';
import { COLORS, TOKENS, type BotLevel } from '../src/shared/types.ts';

const argv = process.argv.slice(2);
const get = (k: string, d: string): string => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const levels = [get('--a', 'strong'), get('--b', 'strong')] as BotLevel[];
const L: Record<string, string> = { yellow: 'Y', red: 'R', green: 'G', blue: 'B', black: 'K', wax: 'W' };
let s = newGame(CONTENT, Number(get('--seed', '7')), { first: Number(get('--first', '0')) as 0 | 1 });
let guard = 0;
console.log('patrons', s.patrons.join(' '));
while (s.phase === 'play' && ++guard < Number(get('--max', '400'))) {
  const seat = s.turn;
  const intent = chooseIntent(CONTENT, viewFor(CONTENT, s, seat), levels[seat]);
  const r = applyIntent(CONTENT, s, seat, intent, 0);
  if (!r.ok) throw new Error(`${r.error} ${JSON.stringify(intent)}`);
  s = r.state;
  const p = s.players[seat];
  const tok = TOKENS.map((t) => L[t].repeat(p.tokens[t])).join('');
  const disc = COLORS.map((col) => L[col] + p.cards.filter((id) => id.endsWith(col)).length).join(' ');
  const what = intent.t === 'take' ? 'take ' + intent.colors.map((x) => L[x]).join('') : intent.t === 'discard' ? 'discard ' + intent.tokens.map((x) => L[x]).join('') : intent.t === 'draw' ? `draw T${intent.tier}` : intent.t === 'buy' || intent.t === 'reserve' ? `${intent.t} ${intent.card}` : intent.t;
  console.log(`P${seat} t${String(p.turns).padStart(2)} ${what.padEnd(18)} pts ${String(pointsOf(CONTENT, p)).padStart(2)} | ${disc} | ${tok.padEnd(10)} | res ${p.reserved.map((x) => x.card).join(',')} ${p.patrons.join(',')}`);
}
console.log(JSON.stringify(resultOf(CONTENT, s)));
