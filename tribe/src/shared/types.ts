// The contract between the engine, the bots, the hub and the UI (docs/PLAN.md).
// The ids are fixed; the rest is written together with the engine.

/** The five crafts, in display order: boat people, weavers, cooks, storytellers, fire keepers. */
export type Role = 'r1' | 'r2' | 'r3' | 'r4' | 'r5';
export const ROLES: readonly Role[] = ['r1', 'r2', 'r3', 'r4', 'r5'];

/** A card of the deck: a person `p01`..`p60` or one of the four honey cakes `l1`..`l4`. */
export type CardId = string;
/** A job `t01`..`t20`. */
export type TaskId = string;
