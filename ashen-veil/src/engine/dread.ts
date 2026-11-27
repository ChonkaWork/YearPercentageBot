/**
 * Dread levels: opt-in difficulty modifiers. Level 0 is the identity.
 */
import { BALANCE } from './balance';
import type { CombatKind, StatusMap } from './types';

export const MAX_DREAD = BALANCE.dread.max;

export interface DreadMods {
  enemyHpScale: Record<CombatKind, number>;
  enemyStart: Partial<Record<CombatKind, StatusMap>>;
  goldScale: number;
  restHealPercent: number;
  wardenHealPercent: number;
  startMaxHpDelta: number;
  startCurse: string | null;
  vialSlotDelta: number;
}

export interface DreadLevelDef {
  level: number;
  name: string;
  text: string;
}

export const DREAD_LEVELS: DreadLevelDef[] = [{ level: 0, name: 'The Known Road', text: 'No additional hardships.' }];

export function clampDread(n: unknown): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return 0;
  return Math.min(MAX_DREAD, Math.max(0, Math.floor(n)));
}

export function dreadMods(_level: number): DreadMods {
  return {
    enemyHpScale: { normal: 1, elite: 1, boss: 1 },
    enemyStart: {},
    goldScale: 1,
    restHealPercent: BALANCE.rest.healPercent,
    wardenHealPercent: BALANCE.rewards.wardenHealPercent,
    startMaxHpDelta: 0,
    startCurse: null,
    vialSlotDelta: 0,
  };
}
