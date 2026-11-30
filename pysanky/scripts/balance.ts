// Balance sim for «Яйце-райце»: plays bot-vs-bot games with the real engine and prints the report of docs/BALANCE.md.
//   npm run sim                         (default: 2000 deals)
//   npm run sim -- --games 500
//   npm run sim -- --out docs/balance.md   (also writes the report to a file)
//   npm run sim -- --set target=15,bankPerColor=4   (try other rules without editing cards.ts)
//   npm run sim -- --bot discount=7     (try other weights of the strong bot)
//   npm run sim -- --duel patron=2      (only a duel: the strong bot with these weights against the shipped one)
import { writeFileSync } from 'node:fs';
import { chooseIntent, randomIntent, type BotParams } from '../src/ai/bot.ts';
import { CARDS, MOTIFS, PATRONS, RULES } from '../src/content/cards.ts';
import { applyIntent, cardDef, legalIntents, newGame, resultOf, type Content } from '../src/engine/engine.ts';
import { viewFor } from '../src/engine/view.ts';
import { rng } from '../src/shared/rng.ts';
import type { GameState, Intent, Result, Rules, Seat } from '../src/shared/types.ts';

type Kind = 'greedy' | 'strong' | 'random' | 'rival';        // rival = the strong bot with the --duel weights
interface Args { games: number; out: string | null; set: Record<string, number>; bot: Partial<BotParams>; duel: Partial<BotParams> | null; secs: number }
function parseArgs(argv: string[]): Args {
  const a: Args = { games: 2000, out: null, set: {}, bot: {}, duel: null, secs: 22 };
  const kv = (s: string, into: Record<string, number>): void => { for (const p of s.split(',')) { const [k, v] = p.split('='); into[k] = Number.isNaN(Number(v)) ? (v as unknown as number) : Number(v); } };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--games') a.games = Number(argv[++i]);
    else if (argv[i] === '--out') a.out = argv[++i];
    else if (argv[i] === '--set') kv(argv[++i], a.set);
    else if (argv[i] === '--bot') kv(argv[++i], a.bot as Record<string, number>);
    else if (argv[i] === '--duel') { a.duel = {}; kv(argv[++i], a.duel as Record<string, number>); }
    else if (argv[i] === '--secs') a.secs = Number(argv[++i]);
  }
  return a;
}
const args = parseArgs(process.argv.slice(2));
const C: Content = { rules: { ...RULES, ...args.set } as Rules, cards: CARDS, patrons: PATRONS };

interface Stat { shown: number; bought: number }
interface Agg {
  games: number; firstWins: number; secondWins: number; draws: number; aWins: number; bWins: number;
  byCards: number; turns: number[]; intents: number;
  points: number; winnerPts: number; loserPts: number; margin: number[];
  cards: number; tier: [number, number, number]; patronsTaken: number; winnerPatronPts: number; winnerNoPatron: number;
  reserves: number; draws2: number; discards: number; passes: number; takes: number; pairs: number; buys: number; stuck: number;
  card: Map<string, Stat>; patron: Map<string, Stat>; tokensLeft: number; reservedLeft: number;
}
function newAgg(): Agg {
  return {
    games: 0, firstWins: 0, secondWins: 0, draws: 0, aWins: 0, bWins: 0, byCards: 0, turns: [], intents: 0,
    points: 0, winnerPts: 0, loserPts: 0, margin: [],
    cards: 0, tier: [0, 0, 0], patronsTaken: 0, winnerPatronPts: 0, winnerNoPatron: 0,
    reserves: 0, draws2: 0, discards: 0, passes: 0, takes: 0, pairs: 0, buys: 0, stuck: 0,
    card: new Map(CARDS.map((x) => [x.id, { shown: 0, bought: 0 }])), patron: new Map(PATRONS.map((x) => [x.id, { shown: 0, bought: 0 }])),
    tokensLeft: 0, reservedLeft: 0,
  };
}

function play(seed: number, kinds: [Kind, Kind], first: Seat, agg: Agg, aSeat: Seat): Result {
  let s: GameState = newGame(C, seed, { first });
  const rnd = rng(seed ^ 0x9e3779b9);
  const shown = new Set<string>();
  const note = (): void => { for (const row of s.rows) for (const id of row) if (id) shown.add(id); };
  note();
  for (const id of s.patrons) agg.patron.get(id)!.shown += 1;
  let guard = 0;
  while (s.phase === 'play') {
    if (++guard > 2000) throw new Error(`endless game, seed ${seed}`);
    const seat = s.turn;
    const view = viewFor(C, s, seat);
    const kind = kinds[seat];
    const intent: Intent = kind === 'random' ? randomIntent(view, legalIntents(C, s), rnd)
      : kind === 'rival' ? chooseIntent(C, view, 'strong', { ...args.bot, ...args.duel })
      : chooseIntent(C, view, kind, kind === 'strong' ? args.bot : {});
    const r = applyIntent(C, s, seat, intent, 0);
    if (!r.ok) throw new Error(`bot ${kind} made an illegal move: ${r.error} ${JSON.stringify(intent)} seed ${seed}`);
    s = r.state;
    agg.intents += 1;
    if (intent.t === 'take') { agg.takes += 1; if (intent.colors.length === 2 && intent.colors[0] === intent.colors[1]) agg.pairs += 1; }
    else if (intent.t === 'reserve') agg.reserves += 1;
    else if (intent.t === 'draw') { agg.reserves += 1; agg.draws2 += 1; }
    else if (intent.t === 'discard') agg.discards += intent.tokens.length;
    else if (intent.t === 'pass') agg.passes += 1;
    else if (intent.t === 'buy') { agg.buys += 1; agg.card.get(intent.card)!.bought += 1; shown.add(intent.card); }
    note();
  }
  for (const id of shown) agg.card.get(id)!.shown += 1;
  const res = resultOf(C, s);
  agg.games += 1;
  if (res.winner === null) agg.draws += 1;
  else {
    if (res.winner === s.first) agg.firstWins += 1; else agg.secondWins += 1;
    if (res.winner === aSeat) agg.aWins += 1; else agg.bWins += 1;
    if (res.decidedBy === 'cards') agg.byCards += 1;
    const w = res.scores[res.winner];
    const l = res.scores[res.winner === 0 ? 1 : 0];
    agg.winnerPts += w.points; agg.loserPts += l.points; agg.margin.push(w.points - l.points);
    agg.winnerPatronPts += w.patronPoints;
    if (w.patrons === 0) agg.winnerNoPatron += 1;
  }
  const last = s.log[s.log.length - 1];
  if (last && last.k === 'pass') agg.stuck += 1;
  for (const seat of [0, 1] as Seat[]) {
    const p = s.players[seat];
    const sc = res.scores[seat];
    agg.turns.push(sc.turns);
    agg.points += sc.points;
    agg.cards += sc.cards;
    agg.tokensLeft += sc.tokens;
    agg.reservedLeft += p.reserved.length;
    for (const id of p.cards) agg.tier[cardDef(C, id).tier - 1] += 1;
    for (const id of p.patrons) { agg.patron.get(id)!.bought += 1; agg.patronsTaken += 1; }
  }
  return res;
}

function run(a: Kind, b: Kind, deals: number): Agg {
  const agg = newAgg();
  for (let i = 0; i < deals; i++) {
    const seed = 1000 + i * 7919;
    if (a === b) { play(seed, [a, b], 0, agg, 0); continue; }
    // every deal four times: both seatings and both first movers
    for (const first of [0, 1] as Seat[]) {
      play(seed, [a, b], first, agg, 0);
      play(seed, [b, a], first, agg, 1);
    }
  }
  return agg;
}

const pct = (n: number, d: number): string => (d === 0 ? '-' : (100 * n / d).toFixed(1) + '%');
const ci = (n: number, d: number): string => { const p = n / d; return '±' + (196 * Math.sqrt(p * (1 - p) / d)).toFixed(1); };
const mean = (xs: number[]): number => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
const q = (xs: number[], f: number): number => { const s = xs.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(f * s.length))]; };

const lines: string[] = [];
const out = (s = ''): void => { lines.push(s); console.log(s); };

function summary(title: string, g: Agg): void {
  const seats = g.games * 2;
  const t = mean(g.turns);
  out(`### ${title} (${g.games} games)`);
  out('');
  out('| | |');
  out('|---|---|');
  out(`| First mover wins | ${pct(g.firstWins, g.games)} ${ci(g.firstWins, g.games)} |`);
  out(`| Second mover wins | ${pct(g.secondWins, g.games)} |`);
  out(`| Draws | ${pct(g.draws, g.games)} |`);
  out(`| Decided by fewer pysanky | ${pct(g.byCards, g.games)} |`);
  out(`| Turns per player | mean ${t.toFixed(1)}, 10th-90th percentile ${q(g.turns, 0.1)}-${q(g.turns, 0.9)}, max ${q(g.turns, 0.9999)} |`);
  out(`| Minutes at ${args.secs} s a turn | mean ${(t * 2 * args.secs / 60).toFixed(1)}, 10th-90th ${(q(g.turns, 0.1) * 2 * args.secs / 60).toFixed(0)}-${(q(g.turns, 0.9) * 2 * args.secs / 60).toFixed(0)} |`);
  out(`| Renown: winner / loser | ${(g.winnerPts / Math.max(1, g.games - g.draws)).toFixed(1)} / ${(g.loserPts / Math.max(1, g.games - g.draws)).toFixed(1)} |`);
  out(`| Margin | median ${q(g.margin, 0.5)}, within 3 points ${pct(g.margin.filter((m) => m <= 3).length, g.margin.length)} |`);
  out(`| Pysanky per player | ${(g.cards / seats).toFixed(1)} (tier 1: ${(g.tier[0] / seats).toFixed(1)}, tier 2: ${(g.tier[1] / seats).toFixed(1)}, tier 3: ${(g.tier[2] / seats).toFixed(1)}) |`);
  out(`| Patrons per game | ${(g.patronsTaken / g.games).toFixed(2)} of ${C.rules.patronsOut} |`);
  out(`| Winner's renown from patrons | ${(g.winnerPatronPts / Math.max(1, g.games - g.draws)).toFixed(1)}; winners without a patron ${pct(g.winnerNoPatron, g.games - g.draws)} |`);
  out(`| Turn kinds | take ${pct(g.takes, g.takes + g.buys + g.reserves + g.passes)} (pairs ${pct(g.pairs, g.takes)} of takes), buy ${pct(g.buys, g.takes + g.buys + g.reserves + g.passes)}, reserve ${pct(g.reserves, g.takes + g.buys + g.reserves + g.passes)} |`);
  out(`| Reserves per player | ${(g.reserves / seats).toFixed(2)} (blind ${(g.draws2 / seats).toFixed(2)}); left unbought ${(g.reservedLeft / seats).toFixed(2)} |`);
  out(`| Tokens given back per player | ${(g.discards / seats).toFixed(2)} |`);
  out(`| Forced passes per game | ${(g.passes / g.games).toFixed(3)}; games ended stuck ${g.stuck} |`);
  out('');
}

function duel(title: string, g: Agg, a: string, b: string): void {
  out(`| ${title} | ${a} ${pct(g.aWins, g.games)} ${ci(g.aWins, g.games)} | ${b} ${pct(g.bWins, g.games)} | draws ${pct(g.draws, g.games)} | first mover ${pct(g.firstWins, g.games)} | ${mean(g.turns).toFixed(1)} turns |`);
}

const N = args.games;
if (args.duel) {
  // only the duel: the strong bot with other weights against the shipped one, every deal four times
  const d = run('rival', 'strong', N);
  console.log(`rival ${JSON.stringify(args.duel)} vs strong: ${pct(d.aWins, d.games)} ${ci(d.aWins, d.games)} of ${d.games} games, patrons per game ${(d.patronsTaken / d.games).toFixed(2)}, turns ${mean(d.turns).toFixed(1)}`);
  process.exit(0);
}
out(`# Balance report`);
out('');
out(`Rules: ${JSON.stringify(C.rules)}`);
out(`Bot overrides: ${JSON.stringify(args.bot)}`);
out('');
const ss = run('strong', 'strong', N * 2);
summary('Strong vs strong', ss);
const gg = run('greedy', 'greedy', N);
summary('Greedy vs greedy', gg);
const sg = run('strong', 'greedy', Math.ceil(N / 4));
const gr = run('greedy', 'random', Math.ceil(N / 16));
out('### Duels');
out('');
out('| Pairing | A wins | B wins | Draws | First mover | Turns |');
out('|---|---|---|---|---|---|');
duel(`strong vs greedy, ${sg.games} games`, sg, 'strong', 'greedy');
duel(`greedy vs random, ${gr.games} games`, gr, 'greedy', 'random');
out('');

out('### Motif families (bought / games in which the card was face up or reserved), strong vs strong and greedy vs greedy');
out('');
out('| Motif | Tier | Points | Cost | Strong | Greedy | Weakest colour (strong) |');
out('|---|---|---|---|---|---|---|');
for (const m of MOTIFS) {
  const cards = CARDS.filter((x) => x.motif === m.id);
  const rate = (g: Agg): string => pct(cards.reduce((s, x) => s + g.card.get(x.id)!.bought, 0), cards.reduce((s, x) => s + g.card.get(x.id)!.shown, 0));
  const worst = cards.map((x) => ({ id: x.id, r: ss.card.get(x.id)!.bought / Math.max(1, ss.card.get(x.id)!.shown) })).sort((x, y) => x.r - y.r)[0];
  out(`| ${m.id} | ${m.tier} | ${m.points} | ${m.cost.join(' ')} | ${rate(ss)} | ${rate(gg)} | ${worst.id} ${(100 * worst.r).toFixed(1)}% |`);
}
out('');
out('### Colours (bought cards per player by colour, strong vs strong)');
out('');
for (const col of ['yellow', 'red', 'green', 'blue', 'black']) {
  const n = CARDS.filter((x) => x.color === col).reduce((s, x) => s + ss.card.get(x.id)!.bought, 0);
  out(`- ${col}: ${(n / (ss.games * 2)).toFixed(2)}`);
}
out('');
out('### Patrons (visited / games in which the patron was at the fair)');
out('');
out('| Patron | Points | Needs | Strong | Greedy | Strong vs greedy |');
out('|---|---|---|---|---|---|');
for (const p of PATRONS) {
  const rate = (g: Agg): string => pct(g.patron.get(p.id)!.bought, g.patron.get(p.id)!.shown);
  const needs = Object.entries(p.need).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`).join(', ');
  out(`| ${p.id} | ${p.points} | ${needs} | ${rate(ss)} | ${rate(gg)} | ${rate(sg)} |`);
}
out('');
if (args.out) writeFileSync(args.out, lines.join('\n') + '\n');
