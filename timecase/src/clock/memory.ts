// The last hands each clock drew, kept across mounts: when the Clock tab is opened after the other time moved the hands, they animate from where
// they stood the last time this player looked (docs/PLAN.md 3.5). Cleared at the start of a game.
import type { Side } from '../shared/types';
import type { Hands } from '../shared/types';

const last: Partial<Record<Side, Hands>> = {};
export const rememberHands = (side: Side, h: Hands): void => { last[side] = { h: h.h, m: h.m }; };
export const recallHands = (side: Side): Hands | null => last[side] ?? null;
export const forgetHands = (): void => { delete last.past; delete last.present; };
