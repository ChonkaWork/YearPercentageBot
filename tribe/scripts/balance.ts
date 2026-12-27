// Sim for «Два вогнища»: plays bot-vs-bot games with the real engine and the real views, checks the cards after every intent,
// and prints the report of docs/BALANCE.md.
//   npm run sim                                  (default: 2000 games per pairing)
//   npm run sim -- --games 500
//   npm run sim -- --out docs/balance-report.md
//   npm run sim -- --pairs ss,gg                 (only some pairings: ss, gg, sg, gr; default all)
//   npm run sim -- --base 500000                 (other deals: an offset for the seeds)
//   npm run sim -- --rules rowStart=5,flips=2    (other numbers of the rules)
//   npm run sim -- --bot person=0.4              (other weights for the strong bot)
//   npm run sim -- --duel person=0               (only a duel: the strong bot with these weights against the shipped one)
import { writeFileSync } from 'node:fs';
import { chooseIntent, randomIntent, type BotParams } from '../src/ai/bot.ts';
import { CARDS, roleOf, RULES, TASKS, taskOf } from '../src/content/cards.ts';
import { allCards, applyIntent, newGame, resultOf } from '../src/engine/engine.ts';
import { countRoles, onlyPass, other, previewTurn, tableOf } from '../src/engine/rules.ts';
import { viewFor } from '../src/engine/view.ts';
import { rng } from '../src/shared/rng.ts';
import { ROLES, type GameState, type Intent, type Role, type Rules, type Seat, type TaskId } from '../src/shared/types.ts';

type Kind = 'greedy' | 'strong' | 'random' | 'rival';
interface Args { games: number; out: string | null; pairs: string[]; base: number; rules: Partial<Rules>; bot: Partial<BotParams>; duel: Partial<BotParams> | null; turnSecs: number; lookSecs: number }
function parseArgs(argv: string[]): Args {
  const a: Args = { games: 2000, out: null, pairs: ['ss', 'gg', 'sg', 'gr'], base: 0, rules: {}, bot: {}, duel: null, turnSecs: 30, lookSecs: 6 };
  const kv = (s: string): Record<string, never> => {
    const into: Record<string, unknown> = {};
    for (const p of s.split(',')) { const [k, v] = p.split('='); into[k] = v === 'true' ? true : v === 'false' ? false : Number(v); }
    return into as Record<string, never>;
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--games') a.games = Number(argv[++i]);
    else if (argv[i] === '--out') a.out = argv[++i];
    else if (argv[i] === '--pairs') a.pairs = argv[++i].split(',');
    else if (argv[i] === '--base') a.base = Number(argv[++i]);
    else if (argv[i] === '--rules') a.rules = kv(argv[++i]);
    else if (argv[i] === '--bot') a.bot = kv(argv[++i]);
    else if (argv[i] === '--duel') a.duel = kv(argv[++i]);
    else throw new Error(`unknown option ${argv[i]}`);
  }
  return a;
}
const args = parseArgs(process.argv.slice(2));
const R: Rules = { ...RULES, ...args.rules };

interface Agg {
  games: number; openerWins: number; byPeople: number; bySecond: number; aWins: number;
  turns: number[]; looks: number; calls: number; called: number[]; lures: number; passes: number; jobs: number[]; declined: number; couldDo: number;
  backs: number; pushed: number; pushedByArrival: number; winner: number[]; loser: number[]; margin: number[];
  halfLead: number; halfTie: number; halfLeadWon: number; leadChanges: number[]; minutes: number[];
  most: Record<Role, { n: number; won: number }>; callsBy: Record<Role, number>; crewPoints: Record<Role, number>; homePeak: number[];
  taskDone: Map<TaskId, number>; taskSeen: Map<TaskId, number>; threatTurns: number; shortTurns: number; noJobTurns: number; pileOut: number; rowLen: number; homeLen: number;
  ms: number; moves: number; maxMs: number; scoreA: number; scoreB: number;
}
function newAgg(): Agg {
  const per = <T,>(f: () => T): Record<Role, T> => ({ r1: f(), r2: f(), r3: f(), r4: f(), r5: f() });
  return { games: 0, openerWins: 0, byPeople: 0, bySecond: 0, aWins: 0, turns: [], looks: 0, calls: 0, called: [], lures: 0, passes: 0, jobs: [], declined: 0, couldDo: 0,
    backs: 0, pushed: 0, pushedByArrival: 0, winner: [], loser: [], margin: [], halfLead: 0, halfTie: 0, halfLeadWon: 0, leadChanges: [], minutes: [],
    most: per(() => ({ n: 0, won: 0 })), callsBy: per(() => 0), crewPoints: per(() => 0), homePeak: [], taskDone: new Map(), taskSeen: new Map(), threatTurns: 0, shortTurns: 0, noJobTurns: 0, pileOut: 0, rowLen: 0, homeLen: 0,
    ms: 0, moves: 0, maxMs: 0, scoreA: 0, scoreB: 0 };
}
const bump = <K,>(m: Map<K, number>, k: K, n = 1): void => { m.set(k, (m.get(k) ?? 0) + n); };
const SORTED = [...CARDS].sort().join();

function play(seed: number, kinds: [Kind, Kind], first: Seat, agg: Agg, aSeat: Seat): void {
  let s: GameState = newGame(R, seed, { first });
  const rnd = rng(seed ^ 0x9e3779b9);
  const diffs: number[] = [];                                    // score of seat 0 minus seat 1 after every turn
  const held = [countRoles([]), countRoles([])];                 // people-turns at each fire, by craft
  let looks = 0; let guard = 0; let peak = 0;
  for (const t of s.tasks) if (t) bump(agg.taskSeen, t);
  while (s.phase === 'play') {
    if (++guard > 400) throw new Error(`endless game, seed ${seed}`);
    const seat = s.turn;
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
    const before = s; s = r.state;
    if (allCards(s).sort().join() !== SORTED) throw new Error(`cards not conserved, seed ${seed}`);
    if (intent.t === 'flip') { looks += 1; if (s.gone.length > before.gone.length) agg.pushedByArrival += 1; continue; }
    if (intent.t === 'again') throw new Error('impossible');
    const out = previewTurn(R, tableOf(before), seat, intent);
    if (!out.ok) throw new Error('impossible');
    const p = out.preview;
    if (intent.t === 'call') { agg.calls += 1; agg.called.push(p.come.length); agg.callsBy[intent.role] += 1; }
    else if (intent.t === 'lure') agg.lures += 1;
    else { agg.passes += 1; if (!onlyPass(before, seat)) throw new Error('a pass that was not forced'); }
    if (p.possible.length > 0) { agg.couldDo += 1; if (p.task === null) agg.declined += 1; }
    if (p.task) {
      bump(agg.taskDone, p.task);
      const t = taskOf(p.task);
      for (const x of ROLES) agg.crewPoints[x] += t.points * t.crew[x] / t.size;
      const opened = p.slot === null ? null : s.tasks[p.slot];
      if (opened) bump(agg.taskSeen, opened);
    }
    if (p.threats.length > 0) agg.threatTurns += 1;
    const open = before.tasks.filter((t) => t !== null).length;
    if (open < R.openTasks) agg.shortTurns += 1;
    if (open === 0) agg.noJobTurns += 1;
    agg.backs += p.back.length; agg.pushed += p.leave.length;
    if (before.deck.length > 0 && s.phase === 'play' && p.row.length === R.rowMax) agg.pushedByArrival += 1;
    diffs.push(s.camps[0].score - s.camps[1].score);
    for (const q of [0, 1] as Seat[]) { const n = countRoles(s.camps[q].home); for (const x of ROLES) held[q][x] += n[x]; }
    peak = Math.max(peak, s.camps[0].home.length, s.camps[1].home.length);
    agg.rowLen += before.row.length; agg.homeLen += before.camps[seat].home.length;
  }
  const res = resultOf(R, s);
  agg.games += 1; agg.turns.push(res.turns); agg.looks += looks; agg.homePeak.push(peak);
  agg.minutes.push((res.turns * args.turnSecs + looks * args.lookSecs) / 60);
  if (s.pile.length === 0) agg.pileOut += 1;
  if (res.winner === s.opener) agg.openerWins += 1;
  if (res.winner === aSeat) agg.aWins += 1;
  if (res.decidedBy === 'people') agg.byPeople += 1; else if (res.decidedBy === 'second') agg.bySecond += 1;
  agg.jobs.push(res.scores[0].tasks.length + res.scores[1].tasks.length);
  const hi = Math.max(res.scores[0].score, res.scores[1].score); const lo = Math.min(res.scores[0].score, res.scores[1].score);
  agg.winner.push(hi); agg.loser.push(lo); agg.margin.push(hi - lo);
  agg.scoreA += res.scores[aSeat].score; agg.scoreB += res.scores[other(aSeat)].score;
  const half = diffs[Math.floor(diffs.length / 2) - 1];           // after half of the turns (both have had equally many or one apart)
  if (half === 0) agg.halfTie += 1; else { agg.halfLead += 1; if ((half > 0 ? 0 : 1) === res.winner) agg.halfLeadWon += 1; }
  let changes = 0; let leader = 0;
  for (const d of diffs) { const l = Math.sign(d); if (l !== 0 && l !== leader) { if (leader !== 0) changes += 1; leader = l; } }
  agg.leadChanges.push(changes);
  for (const q of [0, 1] as Seat[]) {
    // the craft that sat at this fire the most, compared with how many of it there are
    const share = (x: Role): number => held[q][x] / CARDS.filter((c) => roleOf(c) === x).length;
    const top = ROLES.reduce((a, b) => (share(b) > share(a) ? b : a));
    agg.most[top].n += 1; if (res.winner === q) agg.most[top].won += 1;
  }
}

function run(kinds: [Kind, Kind], games: number, base: number): Agg {
  const agg = newAgg();
  const mirror = kinds[0] === kinds[1];
  if (mirror) { for (let i = 0; i < games; i++) play((base + i * 7919) >>> 0, kinds, (i % 2) as Seat, agg, 0); return agg; }
  // every deal four times: both seatings and both first movers, so strength and seat cancel out
  for (let i = 0; i < Math.ceil(games / 4); i++) {
    for (const aSeat of [0, 1] as Seat[]) for (const first of [0, 1] as Seat[]) play((base + i * 7919) >>> 0, aSeat === 0 ? kinds : [kinds[1], kinds[0]], first, agg, aSeat);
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
  const g = a.games; const turns = a.turns.reduce((x, y) => x + y, 0);
  out(`### ${title} (${g} games)`);
  out();
  out(`- first mover wins **${pm(a.openerWins, g)}**; decided by people at the fire ${share(a.byPeople, g)}, by moving second ${share(a.bySecond, g)}`);
  if (kinds[0] !== kinds[1]) out(`- ${kinds[0]} beats ${kinds[1]}: **${pm(a.aWins, g)}**; mean score ${(a.scoreA / g).toFixed(1)} : ${(a.scoreB / g).toFixed(1)}`);
  out(`- leader after half of the turns wins **${pm(a.halfLeadWon, a.halfLead)}** (level at half-time in ${share(a.halfTie, g)}); the lead changes hands ${mean(a.leadChanges).toFixed(2)} times a game, never in ${share(a.leadChanges.filter((x) => x === 0).length, g)}`);
  out(`- turns ${mean(a.turns).toFixed(1)} (10-90%: ${pct(a.turns, 0.1)}-${pct(a.turns, 0.9)}), extra looks in ${share(a.looks, turns)} of turns; about **${mean(a.minutes).toFixed(0)} min** (${pct(a.minutes, 0.1).toFixed(0)}-${pct(a.minutes, 0.9).toFixed(0)}) at ${args.turnSecs} s a turn and ${args.lookSecs} s a look`);
  out(`- score: winner ${mean(a.winner).toFixed(1)} (${pct(a.winner, 0.1)}-${pct(a.winner, 0.9)}), loser ${mean(a.loser).toFixed(1)} (${pct(a.loser, 0.1)}-${pct(a.loser, 0.9)}); margin median ${pct(a.margin, 0.5)}, within 5 points ${share(a.margin.filter((m) => m <= 5).length, g)}`);
  out(`- jobs done ${mean(a.jobs).toFixed(1)} a game (${pct(a.jobs, 0.02)}-${pct(a.jobs, 0.98)}); a doable job is left undone in ${share(a.declined, a.couldDo)} of the turns that could do one`);
  out(`- the job pile runs out in ${share(a.pileOut, g)} of games; turns with fewer than three open jobs ${share(a.shortTurns, turns)}, with none ${share(a.noJobTurns, turns)}`);
  const c = a.called; const cn = (k: number): string => share(c.filter((x) => x === k).length, c.length);
  out(`- a call brings ${mean(c).toFixed(2)} people (one ${cn(1)}, two ${cn(2)}, three ${cn(3)}, four or more ${share(c.filter((x) => x > 3).length, c.length)}); lures ${(a.lures / g).toFixed(2)} a game; forced passes in all these games: ${a.passes}`);
  out(`- on the path ${(a.rowLen / turns).toFixed(1)} cards at the moment of a move, at the mover's fire ${(a.homeLen / turns).toFixed(1)} people (peak of the game ${mean(a.homePeak).toFixed(1)}); walked back from a full fire ${(a.backs / g).toFixed(2)} a game, left the game ${((a.pushed + a.pushedByArrival) / g).toFixed(1)}`);
  out(`- a turn leaves the opponent something they can finish at once in ${share(a.threatTurns, turns)} of turns`);
  out(`- win share of the player whose most-held craft was: ${ROLES.map((r) => `${r} ${share(a.most[r].won, a.most[r].n)} (${a.most[r].n})`).join(', ')}`);
  const cp = ROLES.reduce((s, r) => s + a.crewPoints[r], 0);
  out(`- share of calls: ${ROLES.map((r) => `${r} ${share(a.callsBy[r], a.calls)}`).join(', ')}; share of the points earned: ${ROLES.map((r) => `${r} ${share(a.crewPoints[r], cp)}`).join(', ')}`);
  out(`- how often an open job gets done: ${TASKS.slice().sort((x, y) => x.points - y.points || x.id.localeCompare(y.id)).map((t) => `${t.id}(${t.points}) ${Math.round(100 * (a.taskDone.get(t.id) ?? 0) / Math.max(1, a.taskSeen.get(t.id) ?? 0))}%`).join(', ')}`);
  if (a.moves > 0) out(`- strong bot: ${(a.ms / a.moves).toFixed(2)} ms a decision, slowest ${a.maxMs.toFixed(0)} ms`);
  out();
}

const N = args.games; const B = args.base;
out('# «Два вогнища»: sim report');
out();
out(`Rules: ${JSON.stringify(R)}. ${N} games per pairing (mixed pairings play each deal 4 times). All 64 cards are checked after every intent.`);
out();
if (args.duel) report(`duel: the strong bot with ${JSON.stringify(args.duel)} against the shipped one`, ['rival', 'strong'], run(['rival', 'strong'], N, B + 5000));
else {
  if (args.pairs.includes('ss')) report('strong against strong', ['strong', 'strong'], run(['strong', 'strong'], N, B + 1000));
  if (args.pairs.includes('gg')) report('greedy against greedy', ['greedy', 'greedy'], run(['greedy', 'greedy'], N, B + 2000));
  if (args.pairs.includes('sg')) report('strong against greedy', ['strong', 'greedy'], run(['strong', 'greedy'], N, B + 3000));
  if (args.pairs.includes('gr')) report('greedy against random', ['greedy', 'random'], run(['greedy', 'random'], N, B + 4000));
}
if (args.out) writeFileSync(args.out, lines.join('\n') + '\n');
