// The balance sim of «Кубик масла». Prints the numbers of docs/BALANCE.md.
//   npm run sim                      (2000 games per pairing, about ten minutes)
//   npm run sim -- --games 400       (a quick look)
//   npm run sim -- --json            (also writes docs/balance.json)
import { writeFileSync } from 'node:fs';
import { CONTENT } from '../src/content/cards.ts';
import { THROWS } from '../src/engine/odds.ts';
import type { Content, Intent, Seat } from '../src/shared/types.ts';
import { buildProblem, buyProblem } from '../src/engine/engine.ts';
import { rng } from '../src/shared/rng.ts';
import { banned, bot, HIGH_CARDS, LOW_CARDS, mean, type Policy, quantile, series, type Series, without } from './lab.ts';

const arg = (name: string, d: number): number => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? Number(process.argv[i + 1]) : d; };
const N = arg('games', 2000);
const SECONDS_PER_TURN = 20;                      // a phone turn: throw, watch, buy
const c = CONTENT;
const out: Record<string, unknown> = { games: N, content: c.id };
const p1 = (x: number, n: number): number => Math.round(1000 * x / n) / 10;
const r2 = (x: number): number => Math.round(100 * x) / 100;
const smart = bot('smart'), greedy = bot('greedy');

/** Buys something affordable at random (upgrades included), throws two dice half the time when it can. */
const random: Policy = (cc, t, seat) => {
  const rnd = rng(t.coins[0] * 7919 + t.coins[1] * 104729 + t.dice.length * 13 + Object.keys(t.cards[seat]).length);
  if (t.step === 'roll') return { t: 'roll', dice: t.marks[seat].includes('stove') && rnd() < 0.5 ? 2 : 1 };
  if (t.step === 'decide') return { t: 'keep' };
  const options: Intent[] = [];
  for (const m of cc.landmarks) if (!buildProblem(cc, t, seat, m.id)) options.push({ t: 'build', mark: m.id });
  for (const d of cc.cards) if (!buyProblem(cc, t, seat, d.id)) options.push({ t: 'buy', card: d.id });
  return options.length ? options[Math.floor(rnd() * options.length)] : { t: 'pass' };
};

function mirror(name: string, s: Series): void {
  const g = s.logs;
  const turns = g.map((x) => x.turns);
  const ch = g.filter((x) => x.chance);
  const answered = ch.filter((x) => x.final.marks[x.first === 0 ? 1 : 0].includes('star'));
  const loserMarks = [0, 1, 2, 3, 4, 5].map((k) => p1(g.filter((x) => x.marks[x.winner === 0 ? 1 : 0] === k).length, g.length));
  const led20 = g.filter((x) => x.leaderAt[1] !== undefined && x.leaderAt[1] !== null);
  const row = {
    firstWins: p1(s.firstWins, s.games), draws: p1(g.filter((x) => x.draw).length, g.length),
    turns: { p10: quantile(turns, 0.1), p50: quantile(turns, 0.5), p90: quantile(turns, 0.9), mean: r2(mean(turns)) },
    minutes: { p10: r2(quantile(turns, 0.1) * SECONDS_PER_TURN / 60), p50: r2(quantile(turns, 0.5) * SECONDS_PER_TURN / 60), p90: r2(quantile(turns, 0.9) * SECONDS_PER_TURN / 60) },
    firstStarFirst: p1(ch.length, g.length), lastChanceAnswered: p1(answered.length, Math.max(1, ch.length)),
    lastChanceWon: p1(ch.filter((x) => x.winner !== x.first).length, Math.max(1, ch.length)),
    twoDiceShare: r2(mean(g.map((x) => (x.twoDice[0] + x.twoDice[1]) / (x.throwsBy[0] + x.throwsBy[1])))),
    perPlayer: {
      tips: r2(mean(g.map((x) => (x.tips[0] + x.tips[1]) / 2))), taken: r2(mean(g.map((x) => (x.taken[0] + x.taken[1]) / 2))),
      earned: r2(mean(g.map((x) => (x.final.stats[0].fromBank + x.final.stats[1].fromBank) / 2))),
      passes: r2(mean(g.map((x) => (x.passes[0] + x.passes[1]) / 2))), extraTurns: r2(mean(g.map((x) => (x.extra[0] + x.extra[1]) / 2))),
      rethrows: r2(mean(g.map((x) => (x.final.stats[0].rethrows + x.final.stats[1].rethrows) / 2))),
      cards: r2(mean(g.map((x) => (Object.values(x.bought[0]).reduce((a, b) => a + b, 0) + Object.values(x.bought[1]).reduce((a, b) => a + b, 0)) / 2))),
    },
    loserUpgrades: loserMarks, loserUpgradesMean: r2(mean(g.map((x) => x.marks[x.winner === 0 ? 1 : 0]))),
    loserCoinsShort: { p10: quantile(g.map((x) => x.loserNeed), 0.1), p50: quantile(g.map((x) => x.loserNeed), 0.5), p90: quantile(g.map((x) => x.loserNeed), 0.9) },
    leadChanges: r2(mean(g.map((x) => x.leadChanges))),
    leaderAt20Wins: p1(led20.filter((x) => x.leaderAt[1] === x.winner).length, Math.max(1, led20.length)),
  };
  out[name] = row;
  console.log(`\n## ${name} (${s.games} games)`);
  console.log(JSON.stringify(row, null, 1).replace(/\n\s+/g, ' '));
}

console.log(`# «Кубик масла» balance, ${N} games per pairing, content ${c.id}`);
const ss = series(c, smart, smart, N * 2);
mirror('smart mirror', ss);
const gg = series(c, greedy, greedy, N * 2);
mirror('greedy mirror', gg);

const sg = series(c, smart, greedy, N * 2);
const gr = series(c, greedy, random, N);
const sr = series(c, smart, random, N);
out.duels = { smartVsGreedy: p1(sg.aWins, sg.games), smartVsGreedyFirstWins: p1(sg.firstWins, sg.games), greedyVsRandom: p1(gr.aWins, N), smartVsRandom: p1(sr.aWins, N) };
console.log('\n## duels');
console.log(JSON.stringify(out.duels));

// ---- cards ----
console.log('\n## cards (smart mirror unless said)');
console.log('card       nums   cost  bought/player  greedy/player  in games  winner-loser  smart without it');
const cards: Record<string, unknown> = {};
for (const d of c.cards) {
  const per = mean(ss.logs.flatMap((g) => [g.bought[0][d.id] ?? 0, g.bought[1][d.id] ?? 0]));
  const perG = mean(gg.logs.flatMap((g) => [g.bought[0][d.id] ?? 0, g.bought[1][d.id] ?? 0]));
  const inGames = ss.logs.filter((g) => (g.bought[0][d.id] ?? 0) + (g.bought[1][d.id] ?? 0) > 0).length;
  const wl = mean(ss.logs.map((g) => (g.bought[g.winner][d.id] ?? 0) - (g.bought[g.winner === 0 ? 1 : 0][d.id] ?? 0)));
  const ban = series(c, banned(smart, d.id), smart, N);
  cards[d.id] = { boughtPerPlayer: r2(per), greedyPerPlayer: r2(perG), inGames: p1(inGames, ss.games), winnerMinusLoser: r2(wl), winShareWithoutIt: p1(ban.aWins, N) };
  console.log(`${d.id.padEnd(10)} ${d.nums.join('-').padEnd(6)} ${String(d.cost).padEnd(5)} ${per.toFixed(2).padStart(8)} ${perG.toFixed(2).padStart(14)} ${String(p1(inGames, ss.games)).padStart(10)}% ${wl.toFixed(2).padStart(10)} ${String(p1(ban.aWins, N)).padStart(12)}%`);
}
out.cards = cards;

// ---- dice plans ----
const low = series(c, without(smart, HIGH_CARDS(c)), smart, N);
const high = series(c, without(smart, LOW_CARDS(c)), smart, N);
out.plans = { oneDieCardsOnlyVsSmart: p1(low.aWins, N), twoDiceCardsOnlyVsSmart: p1(high.aWins, N) };
console.log('\n## dice plans');
console.log(JSON.stringify(out.plans));

// ---- upgrades ----
const orders: Record<string, number> = {};
for (const g of ss.logs) for (const s of [0, 1] as Seat[]) if (g.order[s].length >= 4) { const k = g.order[s].slice(0, 4).join(' > '); orders[k] = (orders[k] ?? 0) + 1; }
const total = Object.values(orders).reduce((a, b) => a + b, 0);
const top = Object.entries(orders).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => [k, p1(v, total)]);
out.upgradeOrders = top;
console.log('\n## upgrade orders (players with four or more, smart mirror)');
for (const [k, v] of top) console.log(`${v}%  ${k}`);

// ---- rule variants: the first turn, and how close the loser gets ----
console.log('\n## rule variants: first-turn share smart / greedy mirror; loser short of coins p50; loser upgrades; leader at turn 20 wins');
const variants: Record<string, unknown> = {};
function variant(name: string, cc: Content): void {
  const a = series(cc, smart, smart, N), b = series(cc, greedy, greedy, N);
  const led = a.logs.filter((x) => x.leaderAt[1] !== undefined && x.leaderAt[1] !== null);
  const row = {
    smartFirst: p1(a.firstWins, N), greedyFirst: p1(b.firstWins, N), turns: quantile(a.logs.map((x) => x.turns), 0.5),
    loserShort: quantile(a.logs.map((x) => x.loserNeed), 0.5), loserUpgrades: r2(mean(a.logs.map((x) => x.marks[x.winner === 0 ? 1 : 0]))),
    leaderAt20Wins: p1(led.filter((x) => x.leaderAt[1] === x.winner).length, Math.max(1, led.length)),
  };
  variants[name] = row;
  console.log(`${name.padEnd(36)} ${row.smartFirst}% / ${row.greedyFirst}%   turns ${row.turns}   short ${row.loserShort}   upgrades ${row.loserUpgrades}   leader ${row.leaderAt20Wins}%`);
}
const rules = (patch: Partial<Content['rules']>): Content => ({ ...c, rules: { ...c.rules, ...patch } });
const noFollow: Content = { ...c, landmarks: c.landmarks.map((m) => ({ ...m, follow: m.cost })) };
variant('as shipped', c);
variant('no last chance', rules({ lastChance: false }));
variant('no follower prices', noFollow);
variant('no follower prices, no last chance', { ...noFollow, rules: { ...c.rules, lastChance: false } });
variant('purses 3/3', rules({ startCoins: [3, 3] }));
variant('purses 2/3', rules({ startCoins: [2, 3] }));
variant('no tips', rules({ tip: 0 }));
out.variants = variants;

// ---- odds table, for the docs ----
out.odds = { one: [1, 2, 3, 4, 5, 6].map(() => r2(1 / 6)), two: Array.from({ length: 11 }, (_, i) => r2(THROWS[2].filter((t) => t.sum === i + 2).length / 36)) };

if (process.argv.includes('--json')) { writeFileSync(new URL('../docs/balance.json', import.meta.url), JSON.stringify(out, null, 1) + '\n'); console.log('\nwrote docs/balance.json'); }
