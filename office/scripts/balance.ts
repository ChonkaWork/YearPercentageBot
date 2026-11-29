// Balance sim (docs/BALANCE.md). Run: npm run sim   (or: npx tsx scripts/balance.ts [games] [--json])
// Plays full games bot against bot through the real engine and the real views, and prints the numbers.
import { botStep, DEFAULT_TUNING, type BotLevel, type Tuning } from '../src/ai/bots';
import { CARDS, DEPTS, emp, HIREABLE } from '../src/content/cards';
import { applyIntentMut, newGame } from '../src/engine/engine';
import { viewFor } from '../src/engine/view';
import type { GameState, Seat } from '../src/shared/types';

interface GameStats {
  winner: Seat | 'draw'; rounds: number; steps: number; stuck: boolean;
  final: [string[], string[]]; golds: [number, number]; floors: [number, number];
  bought: [Set<string>, Set<string>]; coins: number[][]; boardSize: number[][]; firstWins: number; firsts: number; draws: number;
  floorAt: number[][]; dmg: number[]; drawAt: number[];
}

export function playGame(seed: number, levels: [BotLevel, BotLevel], tunings: [Tuning, Tuning] = [DEFAULT_TUNING, DEFAULT_TUNING]): GameStats {
  const s: GameState = newGame(seed);
  const st: GameStats = { winner: 'draw', rounds: 0, steps: 0, stuck: false, final: [[], []], golds: [0, 0], floors: [1, 1],
    bought: [new Set(), new Set()], coins: [[], []], boardSize: [[], []], firstWins: 0, firsts: 0, draws: 0, floorAt: [[], []], dmg: [], drawAt: [] };
  applyIntentMut(s, 0, { t: 'start', on: true });
  applyIntentMut(s, 1, { t: 'start', on: true });
  while (s.phase === 'recruit') {
    const round = s.round;
    for (const seat of [0, 1] as Seat[]) {
      st.coins[seat].push(s.players[seat].coins);
      for (let guard = 0; ; guard++) {
        if (s.round !== round || s.phase !== 'recruit') break;
        const v = viewFor(s, seat);
        if (v.battle) { applyIntentMut(s, seat, { t: 'seen' }); continue; }
        const it = guard > 150 ? ({ t: 'ready', on: true } as const) : botStep(v, levels[seat], tunings[seat]);
        if (guard > 150) st.stuck = true;
        if (it.t === 'buyCard') { const id = s.players[seat].cards[it.slot]; if (id) st.bought[seat].add(id); }
        if (it.t === 'ready') {
          st.boardSize[seat].push(s.players[seat].board.length);
          st.floorAt[seat].push(s.players[seat].floor);
        }
        const err = applyIntentMut(s, seat, it);
        st.steps++;
        if (err) throw new Error(`bot ${levels[seat]} sent ${JSON.stringify(it)} -> ${err}`);
        if (it.t === 'ready') break;
      }
    }
    const b = s.battle!;
    st.dmg.push(b.damage); st.drawAt.push(b.winner === null ? 1 : 0);
    if (b.winner === null) st.draws++;
    else { st.firsts++; if (b.winner === b.first) st.firstWins++; }
  }
  st.winner = s.winner ?? 'draw';
  st.rounds = s.round;
  for (const seat of [0, 1] as Seat[]) {
    st.final[seat] = s.players[seat].board.map((u) => u.id);
    st.golds[seat] = s.players[seat].golds;
    st.floors[seat] = s.players[seat].floor;
  }
  return st;
}

const pct = (a: number, b: number): string => (b ? ((100 * a) / b).toFixed(1) + '%' : '-');
const avg = (a: number[]): number => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

function series(name: string, levels: [BotLevel, BotLevel], games: number, seed0: number, detail = false): Record<string, unknown> {
  let w0 = 0, w1 = 0, d = 0, stuck = 0, fw = 0, fs = 0, draws = 0, battles = 0;
  const rounds: number[] = [];
  const seen: Record<string, [number, number]> = {};      // id -> [on the winner's final board, on a final board]
  const cardSeen: Record<string, [number, number]> = {};
  const dept: Record<string, [number, number]> = {};
  const golds: number[] = [], floors: number[] = [];
  const coins: number[][] = [], size: number[][] = [], floorAt: number[][] = [], dmg: number[][] = [], drawAt: number[][] = [];
  for (let g = 0; g < games; g++) {
    const r = playGame(seed0 + g * 101, levels);
    if (r.winner === 0) w0++; else if (r.winner === 1) w1++; else d++;
    if (r.stuck) stuck++;
    rounds.push(r.rounds); fw += r.firstWins; fs += r.firsts; draws += r.draws; battles += r.rounds;
    r.dmg.forEach((c, i) => { (dmg[i] ??= []).push(c); });
    r.drawAt.forEach((c, i) => { (drawAt[i] ??= []).push(c); });
    for (const seat of [0, 1] as Seat[]) {
      const won = r.winner === seat;
      for (const id of new Set(r.final[seat])) { seen[id] ??= [0, 0]; seen[id][1]++; if (won) seen[id][0]++; }
      for (const id of r.bought[seat]) { cardSeen[id] ??= [0, 0]; cardSeen[id][1]++; if (won) cardSeen[id][0]++; }
      for (const dp of DEPTS) if (r.final[seat].filter((id) => emp(id).dept === dp).length >= 3) { dept[dp] ??= [0, 0]; dept[dp][1]++; if (won) dept[dp][0]++; }
      golds.push(r.golds[seat]); floors.push(r.floors[seat]);
      r.coins[seat].forEach((c, i) => { (coins[i] ??= []).push(c); });
      r.boardSize[seat].forEach((c, i) => { (size[i] ??= []).push(c); });
      r.floorAt[seat].forEach((c, i) => { (floorAt[i] ??= []).push(c); });
    }
  }
  rounds.sort((a, b) => a - b);
  const hist: Record<number, number> = {};
  for (const r of rounds) hist[r] = (hist[r] ?? 0) + 1;
  console.log(`\n== ${name}: ${games} games ==`);
  console.log(`seat 0 wins ${pct(w0, games)}, seat 1 wins ${pct(w1, games)}, draws ${pct(d, games)}${stuck ? `, STUCK ${stuck}` : ''}`);
  console.log(`rounds: mean ${avg(rounds).toFixed(2)}, median ${rounds[rounds.length >> 1]}, p10 ${rounds[Math.floor(games * 0.1)]}, p90 ${rounds[Math.floor(games * 0.9)]}, min ${rounds[0]}, max ${rounds[rounds.length - 1]}`);
  console.log('rounds histogram: ' + Object.entries(hist).map(([k, v]) => `${k}:${pct(v, games)}`).join('  '));
  console.log(`battles: first attacker wins ${pct(fw, fs)}, drawn battles ${pct(draws, battles)}`);
  if (detail) {
    console.log(`golden employees per player ${avg(golds).toFixed(2)}, final floor ${avg(floors).toFixed(2)}`);
    console.log('coins at round start: ' + coins.slice(0, 12).map((c, i) => `r${i + 1}:${avg(c).toFixed(1)}`).join(' '));
    console.log('board size at ready:  ' + size.slice(0, 12).map((c, i) => `r${i + 1}:${avg(c).toFixed(1)}`).join(' '));
    console.log('floor at ready:       ' + floorAt.slice(0, 12).map((c, i) => `r${i + 1}:${avg(c).toFixed(1)}`).join(' '));
    console.log('damage by round:      ' + dmg.slice(0, 12).map((c, i) => `r${i + 1}:${avg(c).toFixed(1)}`).join(' '));
    console.log('drawn battles:        ' + drawAt.slice(0, 12).map((c, i) => `r${i + 1}:${(100 * avg(c)).toFixed(0)}%`).join(' '));
    console.log('employee: win rate when on the final board (share of final boards)');
    for (const f of [1, 2, 3, 4, 5]) {
      console.log(`  floor ${f}: ` + HIREABLE.filter((e) => e.floor === f).map((e) => `${e.id} ${pct(seen[e.id]?.[0] ?? 0, seen[e.id]?.[1] ?? 0)} (${pct(seen[e.id]?.[1] ?? 0, games * 2)})`).join(', '));
    }
    console.log('deck card: win rate when bought (share of players who bought)');
    console.log('  ' + CARDS.filter((c) => c.cost > 0).map((c) => `${c.id} ${pct(cardSeen[c.id]?.[0] ?? 0, cardSeen[c.id]?.[1] ?? 0)} (${pct(cardSeen[c.id]?.[1] ?? 0, games * 2)})`).join(', '));
    console.log('department: win rate with 3+ on the final board (share)');
    console.log('  ' + DEPTS.map((dp) => `${dp} ${pct(dept[dp]?.[0] ?? 0, dept[dp]?.[1] ?? 0)} (${pct(dept[dp]?.[1] ?? 0, games * 2)})`).join(', '));
  }
  return { name, games, seat0: w0 / games, seat1: w1 / games, draws: d / games, meanRounds: avg(rounds), median: rounds[rounds.length >> 1], hist,
    firstAttackerWins: fs ? fw / fs : 0, drawnBattles: draws / battles,
    employees: Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, { win: v[0] / v[1], share: v[1] / (games * 2) }])),
    cards: Object.fromEntries(Object.entries(cardSeen).map(([k, v]) => [k, { win: v[0] / v[1], share: v[1] / (games * 2) }])),
    depts: Object.fromEntries(Object.entries(dept).map(([k, v]) => [k, { win: v[0] / v[1], share: v[1] / (games * 2) }])) };
}

/** A manager variant against the standard manager, both seats, same seeds. Returns the variant's win share. */
function experiment(name: string, t: Partial<Tuning>, games: number): number {
  if (process.env.EXP && !new RegExp(process.env.EXP).test(name)) return NaN;
  const T = { ...DEFAULT_TUNING, ...t };
  let w = 0, n = 0;
  for (let g = 0; g < games; g++) {
    const a = playGame(7000001 + g * 211, ['manager', 'manager'], [T, DEFAULT_TUNING]);
    const b = playGame(7000001 + g * 211, ['manager', 'manager'], [DEFAULT_TUNING, T]);
    if (a.winner === 0) w++;
    if (b.winner === 1) w++;
    n += 2;
  }
  console.log(`  ${name.padEnd(46)} ${pct(w, n)}`);
  return w / n;
}

const isMain = process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/balance.ts');
if (isMain) {
  const games = Number(process.argv[2]) || 1000;
  const t0 = Date.now();
  const out: Record<string, unknown>[] = [];
  if (!process.argv.includes('--exp-only')) out.push(
    series('manager vs manager (mirror)', ['manager', 'manager'], games, 1, true),
    series('intern vs intern (mirror)', ['intern', 'intern'], games, 500001),
    series('manager (seat 0) vs intern', ['manager', 'intern'], games, 900001),
    series('intern vs manager (seat 1)', ['intern', 'manager'], games, 1300001),
    series('assistant vs intern', ['assistant', 'intern'], games, 1700001),
    series('manager vs assistant', ['manager', 'assistant'], games, 2100001),
    series('assistant vs manager', ['assistant', 'manager'], games, 2500001),
  );
  if (process.argv.includes('--exp') || process.argv.includes('--exp-only')) {
    const n = Math.max(100, Math.floor(games / 2));
    console.log(`\n== manager variants vs the standard manager: win share over ${n * 2} games each ==`);
    const exp: Record<string, number> = {
      'never buys deck cards': experiment('never buys deck cards', { cards: false }, n),
      'no economy-first rule in rounds 1-3': experiment('no economy-first rule in rounds 1-3', { econFirst: 0 }, n),
      'never uses the shredder': experiment('never uses the shredder', { shred: false }, n),
      'never reorders the board': experiment('never reorders the board', { order: false }, n),
      'never sells': experiment('never sells', { sell: false }, n),
      'floors one round earlier (1,3,5,7)': experiment('floors one round earlier (1,3,5,7)', { floorPlan: [1, 3, 5, 7] }, n),
      'floors one round later (3,5,7,9)': experiment('floors one round later (3,5,7,9)', { floorPlan: [3, 5, 7, 9] }, n),
      'stays on floor 3': experiment('stays on floor 3', { floorPlan: [2, 4, 99, 99] }, n),
      'deck cap 14 cards': experiment('deck cap 14 cards', { cardCap: 14 }, n),
      'deck cap 22 cards': experiment('deck cap 22 cards', { cardCap: 22 }, n),
    };
    if (process.env.EXP === 'only') {
      const groups: Record<string, string[]> = { econ: ['bonus', 'client', 'report', 'petty', 'invoice', 'confroom', 'wuphf'], tricks: ['training', 'dundie', 'sicknote', 'pretzel'], events: ['reminder', 'party', 'deadline', 'complaint', 'firedrill'] };
      for (const [g, ids] of Object.entries(groups)) experiment(`only ${g}`, { only: ids }, n);
      for (const id of Object.values(groups).flat()) experiment(`only ${id}`, { only: [id] }, n);
    }
    out.push({ name: 'experiments', games: n * 2, exp });
  }
  console.log(`\n${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (process.argv.includes('--json')) {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(new URL('../docs/balance.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
  }
}
