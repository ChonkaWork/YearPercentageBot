// Aggregation of game results into the balance report (PLAN 4.3, 4.5). Pure.
import { PIECE_KINDS } from '../engine/pieces';
import type { OrderId, Seat } from '../shared/types';
import { FACES } from './runner';
import type { GameResult } from './runner';

export interface MatchResult { res: GameResult; subject: Seat }

export interface PairRow {
  pair: string; games: number; winShareA: number; meanA: number; meanB: number; sdA: number; sdB: number;
  looseA: number; looseB: number; skippedA: number; skippedB: number;
}
export interface FaceRow { face: string; rolled: number; skipped: number; skipRate: number }
export interface WandRow { kind: string; count: number; share: number }
export interface OrderRow { order: OrderId; inPlay: number; fulfilled: number; both: number; sameRound: number; meanFirstRound: number }
export interface ScoreStats { mean: number; sd: number; p10: number; p50: number; p90: number; histogram: { from: number; count: number }[]; closeShare: number; tieShare: number }
export interface VariantRow { opponent: string; games: number; standardShare: number }
export interface TargetRow { id: string; metric: string; target: string; result: string; pass: boolean }

export interface Report {
  generated: string;
  commit: string;
  games: number;
  constants: Record<string, unknown>;
  targets: TargetRow[];
  pairs: PairRow[];
  faces: FaceRow[];
  wand: WandRow[];
  orders: OrderRow[];
  scores: ScoreStats;
  variants: VariantRow[];
  extra: Record<string, number>;
}

const mean = (xs: number[]): number => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
export const sd = (xs: number[]): number => {
  const m = mean(xs);
  return xs.length > 1 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) * (x - m), 0) / (xs.length - 1)) : 0;
};
const pct = (x: number): number => Math.round(x * 1000) / 10;
const r1 = (x: number): number => Math.round(x * 10) / 10;
const r2 = (x: number): number => Math.round(x * 100) / 100;

/** Win share (ties count half) of `seat` over the results. */
export function seatWinShare(rs: GameResult[], seat: Seat): number {
  return mean(rs.map((r) => (r.winner === 'tie' ? 0.5 : r.winner === seat ? 1 : 0)));
}
export function subjectShare(ms: MatchResult[]): number {
  return mean(ms.map((m) => (m.res.winner === 'tie' ? 0.5 : m.res.winner === m.subject ? 1 : 0)));
}

/** Per-pair table from games in which both seats play the same bot. */
export function pairRows(rs: GameResult[]): PairRow[] {
  const ids = Array.from(new Set(rs.map((r) => r.pairId))).sort();
  return ids.map((id) => {
    const g = rs.filter((r) => r.pairId === id);
    const sa = (r: GameResult): Seat => (r.swap ? 1 : 0);
    const sb = (r: GameResult): Seat => (r.swap ? 0 : 1);
    const A = g.map((r) => r.scores[sa(r)]), B = g.map((r) => r.scores[sb(r)]);
    return {
      pair: id, games: g.length,
      winShareA: mean(g.map((r) => (r.winner === 'tie' ? 0.5 : r.winner === sa(r) ? 1 : 0))),
      meanA: mean(A), meanB: mean(B), sdA: sd(A), sdB: sd(B),
      looseA: mean(g.map((r) => r.looseEnds[sa(r)])), looseB: mean(g.map((r) => r.looseEnds[sb(r)])),
      skippedA: mean(g.map((r) => r.skipped[sa(r)])), skippedB: mean(g.map((r) => r.skipped[sb(r)])),
    };
  });
}

const quant = (sorted: number[], q: number): number => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;

export function scoreStats(rs: GameResult[]): ScoreStats {
  const all = rs.flatMap((r) => [r.scores[0], r.scores[1]]);
  const sorted = all.slice().sort((a, b) => a - b);
  const buckets = new Map<number, number>();
  for (const s of all) buckets.set(Math.floor(s / 5) * 5, (buckets.get(Math.floor(s / 5) * 5) ?? 0) + 1);
  const lo = sorted.length ? Math.floor(sorted[0] / 5) * 5 : 0, hi = sorted.length ? Math.floor(sorted[sorted.length - 1] / 5) * 5 : 0;
  const histogram: { from: number; count: number }[] = [];
  for (let b = lo; b <= hi; b += 5) histogram.push({ from: b, count: buckets.get(b) ?? 0 });
  return {
    mean: mean(all), sd: sd(all), p10: quant(sorted, 0.1), p50: quant(sorted, 0.5), p90: quant(sorted, 0.9), histogram,
    closeShare: mean(rs.map((r) => (Math.abs(r.scores[0] - r.scores[1]) < 5 ? 1 : 0))),
    tieShare: mean(rs.map((r) => (r.winner === 'tie' ? 1 : 0))),
  };
}

export function faceRows(rs: GameResult[]): FaceRow[] {
  return FACES.map((face, i) => {
    const rolled = rs.reduce((s, r) => s + r.faceRolled[i], 0), skipped = rs.reduce((s, r) => s + r.faceSkipped[i], 0);
    return { face, rolled, skipped, skipRate: rolled ? skipped / rolled : 0 };
  });
}

export function wandRows(rs: GameResult[]): WandRow[] {
  const total = rs.reduce((s, r) => s + r.wand.reduce((a, b) => a + b, 0), 0);
  return PIECE_KINDS.map((kind, i) => {
    const count = rs.reduce((s, r) => s + r.wand[i], 0);
    return { kind, count, share: total ? count / total : 0 };
  });
}

export function orderRows(rs: GameResult[], ids: OrderId[]): OrderRow[] {
  return ids.map((order) => {
    let inPlay = 0, fulfilled = 0, both = 0, same = 0, firstSum = 0;
    for (const r of rs) {
      const i = r.orders.indexOf(order);
      if (i < 0) continue;
      inPlay++;
      const a = r.ordersDone[0][i], b = r.ordersDone[1][i];
      if (a > 0 || b > 0) {
        fulfilled++;
        firstSum += Math.min(a || 99, b || 99);
        if (a > 0 && b > 0) { both++; if (a === b) same++; }
      }
    }
    return { order, inPlay, fulfilled: inPlay ? fulfilled / inPlay : 0, both: inPlay ? both / inPlay : 0,
      sameRound: fulfilled ? same / fulfilled : 0, meanFirstRound: fulfilled ? firstSum / fulfilled : 0 };
  });
}

export interface ReportInput {
  generated: string;
  commit: string;
  constants: Record<string, unknown>;
  orderIds: OrderId[];
  /** strong vs strong over the shipped pairs. */
  main: GameResult[];
  /** strong vs strong, per-pair confirmation runs (1200 games each). */
  pairRuns: GameResult[];
  /** subject = strong. */
  vsGreedy: MatchResult[];
  /** subject = greedy. */
  greedyVsRandom: MatchResult[];
  /** subject = standard strong; key = variant name. */
  variants: Record<string, MatchResult[]>;
}

export function buildReport(inp: ReportInput): Report {
  const main = inp.main;
  const scores = scoreStats(main);
  const pairs = pairRows(inp.pairRuns);
  const faces = faceRows(main);
  const wand = wandRows(main);
  const orders = orderRows(main, inp.orderIds);
  const players = main.flatMap((r) => [0, 1].map((s) => ({ r, s })));
  const pos = (f: (r: GameResult, s: number) => number): number => players.reduce((t, p) => t + f(p.r, p.s), 0);
  const dPts = pos((r, s) => r.deliveryPts[s]), oPts = pos((r, s) => r.orderPts[s]), hPts = pos((r, s) => r.haltPts[s]);
  const posTotal = dPts + oPts + hPts || 1;
  const meanLoose = mean(players.map((p) => p.r.looseEnds[p.s]));
  const meanSkipped = mean(players.map((p) => p.r.skipped[p.s]));
  const meanColours = mean(players.map((p) => p.r.colours[p.s]));
  const firsts = players.map((p) => p.r.firstDelivery[p.s]).filter((x) => x > 0);
  const firstDelivery = mean(firsts);
  const seat0 = seatWinShare(main, 0);
  const variants: VariantRow[] = [];
  const vshare: Record<string, number> = {};
  for (const [name, ms] of Object.entries(inp.variants)) {
    const share = subjectShare(ms);
    vshare[name] = share;
    variants.push({ opponent: name, games: ms.length, standardShare: share });
  }
  const strongVsGreedy = subjectShare(inp.vsGreedy), greedyVsRandom = subjectShare(inp.greedyVsRandom);
  const faceMap = new Map(faces.map((f) => [f.face, f]));
  const worstFace = faces.filter((f) => f.face !== 'willow').reduce((a, b) => (b.skipRate > a.skipRate ? b : a));
  const shares = pairs.map((p) => p.winShareA);
  const okOrders = orders.filter((o) => o.inPlay > 0);
  const t = (id: string, metric: string, target: string, result: string, pass: boolean): TargetRow => ({ id, metric, target, result, pass });
  const inR = (x: number, lo: number, hi: number): boolean => x >= lo && x <= hi;
  const targets: TargetRow[] = [
    t('B1', 'Win share of map A, every shipped pair', '47-53%', `${pct(Math.min(...shares))}-${pct(Math.max(...shares))}% (${pairs.length} pairs, ${pairs[0]?.games ?? 0} games each)`,
      shares.length > 0 && shares.every((s) => inR(s, 0.47, 0.53))),
    t('B2', 'Win share of seat 0', '49-51%', `${pct(seat0)}%`, inR(seat0, 0.49, 0.51)),
    t('B3', 'Mean final score', '50-85', `${r1(scores.mean)}`, inR(scores.mean, 50, 85)),
    t('B4', 'SD of final score', '8-24', `${r1(scores.sd)}`, inR(scores.sd, 8, 24)),   // 8-18 on 7x7; 8x8 has a wider spread (docs/SIZE8-EXPERIMENT.md)
    t('B5', 'Games decided by fewer than 5 points', '25-50%', `${pct(scores.closeShare)}%`, inR(scores.closeShare, 0.25, 0.5)),
    t('B6', 'Exact ties', 'under 7%', `${pct(scores.tieShare)}%`, scores.tieShare < 0.07),
    t('B7', 'Strong beats greedy', 'at least 65%', `${pct(strongVsGreedy)}%`, strongVsGreedy >= 0.65),
    t('B8', 'Greedy beats random', 'at least 90%', `${pct(greedyVsRandom)}%`, greedyVsRandom >= 0.9),
    t('B9', 'Standard strong beats noDeliveries, oneColour, tidyOnly, haltLover', 'at least 65% each',
      ['noDeliveries', 'oneColour', 'tidyOnly', 'haltLover'].map((n) => `${n} ${pct(vshare[n] ?? 0)}%`).join(', '),
      ['noDeliveries', 'oneColour', 'tidyOnly', 'haltLover'].every((n) => (vshare[n] ?? 0) >= 0.65)),
    t('B10', 'Standard strong beats noOrders', '55-85%', `${pct(vshare.noOrders ?? 0)}%`, inR(vshare.noOrders ?? 0, 0.55, 0.85)),
    t('B11', 'Point sources (share of positive points)', 'deliveries 45-70, orders 12-30, halts 8-26',
      `deliveries ${pct(dPts / posTotal)}, orders ${pct(oPts / posTotal)}, halts ${pct(hPts / posTotal)}`,
      inR(dPts / posTotal, 0.45, 0.7) && inR(oPts / posTotal, 0.12, 0.3) && inR(hPts / posTotal, 0.08, 0.26)),
    t('B12', 'Mean loose-end penalty', '2-8', `${r1(meanLoose)}`, inR(meanLoose, 2, 8)),
    t('B13', 'Skip rate per face', 'under 10% each, under 4% for straight and curve',
      `worst ${worstFace.face} ${pct(worstFace.skipRate)}%, straight ${pct(faceMap.get('straight')?.skipRate ?? 0)}%, curve ${pct(faceMap.get('curve')?.skipRate ?? 0)}%`,
      faces.filter((f) => f.face !== 'willow').every((f) => f.skipRate < 0.1)
        && (faceMap.get('straight')?.skipRate ?? 0) < 0.04 && (faceMap.get('curve')?.skipRate ?? 0) < 0.04),
    t('B14', 'Mean dice skipped per player per game', 'at most 1.5', `${r2(meanSkipped)}`, meanSkipped <= 1.5),
    t('B15', 'Order fulfilled by at least one player (share of games in play)', '25-92% each',
      okOrders.map((o) => `${o.order} ${pct(o.fulfilled)}`).join(', '), okOrders.every((o) => inR(o.fulfilled, 0.25, 0.92))),
    t('B16', 'Order: both fulfil in the same round (among fulfilled)', 'under 55% each',
      okOrders.map((o) => `${o.order} ${pct(o.sameRound)}`).join(', '), okOrders.every((o) => o.sameRound < 0.55)),
    t('B17', 'Mean colours delivering at game end', '2.2-3.6', `${r2(meanColours)}`, inR(meanColours, 2.2, 3.6)),
    t('B18', 'Mean round of first delivery', '2.0-4.0', `${r2(firstDelivery)}`, inR(firstDelivery, 2.0, 4.0)),
    t('B19', 'Largest share of one kind among wand placements', 'at most 60%', `${pct(Math.max(...wand.map((w) => w.share)))}%`, Math.max(...wand.map((w) => w.share)) <= 0.6),
  ];
  return {
    generated: inp.generated, commit: inp.commit, games: main.length, constants: inp.constants, targets, pairs, faces, wand, orders, scores, variants,
    extra: { seat0WinShare: seat0, strongVsGreedy, greedyVsRandom, meanLoose, meanSkipped, meanColours, firstDelivery,
      deliveryShare: dPts / posTotal, orderShare: oPts / posTotal, haltShare: hPts / posTotal },
  };
}

const bar = (n: number, max: number): string => '#'.repeat(Math.round((n / (max || 1)) * 40));

export function renderMarkdown(rep: Report): string {
  const L: string[] = [];
  L.push('# Balance report');
  L.push(`Generated: ${rep.generated}  commit: ${rep.commit}  games: ${rep.games}  bot: strong (BEAM ${String(rep.constants.BEAM)})`);
  L.push('', '## Constants', '| Constant | Value |', '|---|---|');
  for (const [k, v] of Object.entries(rep.constants)) L.push(`| ${k} | ${typeof v === 'object' ? JSON.stringify(v) : String(v)} |`);
  L.push('', '## Targets', '| # | Metric | Target | Result | Pass |', '|---|---|---|---|---|');
  for (const x of rep.targets) L.push(`| ${x.id} | ${x.metric} | ${x.target} | ${x.result} | ${x.pass ? 'yes' : 'NO'} |`);
  L.push('', '## Map pairs', '| Pair | Games | Win share A | Mean A | Mean B | SD A | SD B | Loose A | Loose B |', '|---|---|---|---|---|---|---|---|---|');
  for (const p of rep.pairs) L.push(`| ${p.pair} | ${p.games} | ${pct(p.winShareA)}% | ${r1(p.meanA)} | ${r1(p.meanB)} | ${r1(p.sdA)} | ${r1(p.sdB)} | ${r2(p.looseA)} | ${r2(p.looseB)} |`);
  L.push('', '## Faces', '| Face | Rolled | Skipped | Skip rate |', '|---|---|---|---|');
  for (const f of rep.faces) L.push(`| ${f.face} | ${f.rolled} | ${f.skipped} | ${pct(f.skipRate)}% |`);
  L.push('', 'Wand placements: kind chosen, share', '', '| Kind | Count | Share |', '|---|---|---|');
  for (const w of rep.wand) L.push(`| ${w.kind} | ${w.count} | ${pct(w.share)}% |`);
  L.push('', '## Orders', '| Order | In play | Fulfilled by >=1 | By both | Same round | Mean round of first |', '|---|---|---|---|---|---|');
  for (const o of rep.orders) L.push(`| ${o.order} | ${o.inPlay} | ${pct(o.fulfilled)}% | ${pct(o.both)}% | ${pct(o.sameRound)}% | ${r1(o.meanFirstRound)} |`);
  const s = rep.scores;
  L.push('', '## Score distribution', `mean ${r1(s.mean)}, sd ${r1(s.sd)}, p10 ${s.p10}, p50 ${s.p50}, p90 ${s.p90}; decided by <5: ${pct(s.closeShare)}%; ties: ${pct(s.tieShare)}%`, '', '```');
  const max = Math.max(...s.histogram.map((h) => h.count));
  for (const h of s.histogram) L.push(`${String(h.from).padStart(4)}-${String(h.from + 4).padEnd(4)} ${bar(h.count, max)} ${h.count}`);
  L.push('```', '', '## Variants', '| Opponent | Games | Standard win share |', '|---|---|---|');
  for (const v of rep.variants) L.push(`| ${v.opponent} | ${v.games} | ${pct(v.standardShare)}% |`);
  L.push('');
  return L.join('\n');
}
