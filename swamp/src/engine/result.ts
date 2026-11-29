// Final scoring and the staged reveal (docs/PLAN.md 2.6, 2.7).
import { tileOf } from '../content/tiles';
import { RULES } from '../shared/constants';
import type { BonusId, GameState, RegionScore, Result, RevealStep, Seat } from '../shared/types';
import { TERRAINS } from '../shared/types';
import { gridOf, isCosy, regionScores } from './land';

function smallestCell(r: RegionScore): [number, number] {
  let best = r.cells[0];
  for (const c of r.cells) if (c[1] < best[1] || (c[1] === best[1] && c[0] < best[0])) best = c;
  return best;
}

/** Region indexes of one land with points > 0, ascending by points, then terrain order, then smallest cell (y, then x). */
function revealOrder(regions: RegionScore[]): number[] {
  return regions.map((_r, i) => i).filter((i) => regions[i].points > 0).sort((a, b) => {
    const ra = regions[a], rb = regions[b];
    if (ra.points !== rb.points) return ra.points - rb.points;
    const ta = TERRAINS.indexOf(ra.terrain), tb = TERRAINS.indexOf(rb.terrain);
    if (ta !== tb) return ta - tb;
    const ca = smallestCell(ra), cb = smallestCell(rb);
    return ca[1] !== cb[1] ? ca[1] - cb[1] : ca[0] - cb[0];
  });
}

/** Only meaningful in `done`, but computable at any time from the lands. */
export function resultOf(s: GameState): Result {
  const grids = [gridOf(s.lands[0], tileOf), gridOf(s.lands[1], tileOf)];
  const regions: [RegionScore[], RegionScore[]] = [regionScores(grids[0]), regionScores(grids[1])];
  const regionPoints: [number, number] = [0, 1].map((i) => regions[i].reduce((a, r) => a + r.points, 0)) as [number, number];
  const on = s.options.bonuses;
  const bonuses = [0, 1].map((i) => ({
    cosy: on && isCosy(grids[i]) ? RULES.bonusCosy : 0,
    frugal: on && s.drowned[i].length === 0 ? RULES.bonusFrugal : 0,
  })) as Result['bonuses'];
  const headStart: [number, number] = s.first === 0 ? [RULES.headStart, 0] : [0, RULES.headStart];
  const totals = [0, 1].map((i) => regionPoints[i] + bonuses[i].cosy + bonuses[i].frugal + headStart[i]) as [number, number];

  // Winner and tie-breaks (2.6)
  const largest = regions.map((rs) => rs.reduce((m, r) => Math.max(m, r.size), 0));
  const wisps = regions.map((rs) => rs.reduce((a, r) => a + r.wisps, 0));
  let winner: Seat | null = null;
  let decidedBy: Result['decidedBy'] = 'score';
  if (totals[0] !== totals[1]) winner = totals[0] > totals[1] ? 0 : 1;
  else if (largest[0] !== largest[1]) { winner = largest[0] > largest[1] ? 0 : 1; decidedBy = 'region'; }
  else if (wisps[0] !== wisps[1]) { winner = wisps[0] > wisps[1] ? 0 : 1; decidedBy = 'wisps'; }
  else decidedBy = 'draw';

  // Steps (2.7)
  const running: [number, number] = [0, 0];
  const steps: RevealStep[] = [];
  running[s.first] += headStart[s.first];
  steps.push({ k: 'head', seat: s.first, points: headStart[s.first], running: [running[0], running[1]] });
  const lists: [number[], number[]] = [revealOrder(regions[0]), revealOrder(regions[1])];
  const start: Seat = regionPoints[0] === regionPoints[1] ? s.first : regionPoints[0] < regionPoints[1] ? 0 : 1;
  const seats: Seat[] = [start, (1 - start) as Seat];
  const cursor = [0, 0];
  while (cursor[0] < lists[0].length || cursor[1] < lists[1].length) {
    for (const seat of seats) {
      if (cursor[seat] >= lists[seat].length) continue;
      const region = lists[seat][cursor[seat]++];
      const points = regions[seat][region].points;
      running[seat] += points;
      steps.push({ k: 'region', seat, region, points, running: [running[0], running[1]] });
    }
  }
  for (const seat of seats) {
    for (const bonus of ['cosy', 'frugal'] as BonusId[]) {
      const points = bonuses[seat][bonus];
      if (points <= 0) continue;
      running[seat] += points;
      steps.push({ k: 'bonus', seat, bonus, points, running: [running[0], running[1]] });
    }
  }

  const minutes = s.startedAt !== null && s.finishedAt !== null ? Math.max(0, Math.ceil((s.finishedAt - s.startedAt) / 60000)) : 0;
  return { regions, regionPoints, bonuses, headStart, totals, steps, winner, decidedBy, minutes };
}
