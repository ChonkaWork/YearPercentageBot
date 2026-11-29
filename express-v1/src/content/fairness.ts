// Fairness criteria of PLAN 3.3. Pure bookkeeping: the games themselves are played by `sim` (content may not import the bots).
import type { PairStats } from '../shared/types';

/** One paired game: map A against map B with identical dice (one seed). */
export interface PairedGame {
  seed: number;
  /** 1 when map A won, 0 when map B won, 0.5 for a shared win. */
  a: number;
  scoreA: number;
  scoreB: number;
  looseA: number;
  looseB: number;
  skippedA: number;
  skippedB: number;
}

export interface PairedSummary extends PairStats {
  sdRatio: number;
  looseA: number;
  looseB: number;
  skippedA: number;
  skippedB: number;
}

const mean = (xs: number[]): number => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
const sd = (xs: number[]): number => {
  const m = mean(xs);
  return xs.length > 1 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) * (x - m), 0) / (xs.length - 1)) : 0;
};

export function summarisePaired(games: PairedGame[]): PairedSummary {
  const sa = games.map((x) => x.scoreA), sb = games.map((x) => x.scoreB);
  const sdA = sd(sa), sdB = sd(sb);
  return {
    games: games.length,
    winShareA: mean(games.map((x) => x.a)),
    meanA: mean(sa), meanB: mean(sb), sdA, sdB,
    sdRatio: sdB > 0 ? sdA / sdB : 1,
    looseA: mean(games.map((x) => x.looseA)), looseB: mean(games.map((x) => x.looseB)),
    skippedA: mean(games.map((x) => x.skippedA)), skippedB: mean(games.map((x) => x.skippedB)),
  };
}

export interface StageDef { stage: 1 | 2 | 3; bot: 'greedy' | 'strong'; games: number }
export const STAGES: StageDef[] = [
  { stage: 1, bot: 'greedy', games: 300 },
  { stage: 2, bot: 'strong', games: 300 },
  { stage: 3, bot: 'strong', games: 1200 },
];

/** Does a summary pass the given stage (PLAN 3.3 table)? */
export function passesStage(stage: 1 | 2 | 3, s: PairedSummary): boolean {
  const share = s.winShareA, dm = Math.abs(s.meanA - s.meanB);
  if (stage === 1) return share >= 0.44 && share <= 0.56 && dm <= 2.5;
  if (stage === 2) return share >= 0.45 && share <= 0.55;
  return share >= 0.48 && share <= 0.52 && dm <= 1.5 && s.sdRatio >= 0.85 && s.sdRatio <= 1.15
    && Math.abs(s.looseA - s.looseB) <= 1.0 && Math.abs(s.skippedA - s.skippedB) <= 0.4;
}

export function toPairStats(s: PairedSummary): PairStats {
  const r = (x: number): number => Math.round(x * 1000) / 1000;
  return { games: s.games, winShareA: r(s.winShareA), meanA: r(s.meanA), meanB: r(s.meanB), sdA: r(s.sdA), sdB: r(s.sdB) };
}
