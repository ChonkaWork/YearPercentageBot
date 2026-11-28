// The ten quests (PLAN-V2 2.8). Pure.
import { shuffle } from '../shared/rng';
import type { Layout2, Placed2, PlaceId2, QuestId } from '../shared/types2';
import { analyze2 } from './graph';
import { slotOfPlace } from './layout';
import { longestLine } from './longest';
import { isStationKind } from './pieces';
import { TUNING2 } from './tuning';

/** The pool a game draws from (V4 may drop a quest after balancing; the pool keeps at least 7). */
export const QUEST_IDS: QuestId[] = ['express', 'nightBus', 'crossTown', 'fiveStops', 'fourSides', 'heart', 'threeTransfers',
  'ring', 'tidy', 'longBoth'];
export const QUEST_GROUP: Partial<Record<QuestId, 'A' | 'B'>> = {
  express: 'A', nightBus: 'A', crossTown: 'A', fiveStops: 'B', fourSides: 'B',
};

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const dist = (a: number, b: number): number => Math.abs((a % 7) - (b % 7)) + Math.abs(Math.floor(a / 7) - Math.floor(b / 7));

/** Progress of "two named exits in one component": attached exits and how near their components are. */
function pairProgress(layout: Layout2, pieces: Placed2[], a: PlaceId2, b: PlaceId2, only?: 'rail' | 'road'): { done: boolean; v: number } {
  const an = analyze2(layout, pieces, only ? { only } : undefined);
  const sa = slotOfPlace(layout, a), sb = slotOfPlace(layout, b);
  const ca = an.exitComp[sa], cb = an.exitComp[sb];
  if (ca >= 0 && ca === cb) return { done: true, v: 1 };
  const anchor = (slot: number, c: number): number[] => (c >= 0 ? an.comps[c].cells : [layout.exits[slot].cell]);
  let best = 12;
  for (const x of anchor(sa, ca)) for (const y of anchor(sb, cb)) best = Math.min(best, dist(x, y));
  const near = clamp(1 - best / 10, 0, 1);
  return { done: false, v: (ca >= 0 ? 0.2 : 0) + (cb >= 0 ? 0.2 : 0) + 0.5 * near };
}

export function questFulfilled(id: QuestId, layout: Layout2, pieces: Placed2[]): boolean {
  return evalQuest(id, layout, pieces).done;
}

/** In [0, 0.95] while unfulfilled, exactly 1 when fulfilled. */
export function questProgress(id: QuestId, layout: Layout2, pieces: Placed2[]): number {
  const r = evalQuest(id, layout, pieces);
  return r.done ? 1 : clamp(r.v, 0, 0.95);
}

function evalQuest(id: QuestId, layout: Layout2, pieces: Placed2[]): { done: boolean; v: number } {
  const N = TUNING2.QUEST_N;
  switch (id) {
    case 'express': return pairProgress(layout, pieces, 'platform', 'hogsmeade', 'rail');
    case 'nightBus': return pairProgress(layout, pieces, 'cauldron', 'privet', 'road');
    case 'crossTown': return pairProgress(layout, pieces, 'burrow', 'quidditch');
    case 'fiveStops': {
      const best = Math.max(0, ...analyze2(layout, pieces).comps.map((c) => c.exits.length));
      return { done: best >= N.fiveStops, v: 0.9 * best / N.fiveStops };
    }
    case 'fourSides': {
      let best = 0, done = false;
      for (const c of analyze2(layout, pieces).comps) {
        const sides = new Set(c.exits.map((s) => layout.exits[s].side)).size;
        best = Math.max(best, sides);
        if (c.exits.length >= 2 && sides === 4) done = true;
      }
      return { done, v: 0.9 * best / 4 };
    }
    case 'heart': {
      const p = pieces.find((q) => q.cell === 24);
      if (!p) return { done: false, v: 0 };
      const station = isStationKind(p.kind);
      const lit = analyze2(layout, pieces).lit.includes(24);
      return { done: station && lit, v: 0.3 + (station ? 0.3 : 0) + (lit ? 0.3 : 0) };
    }
    case 'threeTransfers': {
      const an = analyze2(layout, pieces);
      const dirty = new Set(an.loose.map((l) => l.cell));
      let clean = 0, open = 0;
      for (const p of pieces) if (isStationKind(p.kind)) (dirty.has(p.cell) ? open++ : clean++);
      return { done: clean >= N.threeTransfers, v: 0.9 * Math.min(1, (clean + 0.4 * open) / N.threeTransfers) };
    }
    case 'ring': {
      const an = analyze2(layout, pieces);
      const big = Math.max(0, ...an.comps.map((c) => c.cells.length));
      return { done: an.cycles > 0, v: 0.9 * Math.min(1, big / 8) };
    }
    case 'tidy': {
      const loose = analyze2(layout, pieces).loose.length;
      const done = pieces.length >= N.tidyPieces && loose === 0;
      return { done, v: 0.6 * Math.min(1, pieces.length / N.tidyPieces) + 0.3 * Math.max(0, 1 - loose / 6) };
    }
    case 'longBoth': {
      const a = longestLine(pieces, 'rail').length, b = longestLine(pieces, 'road').length;
      return { done: a >= N.longBoth && b >= N.longBoth, v: 0.95 * (Math.min(a, N.longBoth) + Math.min(b, N.longBoth)) / (2 * N.longBoth) };
    }
  }
}

/** Shuffle the pool and take quests in order, skipping a quest whose group (A or B) is already taken, until 3 are chosen. */
export function drawQuests(rng: () => number): [QuestId, QuestId, QuestId] {
  const out: QuestId[] = [];
  const groups = new Set<string>();
  for (const q of shuffle(rng, QUEST_IDS)) {
    const g = QUEST_GROUP[q];
    if (g && groups.has(g)) continue;
    if (g) groups.add(g);
    out.push(q);
    if (out.length === 3) break;
  }
  return out as [QuestId, QuestId, QuestId];
}
