// Prints one game move by move: npx tsx scripts/trace.ts <seed> <levelA> <levelB>
import { chooseIntent } from '../src/ai/bots.ts';
import { CONTENT } from '../src/content/cards.ts';
import { applyIntent, newGame } from '../src/engine/engine.ts';
import type { BotLevel } from '../src/shared/types.ts';

const seed = Number(process.argv[2] ?? 1);
const levels = [(process.argv[3] ?? 'smart') as BotLevel, (process.argv[4] ?? 'smart') as BotLevel];
let s = newGame(CONTENT, seed);
while (s.phase === 'play') {
  const seat = s.turn;
  const intent = chooseIntent(CONTENT, s, seat, levels[seat]);
  const out = applyIntent(CONTENT, s, seat, intent, 0);
  if (!out.ok) throw new Error(out.error);
  s = out.state;
  const a = s.last!;
  const what = a.act === 'roll' || a.act === 'keep'
    ? `${a.act}${a.act === 'roll' && a.again ? '*' : ''} [${a.dice.join('+')}] ${a.events.map((e) => `${e.k}:${e.card ?? ''}${e.count > 1 ? 'x' + e.count : ''}->${e.to}+${e.amount}`).join(' ')}`
    : a.act === 'buy' ? `buy ${a.card}` : a.act === 'build' ? `BUILD ${a.mark}` : 'pass';
  console.log(`t${String(s.turnNo).padStart(2)} ${levels[seat][0]}${seat} ${what.padEnd(60)} coins ${s.coins.join('/')}`);
}
console.log('winner', s.winner, levels[s.winner!], 'turns', s.turnNo, JSON.stringify(s.cards), JSON.stringify(s.marks));
