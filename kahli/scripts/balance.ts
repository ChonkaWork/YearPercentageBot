// Sim for «Кахлі»: plays bot-vs-bot games with the real engine and the real views, checks the tile count after every
// intent, and prints the report of docs/BALANCE.md.
//   npm run sim                          (default: 1000 deals per pairing)
//   npm run sim -- --games 300
//   npm run sim -- --out docs/balance-report.md
//   npm run sim -- --layout 1            (another stove layout: step 1, 3 or 4; ours is 2)
//   npm run sim -- --stove free          (only one stove: painted or free; default both)
//   npm run sim -- --pairs ss,gg         (only some pairings: ss, gg, sg, gr; default all)
//   npm run sim -- --base 500000         (other deals: an offset for the seeds)
//   npm run sim -- --bot partialNow=0.7  (other weights for the strong bot)
//   npm run sim -- --duel adj=0          (only a duel: the strong bot with these weights against the shipped one)
import { writeFileSync } from 'node:fs';
import { chooseIntent, randomIntent, type BotParams } from '../src/ai/bot.ts';
import { layoutOf, RULES } from '../src/content/rules.ts';
import { applyIntent, newGame, resultOf, tileCensus } from '../src/engine/engine.ts';
import { viewFor } from '../src/engine/view.ts';
import { rng } from '../src/shared/rng.ts';
import { COLORS, type GameState, type Intent, type Result, type Rules, type Seat } from '../src/shared/types.ts';

type Kind = 'greedy' | 'strong' | 'random' | 'rival';
interface Args { games: number; out: string | null; layout: number; stove: 'painted' | 'free' | 'both'; pairs: string[]; base: number; bot: Partial<BotParams>; duel: Partial<BotParams> | null; secs: number }
function parseArgs(argv: string[]): Args {
  const a: Args = { games: 1000, out: null, layout: 2, stove: 'both', pairs: ['ss', 'gg', 'sg', 'gr'], base: 0, bot: {}, duel: null, secs: 25 };
  const kv = (s: string, into: Record<string, number>): void => { for (const p of s.split(',')) { const [k, v] = p.split('='); into[k] = Number(v); } };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--games') a.games = Number(argv[++i]);
    else if (argv[i] === '--out') a.out = argv[++i];
    else if (argv[i] === '--layout') a.layout = Number(argv[++i]);
    else if (argv[i] === '--stove') a.stove = argv[++i] as Args['stove'];
    else if (argv[i] === '--pairs') a.pairs = argv[++i].split(',');
    else if (argv[i] === '--base') a.base = Number(argv[++i]);
    else if (argv[i] === '--bot') kv(argv[++i], a.bot as Record<string, number>);
    else if (argv[i] === '--duel') { a.duel = {}; kv(argv[++i], a.duel as Record<string, number>); }
    else if (argv[i] === '--secs') a.secs = Number(argv[++i]);
  }
  return a;
}
const args = parseArgs(process.argv.slice(2));
const R: Rules = { ...RULES, layout: layoutOf(args.layout) };

interface Agg {
  games: number; openerWins: number; secondWins: number; draws: number; byRows: number; aWins: number; bWins: number;
  rounds: number[]; picks: number; places: number; winner: number[]; loser: number[]; margin: number[];
  gained: number; lost: number; bonus: number; bRows: number; bCols: number; bColors: number; tiles: number;
  floorPicks: number; broke: number; spilled: number; refills: number; dumps: number; stuck: number;
  ms: number; moves: number; maxMs: number; scoreA: number; scoreB: number;
}
function newAgg(): Agg {
  return { games: 0, openerWins: 0, secondWins: 0, draws: 0, byRows: 0, aWins: 0, bWins: 0, rounds: [], picks: 0, places: 0, winner: [], loser: [], margin: [],
    gained: 0, lost: 0, bonus: 0, bRows: 0, bCols: 0, bColors: 0, tiles: 0, floorPicks: 0, broke: 0, spilled: 0, refills: 0, dumps: 0, stuck: 0,
    ms: 0, moves: 0, maxMs: 0, scoreA: 0, scoreB: 0 };
}

function play(seed: number, kinds: [Kind, Kind], first: Seat, free: boolean, agg: Agg, aSeat: Seat): Result {
  let s: GameState = newGame(R, seed, { first, free });
  const rnd = rng(seed ^ 0x9e3779b9);
  let guard = 0;
  while (s.phase !== 'done') {
    if (++guard > 1000) throw new Error(`endless game, seed ${seed}`);
    const seat: Seat = s.phase === 'draft' ? s.turn : (viewFor(R, s, 0).toPlace[0] ? 0 : 1);
    const view = viewFor(R, s, seat);
    const kind = kinds[seat];
    const t0 = performance.now();
    const intent: Intent = kind === 'random' ? randomIntent(R, view, rnd)
      : kind === 'rival' ? chooseIntent(R, view, 'strong', { ...args.bot, ...args.duel })
      : chooseIntent(R, view, kind, kind === 'strong' ? args.bot : {});
    const dt = performance.now() - t0;
    if (kind === 'strong') { agg.ms += dt; agg.moves += 1; if (dt > agg.maxMs) agg.maxMs = dt; }
    const r = applyIntent(R, s, seat, intent, 0);
    if (!r.ok) throw new Error(`bot ${kind} made an illegal move: ${r.error} ${JSON.stringify(intent)} seed ${seed}`);
    const before = s.seq;
    s = r.state;
    const census = tileCensus(s);
    for (const k of COLORS) if (census[k] !== R.perColor) throw new Error(`tiles not conserved (${k}: ${census[k]}), seed ${seed}`);
    if (intent.t === 'pick') agg.picks += 1; else agg.places += 1;
    for (const e of s.log) {
      if (e.seq <= before) continue;
      if (e.k === 'pick') { if (e.to === 'floor') agg.floorPicks += 1; agg.broke += e.broke; agg.spilled += e.spilled; }
      else if (e.k === 'round') { if (e.refilled) agg.refills += 1; }
      else if (e.k === 'dump') agg.dumps += 1;
      else if (e.k === 'stuck') agg.stuck += 1;
    }
  }
  const res = resultOf(R, s);
  agg.games += 1;
  agg.rounds.push(res.rounds);
  if (res.winner === null) agg.draws += 1;
  else {
    if (res.winner === s.opener) agg.openerWins += 1; else agg.secondWins += 1;
    if (res.winner === aSeat) agg.aWins += 1; else agg.bWins += 1;
    if (res.decidedBy === 'rows') agg.byRows += 1;
  }
  const hi = Math.max(res.scores[0].score, res.scores[1].score); const lo = Math.min(res.scores[0].score, res.scores[1].score);
  agg.winner.push(hi); agg.loser.push(lo); agg.margin.push(hi - lo);
  agg.scoreA += res.scores[aSeat].score; agg.scoreB += res.scores[aSeat === 0 ? 1 : 0].score;
  for (const sc of res.scores) {
    agg.gained += sc.gained; agg.lost += sc.lost; agg.bonus += sc.bonus.points; agg.bRows += sc.bonus.rows; agg.bCols += sc.bonus.cols;
    agg.bColors += sc.bonus.colors; agg.tiles += sc.tiles;
  }
  return res;
}

function run(kinds: [Kind, Kind], deals: number, free: boolean, base: number): Agg {
  const agg = newAgg();
  const mirror = kinds[0] === kinds[1];
  for (let i = 0; i < deals; i++) {
    const seed = (base + i * 7919) >>> 0;
    if (mirror) { play(seed, kinds, (i % 2) as Seat, free, agg, 0); continue; }
    // every deal four times: both seatings and both openers, so strength and seat cancel out of the opener number
    for (const aSeat of [0, 1] as Seat[]) for (const first of [0, 1] as Seat[]) {
      play(seed, aSeat === 0 ? kinds : [kinds[1], kinds[0]], first, free, agg, aSeat);
    }
  }
  return agg;
}

const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const pct = (a: number[], p: number): number => { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
const share = (n: number, of: number): string => `${(100 * n / Math.max(1, of)).toFixed(1)}%`;
const pm = (n: number, of: number): string => { const p = n / Math.max(1, of); return `${(100 * p).toFixed(1)}% ±${(196 * Math.sqrt(p * (1 - p) / Math.max(1, of))).toFixed(1)}`; };

const lines: string[] = [];
const out = (s = ''): void => { lines.push(s); console.log(s); };

function report(title: string, kinds: [Kind, Kind], a: Agg): void {
  const g = a.games; const seats = 2 * g;
  out(`### ${title} (${g} games)`);
  out();
  out(`- opener wins **${pm(a.openerWins, g)}**, second ${share(a.secondWins, g)}, shared wins ${share(a.draws, g)}, decided by rows ${share(a.byRows, g)}`);
  if (kinds[0] !== kinds[1]) out(`- ${kinds[0]} beats ${kinds[1]}: **${pm(a.aWins, g)}** (${share(a.bWins, g)} the other way); mean score ${(a.scoreA / g).toFixed(1)} : ${(a.scoreB / g).toFixed(1)}`);
  const hist = new Map<number, number>(); for (const r of a.rounds) hist.set(r, (hist.get(r) ?? 0) + 1);
  out(`- rounds: mean ${mean(a.rounds).toFixed(2)}; ${[...hist.keys()].sort((x, y) => x - y).map((r) => `${r}: ${share(hist.get(r) as number, g)}`).join(', ')}`);
  out(`- final score: winner mean ${mean(a.winner).toFixed(1)} (10-90%: ${pct(a.winner, 0.1)}-${pct(a.winner, 0.9)}), loser mean ${mean(a.loser).toFixed(1)} (${pct(a.loser, 0.1)}-${pct(a.loser, 0.9)}); margin median ${pct(a.margin, 0.5)}, within 5 points ${share(a.margin.filter((m) => m <= 5).length, g)}`);
  out(`- per player: ${(a.gained / seats).toFixed(1)} from tiles, -${(a.lost / seats).toFixed(1)} for shards, +${(a.bonus / seats).toFixed(1)} bonus (rows ${(a.bRows / seats).toFixed(2)}, columns ${(a.bCols / seats).toFixed(2)}, kinds ${(a.bColors / seats).toFixed(2)}); ${(a.tiles / seats).toFixed(1)} tiles on the stove`);
  out(`- picks per game ${(a.picks / g).toFixed(1)} (about ${(a.picks / g * args.secs / 60).toFixed(0)} min at ${args.secs} s a pick); straight to the shards ${share(a.floorPicks, a.picks)} of picks; tiles broken per player ${(a.broke / seats).toFixed(1)}, past the last slot ${(a.spilled / seats).toFixed(2)}; bag refilled ${(a.refills / g).toFixed(2)} times a game`);
  if (a.places > 0 || a.dumps > 0 || a.stuck > 0) out(`- free stove: ${(a.places / g).toFixed(1)} column choices a game, ${(a.dumps / g).toFixed(3)} shelves a game fell to the shards for lack of a column; games ended because no row could be completed: ${a.stuck}`);
  if (a.moves > 0) out(`- strong bot: ${(a.ms / a.moves).toFixed(2)} ms a move, slowest ${a.maxMs.toFixed(0)} ms`);
  out();
}

const N = args.games;
const STOVES = args.stove === 'both' ? [false, true] : [args.stove === 'free'];
out(`# «Кахлі»: sim report`);
out();
out(`Layout step ${args.layout}; ${N} deals per pairing (mixed pairings play each deal 4 times). Tile conservation checked after every intent.`);
out();
if (args.duel) {
  for (const free of STOVES) report(`duel: rival (${JSON.stringify(args.duel)}) vs strong, ${free ? 'free stove' : 'painted stove'}`, ['rival', 'strong'], run(['rival', 'strong'], N, free, 1000));
} else {
  for (const free of STOVES) {
    const name = free ? 'free stove' : 'painted stove';
    out(`## ${name}`);
    out();
    const B = args.base;
    if (args.pairs.includes('ss')) report(`strong vs strong, ${name}`, ['strong', 'strong'], run(['strong', 'strong'], N * 2, free, B + 1000));
    if (args.pairs.includes('gg')) report(`greedy vs greedy, ${name}`, ['greedy', 'greedy'], run(['greedy', 'greedy'], N * 2, free, B + 2000));
    if (args.pairs.includes('sg')) report(`strong vs greedy, ${name}`, ['strong', 'greedy'], run(['strong', 'greedy'], Math.ceil(N / 2), free, B + 3000));
    if (args.pairs.includes('gr')) report(`greedy vs random, ${name}`, ['greedy', 'random'], run(['greedy', 'random'], Math.ceil(N / 8), free, B + 4000));
  }
}
if (args.out) writeFileSync(args.out, lines.join('\n') + '\n');
