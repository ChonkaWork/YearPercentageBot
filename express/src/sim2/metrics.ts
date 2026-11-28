// Aggregation of game results into the balance report and the targets of PLAN-V2 5.4 / 5.6. Pure.
import { SPECIAL_KINDS } from '../engine2';
import type { Seat } from '../shared/types';
import type { QuestId } from '../shared/types2';
import { FACE_KEYS, STAGES } from './runner';
import type { GameResult2, MatchResult2, SeatRec } from './runner';

export interface TargetRow { id: string; metric: string; target: string; result: string; pass: boolean }
export interface CategoryRow { category: string; mean: number; share: number; p10: number; p50: number; p90: number }
export interface StageRow { stage: string; leaderChanges: number; meanAbsLead: number }
export interface SpecialRow { kind: string; used: number; meanRound: number }
export interface FaceRow { die: string; face: string; rolled: number; skipped: number; skipRate: number }
export interface PickRow { kind: string; count: number; share: number }
export interface QuestRow { quest: string; inPlay: number; anyShare: number; bothShare: number; sameRoundShare: number; meanFirstRound: number }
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
  magicFaces: { face: string; gamesMany: number; gamesNone: number; diff: number }[];
  freeChoice: PickRow[];
  owlChoice: PickRow[];
  wandChoice: PickRow[];
  quests: QuestRow[];
  networks: { largestHistogram: number[]; railHistogram: number[]; roadHistogram: number[]; ribbons: { railWin: number; railTie: number; roadWin: number; roadTie: number; none: number } };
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
  { name: 'ribbons', get: (s) => s.railRibbon + s.roadRibbon },
  { name: 'castle windows', get: (s) => s.castle },
  { name: 'quests', get: (s) => s.quests },
  { name: 'loose ends (minus)', get: (s) => -s.loose },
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
  const totals = seats.map((s) => s.total);
  const ss = scoreStats(main);

  row('N1', 'Win share of seat 0 (ties half)', '48-52%', `${pct(seatWinShare(main, 0))}%`, within(seatWinShare(main, 0), 0.48, 0.52));
  row('N2', 'Mean final total', '45-75', String(r1(ss.mean)), within(ss.mean, 45, 75));
  row('N3', 'Standard deviation of final total', '7-14', String(r1(ss.sd)), within(ss.sd, 7, 14));
  row('N4', 'Games decided by fewer than 5 points', '25-50%', `${pct(ss.closeShare)}%`, within(ss.closeShare, 0.25, 0.5));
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
  const shareOf = (names: string[]): number => sum(catRows.filter((c) => names.includes(c.category)).map((c) => c.mean)) / positive;
  const sNet = shareOf(['networks']), sLine = shareOf(['longest rail', 'longest road', 'ribbons']), sCas = shareOf(['castle windows']), sQ = shareOf(['quests']);
  row('N8', 'Share of positive points: networks / lines incl. ribbons / castle / quests', '30-45% / 22-36% / 8-18% / 8-20%',
    `${pct(sNet)}% / ${pct(sLine)}% / ${pct(sCas)}% / ${pct(sQ)}%`,
    within(sNet, 0.3, 0.45) && within(sLine, 0.22, 0.36) && within(sCas, 0.08, 0.18) && within(sQ, 0.08, 0.2));
  const looseMean = mean(seats.map((s) => s.loose));
  row('N9', 'Mean loose-end penalty', '1.5-6', String(r2(looseMean)), within(looseMean, 1.5, 6));

  // reveal stages
  const leadAt = (r: GameResult2, k: number): number => r.seats[0].stages[k] - r.seats[1].stages[k];
  const stageRows: StageRow[] = STAGES.map((st, k) => ({
    stage: st,
    leaderChanges: pct(mean(main.map((r) => (k === 0 ? 0 : sign(leadAt(r, k)) !== sign(leadAt(r, k - 1)) ? 1 : 0)))) / 100,
    meanAbsLead: r1(mean(main.map((r) => Math.abs(leadAt(r, k))))),
  }));
  const netsIdx = STAGES.indexOf('networks');
  const n10 = mean(main.map((r) => {
    const s = sign(leadAt(r, netsIdx));
    if (s === 0) return 0;
    const lead: Seat = s > 0 ? 0 : 1;
    return r.winner === lead ? 0 : 1;
  }));
  row('N10', 'Leader after the networks stage is not the winner', '15-40%', `${pct(n10)}%`, within(n10, 0.15, 0.4));
  const last = STAGES.length - 1;
  const n11 = mean(main.map((r) => (sign(leadAt(r, last)) !== sign(leadAt(r, last - 1)) ? 1 : 0)));
  row('N11', 'Loose-end stage changes who is ahead or makes/breaks a tie', '3-15%', `${pct(n11)}%`, within(n11, 0.03, 0.15));

  // specials
  const spPer = mean(seats.map((s) => s.specials.length));
  row('N12', 'Specials used per player per game (mean)', '2.3-3.0', String(r2(spPer)), within(spPer, 2.3, 3.0));
  const spRows: SpecialRow[] = SPECIAL_KINDS.map((k) => {
    const rounds = seats.flatMap((s) => s.specials.filter((x) => x.kind === k).map((x) => x.round));
    return { kind: k, used: r2(rounds.length / seats.length), meanRound: r2(mean(rounds)) };
  });
  row('N13', 'Each special kind: share of player-games in which it is used', '20-75% for every kind',
    spRows.map((s) => `${s.kind} ${pct(s.used)}%`).join(', '), spRows.every((s) => within(s.used, 0.2, 0.75)));
  const firsts = seats.filter((s) => s.specials.length > 0).map((s) => Math.min(...s.specials.map((x) => x.round)));
  const spCap = Number(inp.constants.SPECIALS_PER_GAME ?? 3);
  const allByThree = mean(seats.map((s) => (s.specials.filter((x) => x.round <= 3).length >= spCap ? 1 : 0)));
  row('N14', 'Mean round of the first special; share with all specials used by round 3', '2.5-5.0; under 25%',
    `${r2(mean(firsts))}; ${pct(allByThree)}%`, within(mean(firsts), 2.5, 5.0) && allByThree < 0.25);
  const hist = [0, 0, 0, 0, 0];
  for (const s of seats) hist[Math.min(4, s.specials.length)]++;

  const vShare = (name: string): number => subjectShare(inp.variants[name] ?? []);
  const vGames = (name: string): number => (inp.variants[name] ?? []).length;
  const v = (name: string): string => `${name} ${pct(vShare(name))}%`;
  row('N15', 'Standard strong beats noSpecials / earlySpecials', '55-80% / at least 52%', `${v('noSpecials')} / ${v('earlySpecials')}`,
    within(vShare('noSpecials'), 0.55, 0.8) && vShare('earlySpecials') >= 0.52);
  const n16 = ['netOnly', 'longOnly', 'tidyOnly', 'railOnly'];
  row('N16', 'Standard strong beats netOnly, longOnly, tidyOnly, railOnly', 'at least 60% each', n16.map(v).join(', '), n16.every((x) => vShare(x) >= 0.6));
  row('N17', 'Standard strong beats castleOnly', 'at least 80%', v('castleOnly'), vShare('castleOnly') >= 0.8);
  row('N18', 'Standard strong beats noQuests', '55-80%', v('noQuests'), within(vShare('noQuests'), 0.55, 0.8));

  // dice
  const faceRows: FaceRow[] = FACE_KEYS.map((k, i) => {
    const rolled = sum(main.map((r) => r.faceRolled[i])), skipped = sum(main.map((r) => r.faceSkipped[i]));
    const [die, face] = k.split(':');
    return { die, face, rolled, skipped, skipRate: rolled ? skipped / rolled : 0 };
  });
  const skipsPer = mean(seats.map((s) => s.skipped));
  const worst = Math.max(...faceRows.map((f) => f.skipRate));
  row('N19', 'Skip rate per die face; mean dice skipped per player per game', 'under 6% for every face; at most 1.0',
    `max ${pct(worst)}%; ${r2(skipsPer)}`, worst < 0.06 && skipsPer <= 1.0);

  // magic neutrality
  const gameTotal = (r: GameResult2): number => (r.seats[0].total + r.seats[1].total) / 2;
  const diff = (key: 'wandRounds' | 'owlRounds'): { d: number; hi: number; lo: number } => {
    const many = main.filter((r) => r[key] >= 2).map(gameTotal), none = main.filter((r) => r[key] === 0).map(gameTotal);
    return { d: mean(many) - mean(none), hi: many.length, lo: none.length };
  };
  const dw = diff('wandRounds'), dow = diff('owlRounds');
  row('N20', 'Mean total with >= 2 wand faces minus with none; the same for owl', 'each within -5..+5',
    `wand ${r2(dw.d)} (${dw.hi}/${dw.lo} games); owl ${r2(dow.d)} (${dow.hi}/${dow.lo})`, Math.abs(dw.d) <= 5 && Math.abs(dow.d) <= 5);

  const magicRows = ['stS', 'stC', 'via', 'owl', 'wand'].map((f) => {
    const idx = (FACE_KEYS as readonly string[]).indexOf(`magic:${f}`);
    const cnt = (r: GameResult2): number => r.faceRolled[idx] / 2;
    const many = main.filter((r) => cnt(r) >= 2).map(gameTotal), none = main.filter((r) => cnt(r) === 0).map(gameTotal);
    return { face: f, gamesMany: many.length, gamesNone: none.length, diff: r2(mean(many) - mean(none)) };
  });
  const picks = (key: 'owlPicks' | 'wandPicks'): PickRow[] => {
    const tot: Record<string, number> = {};
    for (const r of main) for (const [k, c] of Object.entries(r[key])) tot[k] = (tot[k] ?? 0) + c;
    const total = sum(Object.values(tot));
    return Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([kind, count]) => ({ kind, count, share: total ? count / total : 0 }));
  };
  const owlRows = picks('owlPicks'), wandRows = picks('wandPicks');
  const fp = [sum(main.map((r) => r.freePicks[0])), sum(main.map((r) => r.freePicks[1]))];
  const railShare = fp[0] / Math.max(1, fp[0] + fp[1]);
  const freeRows: PickRow[] = [{ kind: 'rail', count: fp[0], share: railShare }, { kind: 'road', count: fp[1], share: 1 - railShare }];
  const topWand = wandRows[0]?.share ?? 0, topOwl = owlRows[0]?.share ?? 0;
  row('N21', 'Largest share of one kind: wand picks; owl picks; rail share of free-die picks', 'at most 50%; at most 60%; 35-65%',
    `${pct(topWand)}%; ${pct(topOwl)}%; ${pct(railShare)}%`, topWand <= 0.5 && topOwl <= 0.6 && within(railShare, 0.35, 0.65));

  // quests
  const questIds = Array.from(new Set(main.flatMap((r) => r.quests))).sort() as QuestId[];
  const questRows: QuestRow[] = questIds.map((q) => {
    const g = main.filter((r) => r.quests.includes(q));
    const idx = (r: GameResult2): number => r.quests.indexOf(q);
    const any = g.filter((r) => r.seats.some((s) => s.questRounds[idx(r)] !== null));
    const both = g.filter((r) => r.seats.every((s) => s.questRounds[idx(r)] !== null));
    const same = both.filter((r) => r.seats[0].questRounds[idx(r)] === r.seats[1].questRounds[idx(r)]);
    const firsts = any.map((r) => Math.min(...r.seats.map((s) => s.questRounds[idx(r)]).filter((x): x is number => x !== null)));
    return {
      quest: q, inPlay: g.length, anyShare: g.length ? any.length / g.length : 0, bothShare: g.length ? both.length / g.length : 0,
      sameRoundShare: both.length ? same.length / both.length : 0, meanFirstRound: r2(mean(firsts)),
    };
  });
  const badAny = questRows.filter((q) => q.inPlay >= 30 && !within(q.anyShare, 0.25, 0.9));
  row('N22', 'Each quest: share of games in which at least one player fulfils it', '25-90%',
    questRows.map((q) => `${q.quest} ${pct(q.anyShare)}%`).join(', '), badAny.length === 0);
  const badSame = questRows.filter((q) => q.inPlay >= 30 && q.sameRoundShare >= 0.6);
  row('N23', 'Each quest: both fulfil in the same round, among games where both fulfilled it', 'under 60%',
    questRows.map((q) => `${q.quest} ${pct(q.sameRoundShare)}%`).join(', '), badSame.length === 0);

  // networks and lines
  const meanLargest = mean(seats.map((s) => s.largestExits));
  const allTen = mean(seats.map((s) => (s.largestExits >= 10 ? 1 : 0)));
  const meanNets = mean(seats.map((s) => s.scoringNets));
  row('N24', 'Exits in the largest network (mean); share with all 10 exits in one network; mean scoring networks', '5.5-8.0; under 8%; 1.2-2.2',
    `${r2(meanLargest)}; ${pct(allTen)}%; ${r2(meanNets)}`, within(meanLargest, 5.5, 8.0) && allTen < 0.08 && within(meanNets, 1.2, 2.2));
  const lh = (key: 'railLen' | 'roadLen'): number[] => {
    const h = new Array(16).fill(0);
    for (const s of seats) h[Math.min(15, s[key])]++;
    return h;
  };
  const meanRail = mean(seats.map((s) => s.railLen)), meanRoad = mean(seats.map((s) => s.roadLen));
  const rib = { railWin: 0, railTie: 0, roadWin: 0, roadTie: 0, none: 0 };
  for (const r of main) {
    const [a, b] = r.seats;
    if (a.railRibbon === 0 && b.railRibbon === 0) rib.none++;
    else if (a.railRibbon === b.railRibbon) rib.railTie++;
    else rib.railWin++;
    if (a.roadRibbon === 0 && b.roadRibbon === 0) rib.none++;
    else if (a.roadRibbon === b.roadRibbon) rib.roadTie++;
    else rib.roadWin++;
  }
  const tieShare = (rib.railTie + rib.roadTie) / Math.max(1, rib.railTie + rib.roadTie + rib.railWin + rib.roadWin);
  row('N25', 'Mean longest rail; mean longest road; share of ribbons that are ties', '6-10; 6-10; under 25%',
    `${r2(meanRail)}; ${r2(meanRoad)}; ${pct(tieShare)}%`, within(meanRail, 6, 10) && within(meanRoad, 6, 10) && tieShare < 0.25);
  const meanLit = mean(seats.map((s) => s.lit)), fullCastle = mean(seats.map((s) => (s.lit === 9 ? 1 : 0)));
  row('N26', 'Mean lit windows; share with a full castle', '5-8; 10-45%', `${r2(meanLit)}; ${pct(fullCastle)}%`, within(meanLit, 5, 8) && within(fullCastle, 0.1, 0.45));
  row('N27', 'Mean empty cells at game end', 'information', String(r2(mean(seats.map((s) => s.empty)))), true);

  const variants: VariantRow[] = [
    { opponent: 'greedy', games: inp.vsGreedy.length, standardShare: sg },
    ...Object.keys(inp.variants).map((name) => ({ opponent: name, games: vGames(name), standardShare: vShare(name) })),
  ];
  return {
    generated: inp.generated, commit: inp.commit, games: n, noise: inp.noise, beam: inp.beam, constants: inp.constants, targets,
    magicFaces: magicRows, categories: catRows, stages: stageRows, specials: spRows, specialHistogram: hist, faces: faceRows, freeChoice: freeRows,
    owlChoice: owlRows, wandChoice: wandRows, quests: questRows,
    networks: { largestHistogram: histOf(seats.map((s) => s.largestExits), 11), railHistogram: lh('railLen'), roadHistogram: lh('roadLen'), ribbons: rib },
    scores: ss, variants,
    extra: { totalMean: r2(mean(totals)), botMsPerTurn: 0 },
  };
}

const histOf = (xs: number[], size: number): number[] => {
  const h = new Array(size).fill(0);
  for (const x of xs) h[Math.min(size - 1, x)]++;
  return h;
};

const bar = (x: number, max: number): string => '#'.repeat(Math.round((x / Math.max(1, max)) * 40));
const table = (head: string[], rows: (string | number)[][]): string =>
  [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

export function renderMarkdown(r: Report2): string {
  const out: string[] = [];
  out.push('# Balance report: Нічний рейс');
  out.push(`Generated: ${r.generated}  commit: ${r.commit}  games: ${r.games}  bot: strong (BEAM2 ${r.beam}, noise ${r.noise})`);
  out.push('\nGenerated by `npm run sim2`; never hand-edited.');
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
  const picks = (title: string, rows: { kind: string; count: number; share: number }[]): void => {
    out.push(`\n${title}\n`);
    out.push(table(['Kind', 'Picks', 'Share'], rows.map((p) => [p.kind, p.count, `${pct(p.share)}%`])));
  };
  out.push('\nMagic face power: mean total (both seats) in games with at least 2 of the face minus games with none of it. Information; N20 judges wand and owl.\n');
  out.push(table(['Face', 'Games with >= 2', 'Games with none', 'Mean total difference'], r.magicFaces.map((m) => [m.face, m.gamesMany, m.gamesNone, m.diff])));
  picks('Free die: net chosen', r.freeChoice);
  picks('Owl: piece chosen', r.owlChoice);
  picks('Wand: piece chosen', r.wandChoice);
  out.push('\n## Quests\n');
  out.push(table(['Quest', 'In play', 'Fulfilled by >=1', 'By both', 'Same round (of both)', 'Mean round of first'],
    r.quests.map((q) => [q.quest, q.inPlay, `${pct(q.anyShare)}%`, `${pct(q.bothShare)}%`, `${pct(q.sameRoundShare)}%`, q.meanFirstRound])));
  out.push('\n## Networks and lines\n');
  out.push(`Exits in the largest network (0..10): ${r.networks.largestHistogram.join(', ')}`);
  out.push(`\nLongest rail (0..15+): ${r.networks.railHistogram.join(', ')}`);
  out.push(`\nLongest road (0..15+): ${r.networks.roadHistogram.join(', ')}`);
  const rb = r.networks.ribbons;
  out.push(`\nRibbons per game and net: rail won ${rb.railWin}, rail tied ${rb.railTie}, road won ${rb.roadWin}, road tied ${rb.roadTie}, none ${rb.none}`);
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
