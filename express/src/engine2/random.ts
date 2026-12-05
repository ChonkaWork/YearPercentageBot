// Legal uniformly random play (PLAN-V2 4.3 `randomRound2`). Lives outside testkit.ts so production code (the dev session)
// does not import vitest.
import { hash32, mulberry32 } from '../shared/rng';
import type { Seat } from '../shared/types';
import type { Action2, DieIndex, Game2State, Intent2 } from '../shared/types2';
import { applyIntent2 } from './game';
import { kindsForDie2, legalActions2, legalSpecials2 } from './legal';

/**
 * Legal uniformly random play for the current phase: every intent is legal when applied in order to `g` for `seat`.
 * `place`: dice acts in a random order (an expansion die only with probability 1/2), a special with probability 0.3 when allowed (at a random point), then `done`. `sealed`: `ready`.
 * Deterministic for one state (seeded from the game seed, round, seat and the actions already pending).
 */
export function randomRound2(g: Game2State, seat: Seat): Intent2[] {
  if (g.phase === 'sealed') return g.players[seat].ready ? [] : [{ t: 'ready' }];
  if (g.phase !== 'place' || g.players[seat].done) return [];
  const rng = mulberry32(hash32(g.seed, g.round, seat, g.players[seat].pending.length, 41));
  const out: Intent2[] = [];
  let cur = g;
  const play = (a: Action2): void => {
    const intent: Intent2 = { t: 'act', action: a };
    const r = applyIntent2(cur, seat, intent);
    if (!r.ok) throw new Error(`randomRound2 produced an illegal action: ${r.error}`);
    cur = r.state;
    out.push(intent);
  };
  let wantSpecial = rng() < 0.3;
  // expansion dice are optional: each one is drawn with probability 1/2
  const wanted = new Set<DieIndex>([0, 1, 2, 3]);
  for (const d of [4, 5, 6, 7] as const) if (kindsForDie2(g.dice, d).length > 0 && rng() < 0.5) wanted.add(d);
  for (;;) {
    if (wantSpecial && rng() < 0.4) {
      const sp = legalSpecials2(cur, seat);
      if (sp.length > 0) { play(sp[Math.floor(rng() * sp.length)]); wantSpecial = false; continue; }
    }
    const pools = ([0, 1, 2, 3, 4, 5, 6, 7] as const).filter((d) => wanted.has(d)).map((d) => legalActions2(cur, seat, d)).filter((a) => a.length > 0);
    if (pools.length === 0) {
      // dice are exhausted; a wanted special is placed last (it may open new moves, so keep looping)
      const sp = wantSpecial ? legalSpecials2(cur, seat) : [];
      if (sp.length === 0) break;
      play(sp[Math.floor(rng() * sp.length)]);
      wantSpecial = false;
      continue;
    }
    const pool = pools[Math.floor(rng() * pools.length)];
    play(pool[Math.floor(rng() * pool.length)]);
  }
  out.push({ t: 'done' });
  return out;
}
