// Balance sim for «Лиса гора»: plays bot-vs-bot games with the real engine and prints the tables of docs/BALANCE.md.
//   npm run sim                                  (every section, 400 games per pairing; about an hour)
//   npm run sim -- --only base --games 1000      (sections: base, powers, matrix, pieces, timing)
//   npm run sim -- --only powers --level strong --charms tsap,krit
//   npm run sim -- --depth 5 --nodes 300000      (the strong bot's search; default: 3 plies without a node budget)
//   npm run sim -- --set tsapDiagonal=true,voron=2   (a rule detail or the uses of a charm, see RULE_PARAMS in core.ts)
//   npm run sim -- --setup 0110                  (another setup order)
//   npm run sim -- --only matrix --part 0/4      (a quarter of the pairs, raw `pair` lines; --have <file> skips pairs
//                                                 already in a file; --pairs <file> builds the table from such lines)
//   npm run sim -- --out docs/balance-run.md
import { readFileSync, writeFileSync } from 'node:fs';
import { BOT, chooseIntent } from '../src/ai/bot.ts';
import type { SearchParams } from '../src/ai/search.ts';
import { RULES } from '../src/content/powers.ts';
import { POWER_IDS, RULE_PARAMS, type RuleParams } from '../src/engine/core.ts';
import { applyIntent, mulberry32, newGame } from '../src/engine/engine.ts';
import type { BotLevel, EndReason, GameState, PowerId, Seat } from '../src/shared/types.ts';

interface Args { games: number; only: string[] | null; depth: number | null; nodes: number | null; out: string | null; rules: RuleParams; setup: string | null; charms: PowerId[] | null; level: string | null; part: [number, number] | null; pairs: string | null; have: string | null }
function parseArgs(argv: string[]): Args {
  const a: Args = { games: 400, only: null, depth: null, nodes: null, out: null, rules: { ...RULE_PARAMS, uses: { ...RULE_PARAMS.uses } }, setup: null, charms: null, level: null, part: null, pairs: null, have: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--games') a.games = Number(argv[++i]);
    else if (argv[i] === '--only') a.only = argv[++i].split(',');
    else if (argv[i] === '--depth') a.depth = Number(argv[++i]);
    else if (argv[i] === '--nodes') a.nodes = Number(argv[++i]);
    else if (argv[i] === '--out') a.out = argv[++i];
    else if (argv[i] === '--part') a.part = argv[++i].split('/').map(Number) as [number, number];
    else if (argv[i] === '--pairs') a.pairs = argv[++i];
    else if (argv[i] === '--have') a.have = argv[++i];
    else if (argv[i] === '--level') a.level = argv[++i];
    else if (argv[i] === '--setup') a.setup = argv[++i];
    else if (argv[i] === '--charms') a.charms = argv[++i].split(',') as PowerId[];
    else if (argv[i] === '--set') for (const kv of argv[++i].split(',')) {
      const [k, v] = kv.split('=');
      if (k in a.rules.uses) { a.rules.uses = { ...a.rules.uses, [k]: Number(v) }; continue; }
      (a.rules as unknown as Record<string, unknown>)[k] = v === 'true' ? true : v === 'false' ? false : Number.isNaN(Number(v)) ? v : Number(v);
    }
  }
  return a;
}
const args = parseArgs(process.argv.slice(2));
if (args.setup) (RULES as { setupOrder: readonly number[] }).setupOrder = args.setup.split('').map(Number);

interface Side { level: BotLevel; power: PowerId | null; params?: Partial<SearchParams> }
interface Game { winner: Seat; first: Seat; turns: number; reason: EndReason; built: [number, number, number, number]; ms: number; maxMs: number }

/** One game: side[0] sits on seat 0. `first` moves first. Setup is played by the bots too. */
function playGame(sides: [Side, Side], first: Seat, seed: number): Game {
  let s: GameState = newGame(seed, { first, now: 0 });
  s.powers = [sides[0].power, sides[1].power];
  s.charges = [sides[0].power ? args.rules.uses[sides[0].power] : 0, sides[1].power ? args.rules.uses[sides[1].power] : 0];
  const rnd = mulberry32(seed ^ 0x5bd1e995);
  const built: [number, number, number, number] = [0, 0, 0, 0];
  let ms = 0, maxMs = 0, moves = 0;
  while (s.phase !== 'done') {
    const seat = s.turn;
    const t0 = performance.now();
    const intent = chooseIntent(s, seat, sides[seat].level, { rnd, params: sides[seat].params, rules: args.rules });
    const dt = performance.now() - t0;
    if (s.phase === 'play') { ms += dt; moves++; if (dt > maxMs) maxMs = dt; }
    const r = applyIntent(s, seat, intent, 0, args.rules);
    if (!r.ok) throw new Error(`bot made an illegal intent: ${r.error} ${JSON.stringify(intent)}`);
    s = r.state;
    if (s.turnNo > 400) throw new Error('game does not end');
  }
  for (const rec of s.log) for (const st of rec.steps) if (st.k === 'build') built[st.level - 1]++;
  return { winner: s.winner as Seat, first, turns: s.turnNo, reason: s.endReason as EndReason, built, ms: moves ? ms / moves : 0, maxMs };
}

interface Agg { n: number; aWins: number; aFirstGames: number; aFirstWins: number; firstWins: number; turns: number[]; reasons: Record<string, number>; ms: number; maxMs: number; built: number[][] }
/** `n` games of A against B: seats and the first move alternate so that each of the four combinations gets a quarter. */
function match(a: Side, b: Side, n: number, seed0: number): Agg {
  const g: Agg = { n: 0, aWins: 0, aFirstGames: 0, aFirstWins: 0, firstWins: 0, turns: [], reasons: {}, ms: 0, maxMs: 0, built: [] };
  for (let i = 0; i < n; i++) {
    const aSeat = (i & 1) as Seat;
    const first = ((i >> 1) & 1) as Seat;
    const sides: [Side, Side] = aSeat === 0 ? [a, b] : [b, a];
    const r = playGame(sides, first, (seed0 + i * 7919) >>> 0);
    g.n++;
    if (aSeat === first) g.aFirstGames++;
    if (r.winner === aSeat) { g.aWins++; if (aSeat === first) g.aFirstWins++; }
    if (r.winner === r.first) g.firstWins++;
    g.turns.push(r.turns);
    g.reasons[r.reason] = (g.reasons[r.reason] ?? 0) + 1;
    g.ms += r.ms; if (r.maxMs > g.maxMs) g.maxMs = r.maxMs;
    g.built.push(r.built);
  }
  return g;
}

const pct = (x: number, n: number): string => `${((100 * x) / n).toFixed(1)}%`;
const ci = (x: number, n: number): string => { const p = x / n; return `±${(196 * Math.sqrt((p * (1 - p)) / n)).toFixed(1)}`; };
const sorted = (xs: number[]): number[] => [...xs].sort((a, b) => a - b);
const q = (xs: number[], f: number): number => sorted(xs)[Math.min(xs.length - 1, Math.floor(f * xs.length))];
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
const reasons = (g: Agg): string => Object.entries(g.reasons).map(([k, v]) => `${k} ${pct(v, g.n)}`).join(', ');

const lines: string[] = [];
const say = (s = ''): void => { lines.push(s); process.stdout.write(s + '\n'); };
const want = (k: string): boolean => !args.only || args.only.includes(k);
// the sim searches a fixed depth to the end, so that a charm with many options is not cut short by the node budget
const strong: Partial<SearchParams> = { depth: args.depth ?? 3, nodes: args.nodes ?? 20_000_000 };
const S = (power: PowerId | null = null): Side => ({ level: 'strong', power, params: strong });
const G = (power: PowerId | null = null): Side => ({ level: 'greedy', power });
const N = args.games;

say(`games per pairing: ${N}; strong bot: depth ${strong.depth ?? BOT.strong.depth}, nodes ${strong.nodes ?? BOT.strong.nodes}; rules: ${JSON.stringify(args.rules)}`);

if (want('base')) {
  say('\n## Base game');
  say('| pairing | A wins | first player wins | turns mean | p10 | median | p90 | max | ends |');
  say('|---|---|---|---|---|---|---|---|---|');
  const row = (name: string, g: Agg): void => say(`| ${name} | ${pct(g.aWins, g.n)} ${ci(g.aWins, g.n)} | ${pct(g.firstWins, g.n)} ${ci(g.firstWins, g.n)} | ${mean(g.turns).toFixed(1)} | ${q(g.turns, 0.1)} | ${q(g.turns, 0.5)} | ${q(g.turns, 0.9)} | ${q(g.turns, 1)} | ${reasons(g)} |`);
  row('strong vs strong', match(S(), S(), N, 1000));
  row('greedy vs greedy', match(G(), G(), N, 2000));
  row('strong (A) vs greedy', match(S(), G(), N, 3000));
}

if (want('powers')) {
  for (const [name, mk] of [['strong', S], ['greedy', G]] as const) {
    if (args.level && args.level !== name) continue;
    say(`\n## Each charm against no charm (${name} vs ${name})`);
    say('| charm | wins | as first | as second | turns mean | ends |');
    say('|---|---|---|---|---|---|');
    for (const id of args.charms ?? POWER_IDS) {
      const g = match(mk(id), mk(), N, 5000);
      const f = g.aFirstGames, fw = g.aFirstWins, sw = g.aWins - g.aFirstWins;
      say(`| ${id} | ${pct(g.aWins, g.n)} ${ci(g.aWins, g.n)} | ${pct(fw, f)} | ${pct(sw, N - f)} | ${mean(g.turns).toFixed(1)} | ${reasons(g)} |`);
    }
  }
}

if (want('matrix')) {
  // --part k/n plays only every n-th pair (to spread the matrix over several processes) and prints raw `pair` lines;
  // --pairs <file> skips the games and builds the table from such lines.
  const ids = POWER_IDS;
  const m: number[][] = ids.map(() => ids.map(() => 0.5));
  const n = Math.max(40, Math.floor(N / 2));
  const raw: string[] = [];
  if (args.pairs) raw.push(...readFileSync(args.pairs, 'utf8').split('\n').filter((l) => l.startsWith('pair ')));
  else {
    // --have <file>: pairs already played (raw `pair` lines) are skipped
    const have = new Set(args.have ? readFileSync(args.have, 'utf8').split('\n').filter((l) => l.startsWith('pair ')).map((l) => l.split(' ').slice(1, 3).join(' ')) : []);
    let k = 0;
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      if (args.charms && !args.charms.includes(ids[i]) && !args.charms.includes(ids[j])) continue;
      if (have.has(`${ids[i]} ${ids[j]}`)) continue;
      if (args.part && k++ % args.part[1] !== args.part[0]) continue;
      const g = match(S(ids[i]), S(ids[j]), n, 9000 + i * 100 + j);
      raw.push(`pair ${ids[i]} ${ids[j]} ${g.aWins} ${g.n}`);
      if (args.part || args.charms) process.stdout.write(raw[raw.length - 1] + '\n');
    }
  }
  if (!args.part && !args.charms) {
    let per = 0;
    for (const l of raw) {
      const [, a, b, w, g] = l.split(' ');
      const i = ids.indexOf(a as PowerId), j = ids.indexOf(b as PowerId);
      m[i][j] = Number(w) / Number(g); m[j][i] = 1 - m[i][j]; per = Number(g);
    }
    say('\n## Charm against charm (strong vs strong): how often the row beats the column, %');
    say(`${per} games per pair, so each number is ±${(196 * Math.sqrt(0.25 / per)).toFixed(0)}; the mean is over ${per * 9} games, ±${(196 * Math.sqrt(0.25 / (per * 9))).toFixed(1)}.`);
    say('');
    say(`| | ${ids.join(' | ')} | mean |`);
    say(`|---|${ids.map(() => '---').join('|')}|---|`);
    ids.forEach((id, i) => {
      const avg = m[i].reduce((a, b, j) => (j === i ? a : a + b), 0) / (ids.length - 1);
      say(`| ${id} | ${m[i].map((v, j) => (j === i ? '-' : (100 * v).toFixed(0))).join(' | ')} | ${(100 * avg).toFixed(1)} |`);
    });
  }
}

if (want('pieces')) {
  say('\n## How much gets built (strong vs strong, base)');
  const g = match(S(), S(), N, 1000);
  const col = (k: number): number[] => g.built.map((b) => b[k]);
  say('| piece | mean | p90 | max | classic limit | games over the limit |');
  say('|---|---|---|---|---|---|');
  const limits = [22, 18, 14, 18];
  ['floor 1', 'floor 2', 'floor 3', 'pumpkin'].forEach((name, k) => {
    const xs = col(k);
    say(`| ${name} | ${mean(xs).toFixed(1)} | ${q(xs, 0.9)} | ${q(xs, 1)} | ${limits[k]} | ${xs.filter((x) => x > limits[k]).length} |`);
  });
}

if (want('timing')) {
  say('\n## Thinking time of the strong bot (this machine, per turn)');
  say('| pairing | mean ms | worst ms |');
  say('|---|---|---|');
  const base = match(S(), S(), 40, 77);
  say(`| no charms | ${(base.ms / base.n).toFixed(1)} | ${base.maxMs.toFixed(0)} |`);
  for (const id of ['chort', 'kit', 'voron'] as PowerId[]) {
    const g = match(S(id), S(id), 40, 78);
    say(`| ${id} vs ${id} | ${(g.ms / g.n).toFixed(1)} | ${g.maxMs.toFixed(0)} |`);
  }
}

if (args.out) writeFileSync(args.out, lines.join('\n') + '\n');
