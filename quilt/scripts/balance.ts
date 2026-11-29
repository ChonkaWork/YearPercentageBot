// Balance sim for «Шито-крито»: plays bot-vs-bot games with the real engine and prints the report of docs/BALANCE.md.
//   npm run sim                      (default: 2000 games per pairing, strong bot depth 2; the game ships depth 4)
//   npm run sim -- --games 400 --depth 2
//   npm run sim -- --out docs/balance-d2.md   (also writes the report to a file)
//   npm run sim -- --quick           (only strong vs strong and strong vs greedy)
//   npm run sim -- --set end=40,startThread=5,catSize=5   (try other rules without editing pieces.ts)
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chooseIntent, randomIntent, type BotParams } from '../src/ai/bot.ts';
import { PIECES, RULES } from '../src/content/pieces.ts';
import { applyIntent, mulberry32, newGame, offersOf, passGain, resultOf, type Content } from '../src/engine/engine.ts';
import type { GameState, Intent, Result, Rules, Seat } from '../src/shared/types.ts';

type Player = { kind: 'greedy' | 'strong' | 'random'; params?: Partial<BotParams> };

interface Args { games: number; depth: number; out: string | null; set: Record<string, number | string>; quick: boolean }
function parseArgs(argv: string[]): Args {
  const a: Args = { games: 2000, depth: 2, out: null, set: {}, quick: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--games') a.games = Number(argv[++i]);
    else if (argv[i] === '--depth') a.depth = Number(argv[++i]);
    else if (argv[i] === '--out') a.out = argv[++i];
    else if (argv[i] === '--quick') a.quick = true;
    else if (argv[i] === '--set') for (const kv of argv[++i].split(',')) { const [k, v] = kv.split('='); a.set[k] = Number.isNaN(Number(v)) ? v : Number(v); }
  }
  return a;
}

interface PieceStat { seen: number; could: number; picked: number; bought: number }
interface Agg {
  games: number; firstWins: number; secondWins: number; draws: number; seat0Wins: number;
  aWins: number; bWins: number;                       // by player label (A = players[0] argument)
  scoreSum: number; scoreSq: number; scoreMin: number; scoreMax: number;
  holes: number; patches: number; passes: number; volPasses: number; forcedPasses: number; decisions: number;
  thread: number; spiders: number; actions: number;
  catNone: number; catFirst: number; catSecond: number; catWinnerAlsoWon: number;
  latkyFirst: number; latkySecond: number;
  close: number; margins: number[];
  leftover: number; negScores: number;
  piece: Map<string, PieceStat>;
  winnerPasses: number; loserPasses: number;
  tieSteps: number;
  passByThird: [number, number, number]; forcedByThird: [number, number, number]; forcedNoFit: number; passSteps: number;
}

function newAgg(c: Content): Agg {
  return {
    games: 0, firstWins: 0, secondWins: 0, draws: 0, seat0Wins: 0, aWins: 0, bWins: 0,
    scoreSum: 0, scoreSq: 0, scoreMin: 1e9, scoreMax: -1e9, holes: 0, patches: 0, passes: 0, volPasses: 0, forcedPasses: 0, decisions: 0,
    thread: 0, spiders: 0, actions: 0, catNone: 0, catFirst: 0, catSecond: 0, catWinnerAlsoWon: 0,
    latkyFirst: 0, latkySecond: 0, close: 0, margins: [], leftover: 0, negScores: 0,
    piece: new Map(c.pieces.map((p) => [p.id, { seen: 0, could: 0, picked: 0, bought: 0 }])),
    winnerPasses: 0, loserPasses: 0, tieSteps: 0,
    passByThird: [0, 0, 0], forcedByThird: [0, 0, 0], forcedNoFit: 0, passSteps: 0,
  };
}

function pick(c: Content, s: GameState, seat: Seat, pl: Player, rnd: () => number): Intent {
  if (pl.kind === 'random') return randomIntent(c, s, seat, rnd);
  return chooseIntent(c, s, seat, pl.kind, pl.params);
}

/** Plays one game. `players[k]` sits on seat k. */
function playGame(c: Content, seed: number, first: Seat, players: [Player, Player], agg: Agg, aSeat: Seat): Result {
  let s = newGame(c, seed, { first });
  const rnd = mulberry32(seed ^ 0x5bd1e995);
  let guard = 0;
  while (s.phase === 'play') {
    if (++guard > 400) throw new Error('game does not end');
    const seat = s.turn;
    const intent = pick(c, s, seat, players[seat], rnd);
    if (s.pending === 0) {
      agg.decisions++;
      const offers = offersOf(c, s);
      let takeable = 0;
      for (const o of offers) {
        const st = agg.piece.get(o.piece)!;
        st.seen++;
        if (o.affordable && o.fits) { st.could++; takeable++; }
      }
      if (intent.t === 'buy') { agg.piece.get(intent.piece)!.picked++; agg.piece.get(intent.piece)!.bought++; }
      if (intent.t === 'pass') {
        const third = Math.min(2, Math.floor(3 * s.players[seat].pos / c.rules.end));
        agg.passByThird[third]++;
        agg.passSteps += passGain(c, s);
        if (takeable > 0) agg.volPasses++;
        else {
          agg.forcedPasses++;
          agg.forcedByThird[third]++;
          if (!offers.some((o) => o.fits)) agg.forcedNoFit++;
        }
      }
      if (s.players[0].pos === s.players[1].pos && s.seq > 0) agg.tieSteps++;
    }
    const r = applyIntent(c, s, seat, intent, 0);
    if (!r.ok) throw new Error(`bot made an illegal move: ${r.error} ${JSON.stringify(intent)}`);
    s = r.state;
    agg.actions++;
  }
  const res = resultOf(c, s);
  agg.games++;
  const second: Seat = first === 0 ? 1 : 0;
  if (res.decidedBy === 'tie') agg.draws++;
  {
    if (res.winner === first) agg.firstWins++; else agg.secondWins++;
    if (res.winner === 0) agg.seat0Wins++;
    if (res.winner === aSeat) agg.aWins++; else agg.bWins++;
    agg.winnerPasses += res.scores[res.winner].passes;
    agg.loserPasses += res.scores[res.winner === 0 ? 1 : 0].passes;
  }
  for (const seat of [0, 1] as const) {
    const sc = res.scores[seat];
    agg.scoreSum += sc.total; agg.scoreSq += sc.total * sc.total;
    agg.scoreMin = Math.min(agg.scoreMin, sc.total); agg.scoreMax = Math.max(agg.scoreMax, sc.total);
    agg.holes += sc.holes; agg.patches += sc.patches; agg.passes += sc.passes; agg.thread += sc.thread; agg.spiders += sc.spiders;
    if (sc.total < 0) agg.negScores++;
  }
  if (s.cat === null) agg.catNone++;
  else { if (s.cat === first) agg.catFirst++; else agg.catSecond++; if (res.winner === s.cat) agg.catWinnerAlsoWon++; }
  agg.latkyFirst += s.players[first].latky; agg.latkySecond += s.players[second].latky;
  const margin = Math.abs(res.scores[0].total - res.scores[1].total);
  agg.margins.push(margin);
  if (margin <= 5) agg.close++;
  agg.leftover += s.circle.length;
  return res;
}

/** A and B meet `games` times; seats and the first move alternate so that every combination is equally common. */
function match(c: Content, a: Player, b: Player, games: number, seedBase: number): Agg {
  const agg = newAgg(c);
  for (let g = 0; g < games; g++) {
    const seed = (seedBase + (g >> 2) * 7919) >>> 0;      // the same circle is played four times: both seatings x both first movers
    const aSeat: Seat = (g & 1) === 0 ? 0 : 1;
    const first: Seat = (g & 2) === 0 ? 0 : 1;
    const players: [Player, Player] = aSeat === 0 ? [a, b] : [b, a];
    playGame(c, seed, first, players, agg, aSeat);
  }
  return agg;
}

const pct = (n: number, d: number): string => (d === 0 ? 'n/a' : (100 * n / d).toFixed(1) + '%');
const f1 = (n: number): string => n.toFixed(1);
/** Half-width of the 95% interval of a share, in percentage points. */
const ci = (n: number, d: number): string => { const p = n / d; return '±' + (196 * Math.sqrt(p * (1 - p) / d)).toFixed(1); };

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  const rules: Rules = { ...RULES };
  for (const [k, v] of Object.entries(args.set)) (rules as unknown as Record<string, number | string>)[k] = v;
  const c: Content = { rules, pieces: PIECES };
  const strong: Player = { kind: 'strong', params: { depth: args.depth } };
  const greedy: Player = { kind: 'greedy' };
  const random: Player = { kind: 'random' };
  const N = args.games;
  const t0 = Date.now();
  const lines: string[] = [];
  const out = (s = ''): void => { lines.push(s); };

  const mirror = match(c, strong, strong, N, 1000);
  const tMirror = Date.now() - t0;
  const sg = match(c, strong, greedy, N, 500000);
  const gg = args.quick ? null : match(c, greedy, greedy, N, 900000);
  const gr = args.quick ? null : match(c, greedy, random, Math.min(N, 1000), 1300000);
  const deep = args.quick ? null : match(c, { kind: 'strong', params: { depth: args.depth + 2 } }, strong, Math.min(N, 400), 1700000);
  const noPass = args.quick ? null : match(c, strong, { kind: 'strong', params: { depth: args.depth, noPass: 1 } }, Math.min(N, 800), 2100000);

  const decided = mirror.games;
  const mean = mirror.scoreSum / (2 * mirror.games);
  const sd = Math.sqrt(mirror.scoreSq / (2 * mirror.games) - mean * mean);
  const total = PIECES.reduce((n, p) => n + p.cells.length, 0);

  out('# Balance report: «Шито-крито»');
  out('');
  out(`Generated by \`scripts/balance.ts\`. Games per pairing: ${N}. Strong bot depth: ${args.depth}. Every circle is played four times (both seatings, both first movers).`);
  out('');
  out('## Content');
  out('');
  out(`- Quilt ${rules.grid}x${rules.grid}, track 0..${rules.end}, bells at ${rules.bells.join(', ')}, bonus patches at ${rules.latky.join(', ')}.`);
  out(`- Start ${rules.startThread} thread (second player +${rules.secondSeatThread}, equal totals go to the ${rules.tieTo} mover), ${rules.window} patches for sale, hole penalty ${rules.holePenalty}, cat ${rules.catSize}x${rules.catSize} = +${rules.catBonus}.`);
  out(`- ${PIECES.length} patches, ${total} cells in total (two quilts hold ${2 * rules.grid * rules.grid}), ${PIECES.reduce((n, p) => n + p.spiders, 0)} spiders, total cost ${PIECES.reduce((n, p) => n + p.cost, 0)}, total time ${PIECES.reduce((n, p) => n + p.time, 0)}.`);
  out('');
  out('## Targets');
  out('');
  out('| # | Metric | Target | Result | Pass |');
  out('|---|---|---|---|---|');
  const row = (id: string, metric: string, target: string, result: string, ok: boolean): void => out(`| ${id} | ${metric} | ${target} | ${result} | ${ok ? 'yes' : 'NO'} |`);
  const fp = mirror.firstWins / decided;
  row('B1', 'First mover wins (strong vs strong)', '47-53%', `${pct(mirror.firstWins, decided)} ${ci(mirror.firstWins, decided)}`, fp >= 0.47 && fp <= 0.53);
  const sgw = sg.aWins / sg.games;
  row('B2', 'Strong beats greedy', 'at least 65%', `${pct(sg.aWins, sg.games)} ${ci(sg.aWins, sg.games)}`, sgw >= 0.65);
  if (gr) row('B3', 'Greedy beats random', 'at least 90%', pct(gr.aWins, gr.games), gr.aWins / gr.games >= 0.9);
  const rates = [...mirror.piece.entries()].map(([id, st]) => ({ id, rate: st.could === 0 ? 0 : st.picked / st.could, ...st }));
  const maxR = rates.reduce((a, b) => (b.rate > a.rate ? b : a));
  const minR = rates.reduce((a, b) => (b.rate < a.rate ? b : a));
  row('B4', 'No auto-pick: highest pick rate when affordable and fitting', 'under 75%', `${maxR.id} ${pct(maxR.picked, maxR.could)}`, maxR.rate < 0.75);
  row('B5', 'No dead patch: lowest pick rate when affordable and fitting', 'over 8%', `${minR.id} ${pct(minR.picked, minR.could)}`, minR.rate > 0.08);
  const vol = mirror.volPasses / mirror.decisions;
  row('B6', 'Voluntary passes (a patch could be bought), share of decisions', '8-35%', pct(mirror.volPasses, mirror.decisions), vol >= 0.08 && vol <= 0.35);
  if (noPass) row('B7', 'Strong beats a strong bot that hates passing', 'at least 55%', `${pct(noPass.aWins, noPass.games)} ${ci(noPass.aWins, noPass.games)}`, noPass.aWins / noPass.games >= 0.55);
  row('B8', 'Mean final score (strong vs strong)', '5-25', f1(mean), mean >= 5 && mean <= 25);
  const catRate = 1 - mirror.catNone / mirror.games;
  row('B9', 'The cat is won by somebody', '35-80%', pct(mirror.games - mirror.catNone, mirror.games), catRate >= 0.35 && catRate <= 0.8);
  const closeR = mirror.close / mirror.games;
  row('B10', 'Games decided by 5 points or fewer', '25-55%', pct(mirror.close, mirror.games), closeR >= 0.25 && closeR <= 0.55);
  row('B11', `Equal totals (the win goes to the ${rules.tieTo} mover)`, 'under 10%', pct(mirror.draws, mirror.games), mirror.draws / mirror.games < 0.1);
  const acts = mirror.actions / mirror.games;
  row('B12', 'Actions per game (both players, incl. bonus patches)', '30-48', f1(acts), acts >= 30 && acts <= 48);
  out('');
  out('## Strong vs strong');
  out('');
  out(`- Score: mean ${f1(mean)}, sd ${f1(sd)}, min ${mirror.scoreMin}, max ${mirror.scoreMax}; negative scores ${pct(mirror.negScores, 2 * mirror.games)}.`);
  out(`- Per player: ${f1(mirror.patches / (2 * mirror.games))} patches sewn (incl. bonus), ${f1(mirror.holes / (2 * mirror.games))} holes left, ${f1(mirror.spiders / (2 * mirror.games))} spiders, ${f1(mirror.thread / (2 * mirror.games))} thread at the end, ${f1(mirror.passes / (2 * mirror.games))} passes.`);
  out(`- Passes: voluntary ${pct(mirror.volPasses, mirror.decisions)} of decisions, forced ${pct(mirror.forcedPasses, mirror.decisions)}. Winner passes ${f1(mirror.winnerPasses / decided)} times, loser ${f1(mirror.loserPasses / decided)}.`);
  out(`- Passes by third of the night (per game, both players): ${mirror.passByThird.map((n) => f1(n / mirror.games)).join(' / ')}; of them forced: ${mirror.forcedByThird.map((n) => f1(n / mirror.games)).join(' / ')}. Forced because nothing fits: ${f1(mirror.forcedNoFit / mirror.games)} per game. Mean pass length ${(mirror.passSteps / Math.max(1, mirror.volPasses + mirror.forcedPasses)).toFixed(2)} steps.`);
  out(`- Cat: nobody ${pct(mirror.catNone, mirror.games)}, first mover ${pct(mirror.catFirst, mirror.games)}, second ${pct(mirror.catSecond, mirror.games)}; the cat's owner wins ${pct(mirror.catWinnerAlsoWon, mirror.games - mirror.catNone)} of those games.`);
  out(`- Bonus patches per game: first mover ${(mirror.latkyFirst / mirror.games).toFixed(2)}, second ${(mirror.latkySecond / mirror.games).toFixed(2)}.`);
  const m = [...mirror.margins].sort((a, b) => a - b);
  out(`- Margin: median ${m[m.length >> 1]}, 90th percentile ${m[Math.floor(m.length * 0.9)]}. Patches left in the circle: ${f1(mirror.leftover / mirror.games)}.`);
  out(`- Decisions on a shared space (the later arrival moves again): ${pct(mirror.tieSteps, mirror.decisions)}.`);
  out(`- Speed: ${(tMirror / mirror.games).toFixed(1)} ms per game on this machine (two strong bots).`);
  out('');
  out('## Other pairings');
  out('');
  out('| Pairing | A wins | B wins | Equal totals | Mean score |');
  out('|---|---|---|---|---|');
  const pair = (name: string, a: Agg | null): void => { if (a) out(`| ${name} | ${pct(a.aWins, a.games)} | ${pct(a.bWins, a.games)} | ${pct(a.draws, a.games)} | ${f1(a.scoreSum / (2 * a.games))} |`); };
  pair('strong (A) vs greedy (B)', sg);
  pair('greedy vs greedy', gg);
  pair('greedy (A) vs random (B)', gr);
  pair(`strong depth ${args.depth + 2} (A) vs depth ${args.depth} (B)`, deep);
  pair('strong (A) vs never-pass strong (B)', noPass);
  if (gg) out(`\nGreedy vs greedy: first mover wins ${pct(gg.firstWins, gg.games)}, mean ${f1(gg.holes / (2 * gg.games))} holes.`);
  out('');
  out('## Patches (strong vs strong)');
  out('');
  out('`could` = times the patch was for sale to a player who could afford and fit it; `pick` = share of those decisions in which it was bought; `sold` = share of games in which somebody bought it.');
  out('');
  out('| Patch | Cells | Cost | Time | Spiders | could | pick | sold |');
  out('|---|---|---|---|---|---|---|---|');
  for (const p of PIECES) {
    const st = mirror.piece.get(p.id)!;
    out(`| ${p.name} (${p.id}) | ${p.cells.length} | ${p.cost} | ${p.time} | ${p.spiders} | ${st.could} | ${pct(st.picked, st.could)} | ${pct(st.bought, mirror.games)} |`);
  }
  out('');
  const text = lines.join('\n');
  console.log(text);
  if (args.out) {
    const here = fileURLToPath(new URL('.', import.meta.url));
    writeFileSync(resolve(here, '..', args.out), text + '\n');
  }
}

main();
