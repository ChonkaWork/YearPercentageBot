// Aggregation of game results into the balance report and its targets. Pure.
import { SPECIAL_KINDS } from '../engine2';
import type { Seat } from '../shared/types';
import { FACE_KEYS, STAGES } from './runner';
import type { GameResult2, MatchResult2, SeatRec } from './runner';

export interface TargetRow { id: string; metric: string; target: string; result: string; pass: boolean }
export interface CategoryRow { category: string; mean: number; share: number; p10: number; p50: number; p90: number }
export interface StageRow { stage: string; leaderChanges: number; meanAbsLead: number }
export interface SpecialRow { kind: string; used: number; meanRound: number }
export interface FaceRow { die: string; face: string; rolled: number; skipped: number; skipRate: number }
export interface ScoreStats { mean: number; sd: number; p10: number; p50: number; p90: number; histogram: { from: number; count: number }[]; closeShare: number; tieShare: number }
export interface VariantRow { opponent: string; games: number; standardShare: number }

export interface Report2 {
  generated: string;
  commit: string;
  games: number;
  noise: number;
  beam: number;
  constants: Record<string, unknown>;
  targets: TargetRow[];
  categories: CategoryRow[];
  stages: StageRow[];
  specials: SpecialRow[];
  specialHistogram: number[];
  faces: FaceRow[];
  networks: { largestHistogram: number[]; railHistogram: number[]; roadHistogram: number[]; errorsHistogram: number[] };
  scores: ScoreStats;
  variants: VariantRow[];
  extra: Record<string, number>;
}

const sum = (xs: number[]): number => xs.reduce((s, x) => s + x, 0);
const mean = (xs: number[]): number => (xs.length ? sum(xs) / xs.length : 0);
export const sd = (xs: number[]): number => {
  const m = mean(xs);
  return xs.length > 1 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) * (x - m), 0) / (xs.length - 1)) : 0;
};
const pctile = (xs: number[], p: number): number => {
  if (!xs.length) return 0;
  const s = xs.slice().sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};
const r1 = (x: number): number => Math.round(x * 10) / 10;
const r2 = (x: number): number => Math.round(x * 100) / 100;
const pct = (x: number): number => Math.round(x * 1000) / 10;
const seatsOf = (rs: GameResult2[]): SeatRec[] => rs.flatMap((r) => r.seats);

export function seatWinShare(rs: GameResult2[], seat: Seat): number {
  return mean(rs.map((r) => (r.winner === 'tie' ? 0.5 : r.winner === seat ? 1 : 0)));
}
export function subjectShare(ms: MatchResult2[]): number {
  return mean(ms.map((m) => (m.res.winner === 'tie' ? 0.5 : m.res.winner === m.subject ? 1 : 0)));
}
const sign = (x: number): number => (x > 0 ? 1 : x < 0 ? -1 : 0);

export function scoreStats(rs: GameResult2[]): ScoreStats {
  const totals = seatsOf(rs).map((s) => s.total);
  const lo = Math.floor(Math.min(...totals, 0) / 5) * 5;
  const hist = new Map<number, number>();
  for (const t of totals) { const b = Math.floor(t / 5) * 5; hist.set(b, (hist.get(b) ?? 0) + 1); }
  const hi = Math.max(...totals, 0);
  const histogram: { from: number; count: number }[] = [];
  for (let b = lo; b <= hi; b += 5) histogram.push({ from: b, count: hist.get(b) ?? 0 });
  return {
    mean: mean(totals), sd: sd(totals), p10: pctile(totals, 0.1), p50: pctile(totals, 0.5), p90: pctile(totals, 0.9), histogram,
    closeShare: mean(rs.map((r) => (Math.abs(r.seats[0].total - r.seats[1].total) < 5 ? 1 : 0))),
    tieShare: mean(rs.map((r) => (r.seats[0].total === r.seats[1].total ? 1 : 0))),
  };
}

const CATS: { name: string; get: (s: SeatRec) => number }[] = [
  { name: 'networks', get: (s) => s.net },
  { name: 'longest rail', get: (s) => s.rail },
  { name: 'longest road', get: (s) => s.road },
  { name: 'centre', get: (s) => s.centre },
  { name: 'errors (minus)', get: (s) => -s.errors },
];

export interface ReportInput {
  generated: string; commit: string; noise: number; beam: number; constants: Record<string, unknown>;
  main: GameResult2[]; vsGreedy: MatchResult2[]; greedyVsRandom: MatchResult2[];
  variants: Record<string, MatchResult2[]>;
}

const within = (x: number, lo: number, hi: number): boolean => x >= lo && x <= hi;

export function buildReport(inp: ReportInput): Report2 {
  const { main } = inp;
  const seats = seatsOf(main);
  const n = main.length;
  const targets: TargetRow[] = [];
  const row = (id: string, metric: string, target: string, result: string, pass: boolean): void => { targets.push({ id, metric, target, result, pass }); };
  const ss = scoreStats(main);

  row('N1', 'Win share of seat 0 (ties half)', '47-53%', `${pct(seatWinShare(main, 0))}%`, within(seatWinShare(main, 0), 0.47, 0.53));
  row('N2', 'Mean final total', 'information', String(r1(ss.mean)), true);
  row('N3', 'Standard deviation of final total', 'information', String(r1(ss.sd)), true);
  row('N4', 'Games decided by fewer than 5 points', 'information (a tense game)', `${pct(ss.closeShare)}%`, true);
  row('N5', 'Exact ties on total', 'under 8%', `${pct(ss.tieShare)}%`, ss.tieShare < 0.08);
  const sg = subjectShare(inp.vsGreedy), gr = subjectShare(inp.greedyVsRandom);
  row('N6', 'Strong beats greedy', 'at least 65%', `${pct(sg)}% (${inp.vsGreedy.length} games)`, sg >= 0.65);
  row('N7', 'Greedy beats random', 'at least 95%', `${pct(gr)}% (${inp.greedyVsRandom.length} games)`, gr >= 0.95);

  // categories
  const catRows: CategoryRow[] = CATS.map((c) => {
    const xs = seats.map(c.get);
    return { category: c.name, mean: r2(mean(xs)), share: 0, p10: pctile(xs, 0.1), p50: pctile(xs, 0.5), p90: pctile(xs, 0.9) };
  });
  const positive = sum(catRows.filter((c) => c.mean > 0).map((c) => c.mean));
  for (const c of catRows) c.share = c.mean > 0 ? r2(c.mean / positive) : 0;
  row('N8', 'Share of positive points: networks / lines / centre', 'information',
    `${pct(catRows[0].share)}% / ${pct(catRows[1].share + catRows[2].share)}% / ${pct(catRows[3].share)}%`, true);
  const errMean = mean(seats.map((s) => s.errors));
  row('N9', 'Mean errors per player', 'information', String(r2(errMean)), true);

  // reveal stages
  const leadAt = (r: GameResult2, k: number): number => r.seats[0].stages[k] - r.seats[1].stages[k];
  const stageRows: StageRow[] = STAGES.map((st, k) => ({
    stage: st,
    leaderChanges: pct(mean(main.map((r) => (k === 0 ? 0 : sign(leadAt(r, k)) !== sign(leadAt(r, k - 1)) ? 1 : 0)))) / 100,
    meanAbsLead: r1(mean(main.map((r) => Math.abs(leadAt(r, k))))),
  }));
  const last = STAGES.length - 1;
  const n10 = mean(main.map((r) => (sign(leadAt(r, last - 1)) !== sign(leadAt(r, last)) ? 1 : 0)));
  row('N10', 'The errors stage changes who is ahead (or breaks/makes a tie)', 'information', `${pct(n10)}%`, true);

  // specials
  const spPer = mean(seats.map((s) => s.specials.length));
  row('N11', 'Specials used per player per game (mean)', '2.0-3.0', String(r2(spPer)), within(spPer, 2.0, 3.0));
  const spRows: SpecialRow[] = SPECIAL_KINDS.map((k) => {
    const rounds = seats.flatMap((s) => s.specials.filter((x) => x.kind === k).map((x) => x.round));
    return { kind: k, used: r2(rounds.length / seats.length), meanRound: r2(mean(rounds)) };
  });
  row('N12', 'Each special kind: share of player-games in which it is used', '15-80% for every kind',
    spRows.map((s) => `${s.kind} ${pct(s.used)}%`).join(', '), spRows.every((s) => within(s.used, 0.15, 0.8)));
  const hist = [0, 0, 0, 0, 0];
  for (const s of seats) hist[Math.min(4, s.specials.length)]++;

  const vShare = (name: string): number => subjectShare(inp.variants[name] ?? []);
  const vGames = (name: string): number => (inp.variants[name] ?? []).length;
  const v = (name: string): string => `${name} ${pct(vShare(name))}%`;
  row('N13', 'Standard strong beats noSpecials / earlySpecials', 'at least 55% / at least 50%', `${v('noSpecials')} / ${v('earlySpecials')}`,
    vShare('noSpecials') >= 0.55 && vShare('earlySpecials') >= 0.5);
  const n14 = ['netOnly', 'longOnly', 'centreOnly', 'tidyOnly'];
  row('N14', 'Standard strong beats netOnly, longOnly, centreOnly, tidyOnly', 'at least 55% each', n14.map(v).join(', '), n14.every((x) => vShare(x) >= 0.55));

  // dice
  const faceRows: FaceRow[] = FACE_KEYS.map((k, i) => {
    const rolled = sum(main.map((r) => r.faceRolled[i])), skipped = sum(main.map((r) => r.faceSkipped[i]));
    const [die, face] = k.split(':');
    return { die, face, rolled, skipped, skipRate: rolled ? skipped / rolled : 0 };
  });
  const skipsPer = mean(seats.map((s) => s.skipped));
  const worst = Math.max(...faceRows.map((f) => f.skipRate));
  row('N15', 'Skip rate per die face; mean dice skipped per player per game', 'under 8% for every face; at most 1.0',
    `max ${pct(worst)}%; ${r2(skipsPer)}`, worst < 0.08 && skipsPer <= 1.0);

  // networks and lines
  const meanLargest = mean(seats.map((s) => s.largestExits));
  const meanNets = mean(seats.map((s) => s.scoringNets));
  row('N16', 'Exits in the largest network (mean); mean scoring networks', 'information', `${r2(meanLargest)}; ${r2(meanNets)}`, true);
  const histOf = (xs: number[], size: number): number[] => {
    const h = new Array(size).fill(0);
    for (const x of xs) h[Math.min(size - 1, x)]++;
    return h;
  };
  row('N17', 'Mean longest rail; mean longest road', 'information', `${r2(mean(seats.map((s) => s.railLen)))}; ${r2(mean(seats.map((s) => s.roadLen)))}`, true);
  row('N18', 'Mean centre cells filled; mean empty cells at game end', 'information', `${r2(mean(seats.map((s) => s.centre)))}; ${r2(mean(seats.map((s) => s.empty)))}`, true);

  const variants: VariantRow[] = [
    { opponent: 'greedy', games: inp.vsGreedy.length, standardShare: sg },
    ...Object.keys(inp.variants).map((name) => ({ opponent: name, games: vGames(name), standardShare: vShare(name) })),
  ];
  return {
    generated: inp.generated, commit: inp.commit, games: n, noise: inp.noise, beam: inp.beam, constants: inp.constants, targets,
    categories: catRows, stages: stageRows, specials: spRows, specialHistogram: hist, faces: faceRows,
    networks: { largestHistogram: histOf(seats.map((s) => s.largestExits), 13), railHistogram: histOf(seats.map((s) => s.railLen), 21), roadHistogram: histOf(seats.map((s) => s.roadLen), 21), errorsHistogram: histOf(seats.map((s) => s.errors), 16) },
    scores: ss, variants,
    extra: { totalMean: r2(mean(seats.map((s) => s.total))), botMsPerTurn: 0 },
  };
}

const bar = (x: number, max: number): string => '#'.repeat(Math.round((x / Math.max(1, max)) * 40));
const table = (head: string[], rows: (string | number)[][]): string =>
  [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

export function renderMarkdown(r: Report2): string {
  const out: string[] = [];
  out.push('# Balance report: Нічний рейс (класичні правила)');
  out.push(`Generated: ${r.generated}  commit: ${r.commit}  games: ${r.games}  bot: strong (BEAM2 ${r.beam}, noise ${r.noise})`);
  out.push('\nGenerated by `npm run sim2`; never hand-edited. The rules are fixed (docs/DEVIATIONS-V2.md, «Класичні правила»), so nothing here is tuned: the report only checks the bots and describes how a game plays.');
  out.push('\n## Constants\n');
  out.push(table(['Constant', 'Value'], Object.entries(r.constants).map(([k, v]) => [k, '`' + JSON.stringify(v) + '`'])));
  out.push('\n## Targets\n');
  out.push(table(['#', 'Metric', 'Target', 'Result', 'Pass'], r.targets.map((t) => [t.id, t.metric, t.target, t.result, t.pass ? 'yes' : 'NO'])));
  out.push('\n## Categories\n');
  out.push(table(['Category', 'Mean points', 'Share', 'p10', 'p50', 'p90'], r.categories.map((c) => [c.category, c.mean, `${pct(c.share)}%`, c.p10, c.p50, c.p90])));
  out.push('\n## Reveal stages\n\nStages in reveal order; the lead is seat 0 minus seat 1 on the cumulative total.\n');
  out.push(table(['Stage', 'Leader changes after it', 'Mean absolute lead after it'], r.stages.map((s) => [s.stage, `${pct(s.leaderChanges)}%`, s.meanAbsLead])));
  out.push('\n## Specials\n');
  out.push(table(['Kind', 'Used (share of player-games)', 'Mean round'], r.specials.map((s) => [s.kind, `${pct(s.used)}%`, s.meanRound])));
  out.push(`\nSpecials per player-game histogram (0, 1, 2, 3, 4+): ${r.specialHistogram.join(', ')}`);
  out.push('\n## Dice\n');
  out.push(table(['Die', 'Face', 'Rolled', 'Skipped', 'Skip rate'], r.faces.map((f) => [f.die, f.face, f.rolled, f.skipped, `${pct(f.skipRate)}%`])));
  out.push('\n## Networks and lines\n');
  out.push(`Exits in the largest network (0..12): ${r.networks.largestHistogram.join(', ')}`);
  out.push(`\nLongest rail (0..20+): ${r.networks.railHistogram.join(', ')}`);
  out.push(`\nLongest road (0..20+): ${r.networks.roadHistogram.join(', ')}`);
  out.push(`\nErrors per player (0..15+): ${r.networks.errorsHistogram.join(', ')}`);
  out.push('\n## Score distribution\n');
  const s = r.scores;
  out.push(`mean ${r1(s.mean)}, sd ${r1(s.sd)}, p10 ${s.p10}, p50 ${s.p50}, p90 ${s.p90}; decided by under 5 points: ${pct(s.closeShare)}%; exact ties: ${pct(s.tieShare)}%\n`);
  const maxc = Math.max(...s.histogram.map((h) => h.count));
  out.push('```');
  for (const h of s.histogram) out.push(`${String(h.from).padStart(4)}..${String(h.from + 4).padEnd(4)} ${String(h.count).padStart(5)} ${bar(h.count, maxc)}`);
  out.push('```');
  out.push('\n## Variants\n');
  out.push(table(['Opponent', 'Games', 'Standard win share'], r.variants.map((x) => [x.opponent, x.games, `${pct(x.standardShare)}%`])));
  return out.join('\n') + '\n';
}
