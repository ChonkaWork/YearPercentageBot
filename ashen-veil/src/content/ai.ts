import type { EnemyAIContext } from '../engine/types';

/** Reusable enemy AI patterns. All randomness flows through ctx.rng (the seeded combat stream). */
export type AIFn = (ctx: EnemyAIContext) => string;

/** Repeat a fixed sequence of moves. */
export function cycle(moves: string[]): AIFn {
  return (ctx) => moves[ctx.moveCount % moves.length];
}

/** Opening move(s), then another pattern. */
export function opening(first: string[], then: AIFn): AIFn {
  return (ctx) => (ctx.moveCount < first.length ? first[ctx.moveCount] : then({ ...ctx, moveCount: ctx.moveCount - first.length }));
}

export interface WeightedMove {
  move: string;
  weight: number;
}

/**
 * Weighted random choice that never uses the same move more than `maxRepeat` times in a row.
 */
export function weighted(entries: WeightedMove[], maxRepeat = 2): AIFn {
  return (ctx) => {
    const recent = ctx.history.slice(-maxRepeat);
    const blocked = recent.length === maxRepeat && recent.every((m) => m === recent[0]) ? recent[0] : null;
    const allowed = entries.filter((e) => e.move !== blocked && e.weight > 0);
    const pool = allowed.length > 0 ? allowed : entries;
    const total = pool.reduce((s, e) => s + e.weight, 0);
    let roll = ctx.rng() * total;
    for (const e of pool) {
      roll -= e.weight;
      if (roll < 0) return e.move;
    }
    return pool[pool.length - 1].move;
  };
}

/** Shuffle-bag: each move once per cycle in random order, never the same move twice in a row. */
export function bag(moves: string[]): AIFn {
  return (ctx) => {
    const cyclePos = ctx.history.length % moves.length;
    const usedThisCycle = cyclePos === 0 ? [] : ctx.history.slice(-cyclePos);
    const last = ctx.history[ctx.history.length - 1];
    let remaining = moves.filter((m) => !usedThisCycle.includes(m));
    if (remaining.length > 1) remaining = remaining.filter((m) => m !== last);
    if (remaining.length === 0) remaining = moves;
    return remaining[Math.floor(ctx.rng() * remaining.length)];
  };
}
