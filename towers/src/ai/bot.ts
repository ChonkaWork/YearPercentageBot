// The two bots of «Лиса гора» (docs/PLAN.md 8). Pure: the same state, seat and level always give the same intent.
import { RULES, POWERS } from '../content/powers.ts';
import { CELLS, decodeTurn, NB, type RuleParams } from '../engine/core.ts';
import { mulberry32, posOf } from '../engine/engine.ts';
import type { BotLevel, GameState, Intent, PowerId, Seat } from '../shared/types.ts';
import { search, type SearchParams } from './search.ts';

/** Search settings per level. The node budget keeps the strong bot's worst turn near two seconds on a mid-range phone (BALANCE.md 6). */
export const BOT: Record<BotLevel, SearchParams> = {
  greedy: { depth: 1, nodes: 20000, noise: 12 },
  strong: { depth: 5, nodes: 300000, noise: 3 },
};

const CENTRE: number[] = [];
for (let c = 0; c < CELLS; c++) CENTRE.push(2 - Math.max(Math.abs((c % 5) - 2), Math.abs(Math.floor(c / 5) - 2)));

function rndFor(s: GameState, seat: Seat): () => number {
  return mulberry32((s.seed ^ Math.imul(s.seq + 1, 0x9e3779b1) ^ (seat + 1)) >>> 0);
}

function pickPower(s: GameState, level: BotLevel, rnd: () => number): PowerId {
  if (level === 'greedy') return s.offer[Math.floor(rnd() * s.offer.length)];
  const rating = (id: PowerId): number => POWERS.find((p) => p.id === id)?.rating ?? 0;
  return [...s.offer].sort((a, b) => rating(b) - rating(a) || a.localeCompare(b))[0];
}

function placeCell(s: GameState, seat: Seat, level: BotLevel, rnd: () => number): number {
  const taken = new Set([...s.witches[0], ...s.witches[1]].filter((c) => c >= 0));
  const mine = s.witches[seat].filter((c) => c >= 0);
  let best = -1, bestV = -1e9;
  for (let c = 0; c < CELLS; c++) {
    if (taken.has(c)) continue;
    let v = rnd() * (level === 'greedy' ? 30 : 8) + CENTRE[c] * 10;
    if (level === 'strong') {
      // not shoulder to shoulder with the own witch, but close to the others
      for (const m of mine) if (NB[m].includes(c)) v -= 6;
      for (const o of s.witches[seat === 0 ? 1 : 0]) if (o >= 0 && NB[o].includes(c)) v += 3;
    }
    if (v > bestV) { bestV = v; best = c; }
  }
  return best;
}

/** One legal intent for `seat` in the phases pick, setup and play (the seat must be the one to move). */
export function chooseIntent(s: GameState, seat: Seat, level: BotLevel, o: { rnd?: () => number; params?: Partial<SearchParams>; rules?: RuleParams } = {}): Intent {
  const rnd = o.rnd ?? rndFor(s, seat);
  if (s.phase === 'pick') return { t: 'pick', power: pickPower(s, level, rnd) };
  if (s.phase === 'setup') return { t: 'place', c: placeCell(s, seat, level, rnd) };
  const r = search(posOf(s), seat, { ...BOT[level], ...o.params, rules: o.rules }, rnd);
  if (r.turn === 0) return { t: 'resign' };
  return { t: 'turn', steps: decodeTurn(r.turn) };
}

export { RULES };
