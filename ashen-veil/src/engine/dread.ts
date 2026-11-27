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

const D = BALANCE.dread;
const pct = (scale: number) => Math.round((scale - 1) * 100);

export const DREAD_LEVELS: DreadLevelDef[] = [
  { level: 0, name: 'The Known Road', text: 'No additional hardships.' },
  { level: 1, name: 'Sharpened Fangs', text: `Elites have ${pct(D.eliteHpScale)}% more HP and start with ${D.eliteStartMight} Might.` },
  {
    level: 2,
    name: 'Lean Roads',
    text: `Common enemies have ${pct(D.normalHpScale)}% more HP. Combat gold is reduced by ${Math.round((1 - D.goldScale) * 100)}%.`,
  },
  { level: 3, name: 'Cold Hearths', text: `Resting heals ${D.restHealPercent}% instead of ${BALANCE.rest.healPercent}%. Start each run with Doubt.` },
  {
    level: 4,
    name: "Wardens' Wrath",
    text: `Bosses have ${pct(D.bossHpScale)}% more HP and start with ${D.bossStartMight} Might. A Warden's fall restores only ${D.wardenHealPercent}% of missing HP.`,
  },
  { level: 5, name: 'The Veil Entire', text: `Start with ${-D.startMaxHpDelta} less Max HP. Your belt holds one fewer vial.` },
];

export function clampDread(n: unknown): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return 0;
  return Math.min(MAX_DREAD, Math.max(0, Math.floor(n)));
}

export function dreadMods(level: number): DreadMods {
  const n = clampDread(level);
  const m: DreadMods = {
    enemyHpScale: { normal: 1, elite: 1, boss: 1 },
    enemyStart: {},
    goldScale: 1,
    restHealPercent: BALANCE.rest.healPercent,
    wardenHealPercent: BALANCE.rewards.wardenHealPercent,
    startMaxHpDelta: 0,
    startCurse: null,
    vialSlotDelta: 0,
  };
  if (n >= 1) {
    m.enemyHpScale.elite = D.eliteHpScale;
    m.enemyStart.elite = { might: D.eliteStartMight };
  }
  if (n >= 2) {
    m.enemyHpScale.normal = D.normalHpScale;
    m.goldScale = D.goldScale;
  }
  if (n >= 3) {
    m.restHealPercent = D.restHealPercent;
    m.startCurse = D.startCurse;
  }
  if (n >= 4) {
    m.enemyHpScale.boss = D.bossHpScale;
    m.enemyStart.boss = { might: D.bossStartMight };
    m.wardenHealPercent = D.wardenHealPercent;
  }
  if (n >= 5) {
    m.startMaxHpDelta = D.startMaxHpDelta;
    m.vialSlotDelta = D.vialSlotDelta;
  }
  return m;
}
