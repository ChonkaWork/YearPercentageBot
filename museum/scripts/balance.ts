// Sim for «Руками не чіпати»: two partner bots play whole nights with the real engine and the real views; the cards are checked
// after every intent, and the numbers of docs/BALANCE.md are printed.
//   npm run sim                                      the whole table: six nights on «Чергування», 600 games each
//   npm run sim -- --nights 1,6 --levels easy,normal,hard --games 2000
//   npm run sim -- --jobs 2                          split over so many processes (default 2)
//   npm run sim -- --pairs stefa+hnat,maryana+tymko  only these caretakers (default: all six pairs in turn)
//   npm run sim -- --set exhibit.boar.need=6,card.cat.cost=7,level.normal.need=1,night.6.need=2,rules.tidyBack=2,event.rain.copies=2
//   npm run sim -- --bot fear=2,focus=1.2            other weights for both bots
//   npm run sim -- --cards                           for every storeroom card: never bought, and always bought, against the bot's choice
//   npm run sim -- --campaign 40                     whole campaigns, night by night, until night 6 is won
//   npm run sim -- --policy random|greedy|thumb|guide|sharp|noToss|noBuy    how the two play (default bot; sharp = the strongest weights; guide follows the hints of night 1 to the letter;
//     thumb plays by rules of thumb and never tosses; noBuy never opens the storeroom)
//   npm run sim -- --base 100000                     other deals
//   npm run sim -- --md                              print the tables as markdown only
import { spawn } from 'node:child_process';
import { chooseIntent, chooseToss, SHARP, type BotParams } from '../src/ai/bot.ts';
import { CARDS, cardOf, RULES } from '../src/content/cards.ts';
import { EVENTS } from '../src/content/events.ts';
import { EXHIBITS } from '../src/content/exhibits.ts';
import { ALL_OPEN, LEVEL_DEFS, NIGHT_DEFS, STARS } from '../src/content/nights.ts';
import { applyIntent, newGame } from '../src/engine/engine.ts';
import { allCards, plausibleGame } from '../src/engine/plausible.ts';
import { followGuide } from '../src/ai/guide.ts';
import { forecast } from '../src/engine/preview.ts';
import { costNow, exhibitAt, movesOf } from '../src/engine/rules.ts';
import { viewFor } from '../src/engine/view.ts';
import { rng } from '../src/shared/rng.ts';
import { HALLS, KEEPERS, other, type Campaign, type GameState, type Hall, type Intent, type Keeper, type Level, type NightNo, type Seat, type Spot } from '../src/shared/types.ts';

// ---------- options ----------

type Policy = 'bot' | 'random' | 'greedy' | 'noToss' | 'noBuy' | 'guide' | 'thumb' | 'sharp';
interface Args { games: number; nights: NightNo[]; levels: Level[]; jobs: number; pairs: string[]; set: string[]; bot: Partial<BotParams>; cards: boolean; only: string[] | null; campaign: number; policy: Policy; base: number; md: boolean; part: string | null; ban: string | null; love: string | null }
function parse(argv: string[]): Args {
  const a: Args = { games: 600, nights: [1, 2, 3, 4, 5, 6], levels: ['normal'], jobs: 2, pairs: [], set: [], bot: {}, cards: false, only: null, campaign: 0, policy: 'bot', base: 0, md: false, part: null, ban: null, love: null };
  for (let i = 0; i < argv.length; i++) {
    const v = (): string => argv[++i];
    switch (argv[i]) {
      case '--games': a.games = Number(v()); break;
      case '--nights': a.nights = v().split(',').map(Number) as NightNo[]; break;
      case '--levels': a.levels = v().split(',') as Level[]; break;
      case '--jobs': a.jobs = Number(v()); break;
      case '--pairs': a.pairs = v().split(','); break;
      case '--set': a.set = [...a.set, ...v().split(',')]; break;
      case '--bot': for (const p of v().split(',')) { const [k, x] = p.split('='); (a.bot as Record<string, number>)[k] = Number(x); } break;
      case '--cards': a.cards = true; break;
      case '--only': a.only = v().split(','); break;
      case '--campaign': a.campaign = Number(v()); break;
      case '--policy': a.policy = v() as Policy; break;
      case '--base': a.base = Number(v()); break;
      case '--md': a.md = true; break;
      case '--part': a.part = v(); break;
      case '--ban': a.ban = v(); break;
      case '--love': a.love = v(); break;
      default: throw new Error(`unknown option ${argv[i]}`);
    }
  }
  return a;
}
const args = parse(process.argv.slice(2));
if (args.policy === 'sharp') args.bot = { ...SHARP, ...args.bot };

/** Changes the content for this run only. */
for (const s of args.set) {
  const [path, x] = s.split('='); const [what, id, key, sub] = path.split('.'); const n = Number(x);
  type Any = Record<string, unknown>;
  const row = what === 'exhibit' ? EXHIBITS.find((e) => e.id === id) : what === 'card' ? CARDS.find((c) => c.id === id) : what === 'event' ? EVENTS.find((e) => e.id === id)
    : what === 'level' ? LEVEL_DEFS[id as Level] : what === 'night' ? NIGHT_DEFS[Number(id) - 1] : what === 'rules' ? RULES : what === 'stars' ? STARS : null;
  if (!row) throw new Error(`--set ${s}`);
  if (what === 'rules' || what === 'stars') (row as unknown as Any)[id] = n;
  else if (key === 'n') ((row as unknown as { effects?: { n: number }[]; acts?: { n: number }[] }).effects ?? (row as unknown as { acts: { n: number }[] }).acts)[Number(sub ?? 0)].n = n;
  else if (key === 'exhibits') { const all = (row as unknown as { exhibits: Record<Hall, number> }).exhibits; if (sub) all[sub as Hall] = n; else for (const h of HALLS) all[h] = n; }
  else (row as unknown as Any)[key] = n;
}

// ---------- time: every number here is a guess, nobody has played yet ----------
/** Seconds: to look at the table; to play all plain cards; per card with a choice, per exhibit, per purchase, per toss; to end the turn; and the museum's steps. */
const SECS = { look: 10, plain: 3, choice: 5, calm: 3, buy: 9, toss: 7, end: 3, event: 3, act: 2, start: 60 } as const;
/** Seconds a turn for reading what is still new: everything on night 1, a few cards later. */
const READ = [10, 4, 4, 4, 4, 4] as const;

// ---------- one night ----------

export interface CardStat { seen: number; could: number; bought: number }
interface Row {
  games: number; won: number; stars: number[]; turns: number[]; mins: number[]; winMins: number[];
  pair: Record<string, { n: number; won: number }>;
  lossTurn: number[]; before1: number[]; before2: number[]; warned: number; inDanger: number; warnTurns: number[]; full: number; jump: number[];
  cards: Record<string, CardStat>; tosses: number; dozes: number; buys: number; backs: number; mess: number[]; late: number;
  blow: Record<string, number>; waste: number; made: number; out: Record<string, { n: number; turns: number }>;
  ms: number; decisions: number; slow: number;
}
const newRow = (): Row => ({ games: 0, won: 0, stars: [0, 0, 0, 0], turns: [], mins: [], winMins: [], pair: {}, lossTurn: [], before1: [], before2: [], warned: 0, inDanger: 0, warnTurns: [], full: 0, jump: [],
  cards: {}, tosses: 0, dozes: 0, buys: 0, backs: 0, mess: [], late: 0, blow: {}, waste: 0, made: 0, out: {}, ms: 0, decisions: 0, slow: 0 });

const PAIRS: [Keeper, Keeper][] = KEEPERS.flatMap((a, i) => KEEPERS.slice(i + 1).map((b): [Keeper, Keeper] => [a, b]));
const pairsOf = (): [Keeper, Keeper][] => (args.pairs.length ? args.pairs.map((p) => p.split('+') as [Keeper, Keeper]) : PAIRS);

function must(s: GameState, seat: Seat, i: Intent, now = 0): GameState {
  const r = applyIntent(s, seat, i, now);
  if (!r.ok) throw new Error(`illegal: ${r.error} ${JSON.stringify(i)} night ${s.setup.night} turn ${s.turnNo}`);
  return r.state;
}

interface Mods { ban: string | null; love: string | null }
function decide(s: GameState, seat: Seat, rnd: () => number, mods: Mods, row: Row): Intent {
  let view = viewFor(s, seat);
  if (args.policy === 'random') { const m = movesOf(view, seat); return m[Math.floor(rnd() * m.length)]; }
  if (args.policy === 'greedy') return greedy(s, seat);
  if (args.policy === 'guide') return followGuide(view);
  if (args.policy === 'thumb') return thumb(s, seat);
  if (mods.ban) view = { ...view, store: { ...view.store, open: view.store.open.map((c) => (c?.c === mods.ban ? null : c)) } };
  if (args.policy === 'noBuy') view = { ...view, store: { ...view.store, open: view.store.open.map(() => null) } };
  const t0 = performance.now();
  const i = chooseIntent(view, args.bot);
  const dt = performance.now() - t0; row.ms += dt; row.decisions += 1; if (dt > row.slow) row.slow = dt;
  if (mods.love && (i.t === 'buy' || i.t === 'end' || i.t === 'calm')) {
    const slot = s.store.open.findIndex((c) => c?.c === mods.love && costNow(s, c.c) <= s.pool.coins);
    if (slot >= 0) return { t: 'buy', slot };
  }
  return i;
}
/** Somebody who looks at nothing: plays everything, hits the exhibit that needs least, buys the dearest card. */
function greedy(s: GameState, seat: Seat): Intent {
  const m = movesOf(s, seat); const by = (t: Intent['t']): Intent[] => m.filter((x) => x.t === t);
  if (by('playAll').length) return by('playAll')[0];
  const plays = by('play') as Extract<Intent, { t: 'play' }>[];
  if (plays.length) return plays.reduce((a, b) => (b.hall && a.hall && s.halls[b.hall].mess > s.halls[a.hall].mess ? b : a));
  const calms = by('calm') as Extract<Intent, { t: 'calm' }>[];
  const need = (x: { at: string }): number => { const e = x.at === 'roam' ? s.roam! : s.halls[x.at as Hall].awake!; return e.need - e.put; };
  if (calms.length) return calms.reduce((a, b) => (need(b) < need(a) ? b : a));
  const buys = by('buy') as Extract<Intent, { t: 'buy' }>[];
  if (buys.length) return buys.reduce((a, b) => (cardOf(s.store.open[b.slot]!.c).cost > cardOf(s.store.open[a.slot]!.c).cost ? b : a));
  return { t: 'end' };
}

/** Somebody who plays by simple rules: finish what can be finished, else help the messiest hall; the dearest card there is. */
function thumb(s: GameState, seat: Seat): Intent {
  const m = movesOf(s, seat); const calms = m.filter((x): x is Extract<Intent, { t: 'calm' }> => x.t === 'calm');
  if (calms.length === 0 || m.some((x) => x.t === 'play' || x.t === 'playAll')) return greedy(s, seat);
  const e = (x: { at: Spot }): { miss: number; mess: number } => { const a = exhibitAt(s, x.at)!; return { miss: a.need - a.put, mess: s.halls[x.at === 'roam' ? s.roam!.hall : x.at].mess }; };
  const now = calms.filter((x) => e(x).miss <= s.pool.str);
  return (now.length ? now : calms).reduce((a, b) => (e(b).mess > e(a).mess || (e(b).mess === e(a).mess && e(b).miss < e(a).miss) ? b : a));
}

function night(row: Row, seed: number, n: NightNo, level: Level, who: [Keeper, Keeper], mods: Mods, campaign: Campaign = ALL_OPEN): GameState {
  let s = newGame(seed, { campaign, night: n, level, who });
  const rnd = rng(seed ^ 0x5bd1e995);
  if (seed % 2) s = { ...s, game: 1 };                                 // the other seat has the first turn
  s = must(s, 0, { t: 'ready', on: true }); s = must(s, 1, { t: 'ready', on: true });
  s = must(s, 0, { t: 'start' });
  const size = allCards(s).length;
  let secs = SECS.start; const trail: Record<Hall, number>[] = []; let warn = 0; let risky = false; const since: Record<string, number> = {};
  const count = (from: GameState, to: GameState): void => {
    for (const e of to.log) {
      if (e.seq <= from.seq) continue;
      if (e.k === 'event') secs += SECS.event; else if (e.k === 'act' || e.k === 'walk' || e.k === 'wake') secs += SECS.act;
      if (e.k === 'wake') since[e.id] = e.turn;
      if (e.k === 'late') row.late += 1;
      if (e.k === 'back') { const o = (row.out[e.id] ??= { n: 0, turns: 0 }); o.n += 1; o.turns += e.turn - (since[e.id] ?? 0); }
    }
  };
  const start = must(s, 1, { t: 'start' }); count(s, start); s = start; secs += SECS.look;
  let guard = 0; const offered = new Set<number>(); let ask = true;                   // the partner thinks about a toss when the turn begins and when cards were drawn
  while (s.phase === 'play') {
    if (++guard > 6000) throw new Error(`endless: night ${n} seed ${seed} turn ${s.turnNo}`);
    const seat = s.turn; const mate = other(seat);
    if (['bot', 'sharp', 'noBuy'].includes(args.policy) && ask && !s.tossed) {
      ask = false;
      const t0 = performance.now(); const t = chooseToss(viewFor(s, mate), args.bot); const dt = performance.now() - t0; row.ms += dt; row.decisions += 1; row.slow = Math.max(row.slow, dt);
      if (t) { s = must(s, mate, t); row.tosses += 1; secs += SECS.toss; if (s.phase !== 'play') break; }
    }
    const i = decide(s, seat, rnd, mods, row);
    for (const c of s.store.open) if (c && !offered.has(c.u)) { offered.add(c.u); (row.cards[c.c] ??= { seen: 0, could: 0, bought: 0 }).seen += 1; }
    if (i.t === 'end') {
      for (const c of s.store.open) if (c && costNow(s, c.c) <= s.pool.coins) row.cards[c.c].could += 1;
      row.waste += Math.max(0, s.pool.str); secs += SECS.end + SECS.plain + SECS.look + READ[n - 1];
      const f = forecast(viewFor(s, seat)); risky = f.risk > 0; if (risky) warn += 1;
      trail.push({ nature: s.halls.nature.mess, antiq: s.halls.antiq.mess, home: s.halls.home.mess });
    } else if (i.t === 'buy') { const c = s.store.open[i.slot]!; row.cards[c.c].could += 1; row.cards[c.c].bought += 1; row.buys += 1; secs += SECS.buy; }
    else if (i.t === 'calm') secs += SECS.calm;
    else if (i.t === 'play' && i.hall) secs += SECS.choice;
    const next = must(s, seat, i); count(s, next); ask = i.t === 'end' || next.log[next.log.length - 1].k === 'draw'; s = next;
    if (allCards(s).length !== size) throw new Error('a card was lost');
    if (guard % 40 === 0 && !plausibleGame(s)) throw new Error(`not plausible: night ${n} seed ${seed}`);
  }
  if (!plausibleGame(s)) throw new Error(`the end is not plausible: night ${n} seed ${seed}`);
  const r = s.last!; row.games += 1; row.turns.push(r.turns); row.mins.push(secs / 60); row.stars[r.stars] += 1;
  const key = who.slice().sort().join('+'); const p = (row.pair[key] ??= { n: 0, won: 0 }); p.n += 1;
  row.dozes += r.stats[0].dozed + r.stats[1].dozed; row.backs += r.back.length;
  if (r.won) { row.won += 1; row.winMins.push(secs / 60); p.won += 1; row.mess.push(r.mess.nature + r.mess.antiq + r.mess.home); return s; }
  const h = r.lostHall as Hall; row.lossTurn.push(r.turns);
  const one = trail[trail.length - 1]?.[h] ?? 0; const two = trail[trail.length - 2]?.[h] ?? 0;
  row.before1.push(one); row.before2.push(two); row.warnTurns.push(warn); row.jump.push(r.limit - one);
  if (risky) row.warned += 1;
  if (one <= r.limit / 2) row.full += 1;
  const last = r.tail.filter((e) => e.k === 'mess').pop();
  if (last && last.k === 'mess') { const b = last.by; const w = b.k === 'event' || b.k === 'exhibit' ? `${b.k}:${b.id}` : b.k; row.blow[w] = (row.blow[w] ?? 0) + 1; }
  return s;
}

function run(games: number, part: number, parts: number, n: NightNo, level: Level, mods: Mods): Row {
  const row = newRow(); const pairs = pairsOf();
  for (let i = part; i < games; i += parts) night(row, (args.base + i * 7919 + n * 1000003) >>> 0, n, level, pairs[i % pairs.length], mods);
  return row;
}

// ---------- several processes ----------

function merge(a: unknown, b: unknown, key = ''): unknown {
  if (a === undefined) return b; if (b === undefined) return a;
  if (typeof a === 'number') return key === 'slow' ? Math.max(a, b as number) : a + (b as number);
  if (Array.isArray(a)) return key === 'stars' ? a.map((x, i) => (x as number) + (b as number[])[i]) : [...a, ...(b as unknown[])];
  const out: Record<string, unknown> = {}; const x = a as Record<string, unknown>; const y = b as Record<string, unknown>;
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) out[k] = merge(x[k], y[k], k);
  return out;
}
interface Job { n: NightNo; level: Level; mods: Mods; games: number }
async function spread(jobs: Job[]): Promise<Row[]> {
  if (args.jobs <= 1) return jobs.map((j) => run(j.games, 0, 1, j.n, j.level, j.mods));
  const parts = await Promise.all(Array.from({ length: args.jobs }, (_, part) => new Promise<Row[]>((done, fail) => {
    const child = spawn(process.execPath, ['--import', 'tsx', process.argv[1], ...process.argv.slice(2), '--part', `${part}/${args.jobs}`], { stdio: ['pipe', 'pipe', 'inherit'] });
    let out = ''; child.stdout.on('data', (d: Buffer) => { out += d.toString(); });
    child.on('close', (code) => (code === 0 ? done(JSON.parse(out) as Row[]) : fail(new Error(`part ${part} failed`))));
    child.stdin.end(JSON.stringify(jobs));
  })));
  return jobs.map((_, i) => parts.map((p) => p[i]).reduce((a, b) => merge(a, b) as Row));
}

// ---------- report ----------

const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const q = (a: number[], p: number): number => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(p * b.length))] : 0; };
const pct = (n: number, of: number): string => `${(100 * n / Math.max(1, of)).toFixed(0)}%`;
const pm = (n: number, of: number): string => { const p = n / Math.max(1, of); return `${(100 * p).toFixed(1)}% ±${(196 * Math.sqrt(p * (1 - p) / Math.max(1, of))).toFixed(1)}`; };
const say = (s = ''): void => { console.log(s); };

function report(jobs: Job[], rows: Row[]): void {
  say('| Night | Level | Games | Won | Turns (10-90%) | Minutes (10-90%) | Minutes of the won ones | Stars 3 / 2 / 1 of wins | Tosses | Buys | Dozes |');
  say('|---|---|---|---|---|---|---|---|---|---|---|');
  jobs.forEach((j, i) => { const r = rows[i]; const g = r.games;
    say(`| ${j.n} | ${j.level} | ${g} | **${pm(r.won, g)}** | ${mean(r.turns).toFixed(1)} (${q(r.turns, 0.1)}-${q(r.turns, 0.9)}) | ${mean(r.mins).toFixed(0)} (${q(r.mins, 0.1).toFixed(0)}-${q(r.mins, 0.9).toFixed(0)}) | ${mean(r.winMins).toFixed(0)} | ${pct(r.stars[3], r.won)} / ${pct(r.stars[2], r.won)} / ${pct(r.stars[1], r.won)} | ${(r.tosses / g).toFixed(1)} | ${(r.buys / g).toFixed(1)} | ${(r.dozes / g).toFixed(2)} |`); });
  say(); say('How a night is lost (disorder of the hall that fell):'); say();
  say('| Night | Level | Losses | One turn before (10 / 50%) | Two turns before (10 / 50%) | Shown as «at risk» before | From half or less in one phase | Turns with a warning (median) | Turn of the loss (10-90%) |'); say('|---|---|---|---|---|---|---|---|---|');
  jobs.forEach((j, i) => { const r = rows[i]; const l = r.games - r.won;
    say(`| ${j.n} | ${j.level} | ${l} | ${q(r.before1, 0.1)} / ${q(r.before1, 0.5)} | ${q(r.before2, 0.1)} / ${q(r.before2, 0.5)} | ${pct(r.warned, l)} | ${pct(r.full, l)} | ${q(r.warnTurns, 0.5)} | ${q(r.lossTurn, 0.1)}-${q(r.lossTurn, 0.9)} |`); });
  say(); say('Caretakers (won):'); say();
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r.pair)))].sort();
  say(`| Night | Level | ${keys.join(' | ')} |`); say(`|---|---|${keys.map(() => '---').join('|')}|`);
  jobs.forEach((j, i) => { const r = rows[i]; say(`| ${j.n} | ${j.level} | ${keys.map((k) => (r.pair[k] ? pm(r.pair[k].won, r.pair[k].n) : '')).join(' | ')} |`); });
  if (args.md) return;
  say(); say('Storeroom, bought when it could be paid (a card that stays open counts every turn):');
  const ids = CARDS.filter((c) => c.cost > 0).map((c) => c.id);
  for (const id of ids) say(`  ${id.padEnd(10)} ${rows.map((r) => (r.cards[id] ? pct(r.cards[id].bought, r.cards[id].could).padStart(5) : '    -')).join('')}   taken of those that lay open: ${rows.map((r) => (r.cards[id] ? pct(r.cards[id].bought, r.cards[id].seen).padStart(5) : '    -')).join('')}`);
  jobs.forEach((j, i) => { const r = rows[i];
    say(`night ${j.n} ${j.level}: last blow ${Object.entries(r.blow).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, x]) => `${k} ${pct(x, r.games - r.won)}`).join(', ')}`);
    say(`   turns awake: ${Object.entries(r.out).map(([k, x]) => `${k} ${(x.turns / x.n).toFixed(1)}`).join(', ')}; unspent strength ${(r.waste / r.turns.reduce((a, b) => a + b, 0)).toFixed(2)} a turn; disorder at the end of a win: ${[0.1, 0.25, 0.5, 0.75, 0.9].map((x) => q(r.mess, x)).join('/')}; reshuffled events ${pct(r.late, r.games)}`);
    if (r.decisions) say(`   bot: ${(r.ms / r.decisions).toFixed(3)} ms a decision, slowest ${r.slow.toFixed(1)} ms`); });
}

async function main(): Promise<void> {
  if (args.part) {
    const [part, parts] = args.part.split('/').map(Number);
    let input = ''; for await (const d of process.stdin) input += String(d);
    const jobs = JSON.parse(input) as Job[];
    process.stdout.write(JSON.stringify(jobs.map((j) => run(j.games, part, parts, j.n, j.level, j.mods))));
    return;
  }
  const none: Mods = { ban: args.ban, love: args.love };
  if (args.campaign > 0) { campaigns(args.campaign); return; }
  if (args.cards) {
    const jobs: Job[] = args.nights.flatMap((n) => args.levels.flatMap((level) => [{ n, level, mods: none, games: args.games },
      ...CARDS.filter((c) => c.cost > 0 && c.from <= n && (!args.only || args.only.includes(c.id))).flatMap((c): Job[] => [{ n, level, mods: { ban: c.id, love: null }, games: args.games }, { n, level, mods: { ban: null, love: c.id }, games: args.games }])]));
    const rows = await spread(jobs);
    say('| Night | Card | Cost | Bot\'s choice | Never | Always | Bought when it could be paid |'); say('|---|---|---|---|---|---|---|');
    let base = rows[0];
    jobs.forEach((j, i) => {
      if (!j.mods.ban && !j.mods.love) { base = rows[i]; return; }
      if (!j.mods.ban) return;
      const id = j.mods.ban; const c = base.cards[id];
      say(`| ${j.n} | ${id} | ${cardOf(id).cost} | ${pm(base.won, base.games)} | ${pm(rows[i].won, rows[i].games)} | ${pm(rows[i + 1].won, rows[i + 1].games)} | ${c ? pct(c.bought, c.could) : '-'} |`);
    });
    return;
  }
  const jobs: Job[] = args.levels.flatMap((level) => args.nights.map((n): Job => ({ n, level, mods: none, games: args.games })));
  report(jobs, await spread(jobs));
}

/** Whole campaigns in one room each: the setup, the unlocks and the stars go through the engine too. */
function campaigns(count: number): void {
  const tries: number[][] = [[], [], [], [], [], []]; const total: number[] = [];
  for (let k = 0; k < count; k++) {
    const row = newRow(); const who = PAIRS[k % PAIRS.length];
    let campaign: Campaign | undefined; let n: NightNo = 1; let tried = 0; let sum = 0;
    for (;;) {
      const s: GameState = night(row, (args.base + k * 104729 + sum * 31) >>> 0, n, args.levels[0], who, { ban: null, love: null }, campaign ?? { v: 1, stars: ALL_OPEN.stars.map(() => ({ easy: 0, normal: 0, hard: 0 })) });
      tried += 1; sum += 1; campaign = s.campaign;
      const back = must(s, 0, { t: 'again' });
      if (!plausibleGame(back)) throw new Error('setup is not plausible');
      if (s.phase === 'won') { tries[n - 1].push(tried); tried = 0; if (n === 6) break; if (back.setup.night !== n + 1) throw new Error('the next night was not proposed'); n = back.setup.night; }
      if (sum > 200) throw new Error('a campaign without end');
    }
    total.push(sum);
  }
  say(`${count} campaigns won, on average ${mean(total).toFixed(1)} nights played (10-90%: ${q(total, 0.1)}-${q(total, 0.9)}); tries per night: ${tries.map((t) => mean(t).toFixed(2)).join(', ')}`);
}

void main();
