// Balance simulation for «Відьмині мочарі». Run: npm run sim   (or: tsx scripts/balance.ts --games 4000)
// Flags: --games N  --size 6  --rounds 8  --first abba|abab  --head 1  --cosy 5  --frugal 5  --set path/to/tiles.json  --seed N  --json out.json  --tiles
// It plays the real rules (src/engine/land.ts) with the real bots (src/ai/bots.ts); only the turn loop is local.
import { readFileSync, writeFileSync } from 'node:fs';
import { chooseMove, type Move, randomMove, type Sight } from '../src/ai/bots.ts';
import { TILE_SET } from '../src/content/tiles.ts';
import { type Grid, isCosy, newGrid, putTile, regionsOf, canPlace, hasLegalPlacement } from '../src/engine/land.ts';
import { rng, shuffled } from '../src/shared/rng.ts';
import type { Seat, TileDef, TileSet } from '../src/shared/types.ts';
import { TERRAINS } from '../src/shared/types.ts';

type Player = 'toad' | 'crone' | 'random';
interface Cfg { size: number; rounds: number; first: 'abba' | 'abab'; bonusCosy: number; bonusFrugal: number; headStart: number; tiles: TileDef[] }
interface GameOut {
  totals: [number, number]; raw: [number, number]; regionPts: [number, number]; winner: Seat | null; decidedBy: string; first: Seat;
  drowned: [number, number]; cosy: [boolean, boolean]; byTerrain: [number[], number[]]; filled: [number, number];
  best: [number, number]; picks: { tile: TileDef; seat: Seat; slot: number; gain: number; pos: number }[];
  firstPickNextRound: number[];
  tieBreak: Seat | null;          // who wins if the totals are equal (null = a draw)   // per seat: how many of the rounds 2.. it picked first
}

function scoreLand(g: Grid): { pts: number; byTerrain: number[]; largest: number; wisps: number } {
  const byTerrain = [0, 0, 0, 0, 0, 0];
  let pts = 0, largest = 0, wisps = 0;
  for (const r of regionsOf(g)) { pts += r.size * r.wisps; byTerrain[r.code - 1] += r.size * r.wisps; largest = Math.max(largest, r.size); wisps += r.wisps; }
  return { pts, byTerrain, largest, wisps };
}

function play(cfg: Cfg, players: [Player, Player], seed: number, first: Seat): GameOut {
  const rnd = rng(seed);
  const deck = shuffled(cfg.tiles, rnd).slice(0, cfg.rounds * 4);
  const rows: TileDef[][] = [];
  for (let r = 0; r < cfg.rounds; r++) rows.push(deck.slice(r * 4, r * 4 + 4).sort((a, b) => a.value - b.value));
  const grids: [Grid, Grid] = [newGrid(), newGrid()];
  const drowned: [number, number] = [0, 0];
  const other = (1 - first) as Seat;
  let order: Seat[] = cfg.first === 'abba' ? [first, other, other, first] : [first, other, first, other];
  const picks: GameOut['picks'] = [];
  const firstPick = [0, 0];
  for (let r = 0; r < cfg.rounds; r++) {
    if (r > 0) firstPick[order[0]]++;
    const row = rows[r].map((tile) => ({ tile, by: null as Seat | null }));
    const nextRow = rows[r + 1] ?? [];
    for (let k = 0; k < 4; k++) {
      const me = order[k];
      const sight: Sight = { size: cfg.size, bonusCosy: cfg.bonusCosy, bonusFrugal: cfg.bonusFrugal, me, grids, drowned, row, nextRow, order, pick: k };
      const move: Move = players[me] === 'random' ? randomMove(sight, rnd) : chooseMove(players[me], sight, rnd);
      const slot = row.findIndex((s) => s.tile.id === move.tile);
      if (slot < 0 || row[slot].by !== null) throw new Error('bot took a missing tile');
      const tile = row[slot].tile;
      const before = scoreLand(grids[me]).pts;
      if (move.t === 'place') {
        if (!canPlace(grids[me], tile, move, cfg.size)) throw new Error('bot made an illegal placement');
        putTile(grids[me], tile, move);
      } else {
        if (hasLegalPlacement(grids[me], tile, cfg.size)) throw new Error('bot drowned a placeable tile');
        drowned[me]++;
      }
      row[slot].by = me;
      picks.push({ tile, seat: me, slot, gain: scoreLand(grids[me]).pts - before, pos: k });
    }
    order = row.map((s) => s.by as Seat);
  }
  const s = [scoreLand(grids[0]), scoreLand(grids[1])];
  const cosy: [boolean, boolean] = [isCosy(grids[0]), isCosy(grids[1])];
  const raw = [0, 1].map((i) => s[i].pts + (cosy[i] ? cfg.bonusCosy : 0) + (drowned[i] === 0 ? cfg.bonusFrugal : 0)) as [number, number];   // without the head start
  const totals = raw.map((x, i) => x + (i === first ? cfg.headStart : 0)) as [number, number];
  let winner: Seat | null = null, decidedBy = 'score';
  if (totals[0] !== totals[1]) winner = totals[0] > totals[1] ? 0 : 1;
  else if (s[0].largest !== s[1].largest) { winner = s[0].largest > s[1].largest ? 0 : 1; decidedBy = 'region'; }
  else if (s[0].wisps !== s[1].wisps) { winner = s[0].wisps > s[1].wisps ? 0 : 1; decidedBy = 'wisps'; }
  else decidedBy = 'draw';
  const tieBreak: Seat | null = s[0].largest !== s[1].largest ? (s[0].largest > s[1].largest ? 0 : 1) : s[0].wisps !== s[1].wisps ? (s[0].wisps > s[1].wisps ? 0 : 1) : null;
  return {
    tieBreak, totals, raw, regionPts: [s[0].pts, s[1].pts], winner, decidedBy, first, drowned, cosy,
    byTerrain: [s[0].byTerrain, s[1].byTerrain], filled: [grids[0].tiles * 2, grids[1].tiles * 2],
    best: [Math.max(...regionsOf(grids[0]).map((x) => x.size * x.wisps), 0), Math.max(...regionsOf(grids[1]).map((x) => x.size * x.wisps), 0)],
    picks, firstPickNextRound: firstPick,
  };
}

// ---------- statistics ----------
const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const sd = (a: number[]): number => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const pct = (a: number[], p: number): number => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const f1 = (x: number): string => x.toFixed(1);
const pc = (x: number): string => (100 * x).toFixed(1) + '%';

interface Match {
  label: string; games: number;
  winA: number; winB: number; draws: number;          // A = players[0] by kind (sides and first pick alternate)
  firstWins: number; firstDraws: number;
  scoreA: number[]; scoreB: number[]; margin: number[];
  outs: GameOut[];
}

/** kinds[0] vs kinds[1]; seats and the first pick are rotated so that neither is tied to a kind. */
function match(cfg: Cfg, kinds: [Player, Player], games: number, seed0: number, label: string): Match {
  const m: Match = { label, games, winA: 0, winB: 0, draws: 0, firstWins: 0, firstDraws: 0, scoreA: [], scoreB: [], margin: [], outs: [] };
  for (let i = 0; i < games; i++) {
    const swap = (i & 1) === 1;                        // kind A sits on seat 1 in odd games
    const first = ((i >> 1) & 1) as Seat;
    const players: [Player, Player] = swap ? [kinds[1], kinds[0]] : [kinds[0], kinds[1]];
    const o = play(cfg, players, seed0 + i * 7919, first);
    const a: Seat = swap ? 1 : 0, b: Seat = swap ? 0 : 1;
    if (o.winner === null) { m.draws++; m.firstDraws++; }
    else { if (o.winner === a) m.winA++; else m.winB++; if (o.winner === first) m.firstWins++; }
    m.scoreA.push(o.totals[a]); m.scoreB.push(o.totals[b]); m.margin.push(Math.abs(o.totals[0] - o.totals[1]));
    m.outs.push(o);
  }
  return m;
}

function line(m: Match): string {
  const g = m.games;
  return `${m.label.padEnd(18)} A wins ${pc(m.winA / g)}  B wins ${pc(m.winB / g)}  draws ${pc(m.draws / g)} | first pick wins ${pc((m.firstWins + m.firstDraws / 2) / g)}`
    + ` | A ${f1(mean(m.scoreA))}±${f1(sd(m.scoreA))}  B ${f1(mean(m.scoreB))}±${f1(sd(m.scoreB))} | margin mean ${f1(mean(m.margin))} median ${pct(m.margin, 0.5)}`;
}

function details(m: Match): Record<string, unknown> {
  const all = m.outs;
  const scores = all.flatMap((o) => o.totals);
  const terr = [0, 0, 0, 0, 0, 0];
  const topTerr = [0, 0, 0, 0, 0, 0];
  for (const o of all) for (const s of [0, 1]) {
    o.byTerrain[s].forEach((v, i) => { terr[i] += v; });
    const max = Math.max(...o.byTerrain[s]);
    if (max > 0) topTerr[o.byTerrain[s].indexOf(max)]++;
  }
  const total = terr.reduce((x, y) => x + y, 0);
  const lands = all.length * 2;
  return {
    score: { mean: mean(scores), sd: sd(scores), p10: pct(scores, 0.1), p50: pct(scores, 0.5), p90: pct(scores, 0.9), min: Math.min(...scores), max: Math.max(...scores) },
    margin: { mean: mean(m.margin), p50: pct(m.margin, 0.5), p90: pct(m.margin, 0.9), within5: m.margin.filter((x) => x <= 5).length / all.length, over25: m.margin.filter((x) => x > 25).length / all.length },
    terrainShare: Object.fromEntries(TERRAINS.map((t, i) => [t, terr[i] / total])),
    terrainPerLand: Object.fromEntries(TERRAINS.map((t, i) => [t, terr[i] / lands])),
    bestTerrainOfLand: Object.fromEntries(TERRAINS.map((t, i) => [t, topTerr[i] / lands])),
    bestRegionShare: mean(all.flatMap((o) => [0, 1].map((s) => (o.regionPts[s] ? o.best[s] / o.regionPts[s] : 0)))),
    drownedPerLand: mean(all.flatMap((o) => o.drowned)),
    frugalRate: all.flatMap((o) => o.drowned).filter((d) => d === 0).length / lands,
    cosyRate: all.flatMap((o) => o.cosy).filter(Boolean).length / lands,
    cellsFilled: mean(all.flatMap((o) => o.filled)),
    decidedBy: Object.fromEntries(['score', 'region', 'wisps', 'draw'].map((k) => [k, all.filter((o) => o.decidedBy === k).length / all.length])),
    // The first-pick win share (a draw counts as half) if the seat with the first pick got `k` points at the start.
    firstPickWithHeadStart: Object.fromEntries([0, 1, 2, 3, 4].map((k) => [k, mean(all.map((o) => {
      const d = o.raw[o.first] + k - o.raw[1 - o.first];
      return d > 0 ? 1 : d < 0 ? 0 : o.tieBreak === null ? 0.5 : o.tieBreak === o.first ? 1 : 0;
    }))])),
    winnerPickedFirstMoreOften: (() => { let w = 0, n = 0; for (const o of all) { if (o.winner === null || o.firstPickNextRound[0] === o.firstPickNextRound[1]) continue; n++; if (o.firstPickNextRound[o.winner] > o.firstPickNextRound[1 - o.winner]) w++; } return w / Math.max(1, n); })(),
  };
}

function tileTable(m: Match, tiles: TileDef[]): string[] {
  // For every tile: how early it is taken when it is in a row (0 = first pick of the round .. 3 = last), and the points it adds at once.
  const pos = new Map<string, number[]>(), gain = new Map<string, number[]>();
  for (const o of m.outs) for (const p of o.picks) {
    (pos.get(p.tile.id) ?? pos.set(p.tile.id, []).get(p.tile.id)!).push(p.pos);
    (gain.get(p.tile.id) ?? gain.set(p.tile.id, []).get(p.tile.id)!).push(p.gain);
  }
  const cellText = (c: TileDef['a']): string => c.t + (c.w ? '*'.repeat(c.w) : '');
  return tiles.map((t) => `${t.id} v${String(t.value).padStart(2)} ${(cellText(t.a) + ' | ' + cellText(t.b)).padEnd(22)} taken at ${f1(mean(pos.get(t.id) ?? [0]) + 1)} of 4, +${f1(mean(gain.get(t.id) ?? [0]))} now`);
}

// ---------- main ----------
function arg(name: string, def: string): string {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const games = Number(arg('games', '2000'));
const seed = Number(arg('seed', '20261129'));
const setPath = arg('set', '');
const set: TileSet = setPath ? JSON.parse(readFileSync(setPath, 'utf8')) : TILE_SET;
const cfg: Cfg = {
  size: Number(arg('size', '6')), rounds: Number(arg('rounds', '8')), first: arg('first', 'abba') as Cfg['first'],
  bonusCosy: Number(arg('cosy', '5')), bonusFrugal: Number(arg('frugal', '5')), headStart: Number(arg('head', '1')), tiles: set.tiles,
};
console.log(`set ${set.id}: ${set.tiles.length} tiles; ${cfg.rounds} rounds, land ${cfg.size}x${cfg.size}, round 1 order ${cfg.first}, bonuses ${cfg.bonusCosy}/${cfg.bonusFrugal}, head start ${cfg.headStart}; ${games} games per match\n`);

const matches: Match[] = [
  match(cfg, ['crone', 'crone'], games, seed, 'crone vs crone'),
  match(cfg, ['toad', 'toad'], games, seed + 1, 'toad vs toad'),
  match(cfg, ['crone', 'toad'], games, seed + 2, 'crone vs toad'),
  match(cfg, ['toad', 'random'], games, seed + 3, 'toad vs random'),
  match(cfg, ['crone', 'random'], Math.ceil(games / 2), seed + 4, 'crone vs random'),
];
for (const m of matches) console.log(line(m));
const report: Record<string, unknown> = { config: { ...cfg, tiles: set.id, games, seed } };
for (const m of matches) {
  const d = details(m);
  report[m.label] = { winA: m.winA / m.games, winB: m.winB / m.games, draws: m.draws / m.games, firstPick: (m.firstWins + m.firstDraws / 2) / m.games, meanA: mean(m.scoreA), meanB: mean(m.scoreB), ...d };
}
for (const label of ['crone vs crone', 'toad vs toad', 'crone vs toad']) {
  console.log(`\n== ${label} ==`);
  console.log(JSON.stringify(report[label], (_k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v), 1).replace(/\n\s+/g, ' '));
}
if (process.argv.includes('--tiles')) { console.log('\n== tiles (crone vs crone) =='); for (const l of tileTable(matches[0], set.tiles)) console.log(l); }
const out = arg('json', '');
if (out) writeFileSync(out, JSON.stringify(report, (_k, v) => (typeof v === 'number' ? Math.round(v * 10000) / 10000 : v), 2) + '\n');
