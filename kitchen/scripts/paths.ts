// Are both dice plans alive? A bot that may buy only the 1..6 cards, and one that may buy only the 7..12 cards,
// each against the unrestricted smart bot.
import { CONTENT } from '../src/content/cards.ts';
import { bot, HIGH_CARDS, LOW_CARDS, mean, pct, series, without } from './lab.ts';
const N = Number(process.argv[2] ?? 1500);
const c = CONTENT;
const low = series(c, without(bot('smart'), HIGH_CARDS(c)), bot('smart'), N);
console.log('one-die cards only vs smart:', pct(low.aWins, N));
const high = series(c, without(bot('smart'), LOW_CARDS(c)), bot('smart'), N);
console.log(`two-dice cards only vs smart:`, pct(high.aWins, N), 'two-dice share', mean(high.logs.map((g) => g.twoDice[0] / g.throwsBy[0])).toFixed(2));
const hl = series(c, without(bot('smart'), LOW_CARDS(c)), without(bot('smart'), HIGH_CARDS(c)), N);
console.log('two-dice only vs one-die only:', pct(hl.aWins, N));
