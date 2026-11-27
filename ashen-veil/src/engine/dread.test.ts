import { describe, expect, it } from 'vitest';
import { HEROES } from '../content/heroes';
import { BALANCE } from './balance';
import { clampDread, DREAD_LEVELS, dreadMods, MAX_DREAD } from './dread';
import { createRun, enterNode, restHealAmount, updateCombat } from './run';
import type { NodeType, RunState } from './types';
import { defaultProfile, recordRunEnd } from '../state/profile';

/** Enter a first-row node forced to the given type and return the resulting run. */
function enterAs(dread: number, type: NodeType, seed = 'DREAD-T'): RunState {
  const base = structuredClone(createRun('knight', seed, [], { dread }));
  const id = Object.values(base.map.nodes).find((n) => n.row === 0)!.id;
  base.map.nodes[id].type = type;
  const res = enterNode(base, id);
  expect(res.error).toBeUndefined();
  return res.state;
}

describe('dreadMods', () => {
  it('is the identity at level 0', () => {
    const m = dreadMods(0);
    expect(m.enemyHpScale).toEqual({ normal: 1, elite: 1, boss: 1 });
    expect(m.enemyStart).toEqual({});
    expect(m.goldScale).toBe(1);
    expect(m.restHealPercent).toBe(BALANCE.rest.healPercent);
    expect(m.wardenHealPercent).toBe(BALANCE.rewards.wardenHealPercent);
    expect(m.startMaxHpDelta).toBe(0);
    expect(m.startCurse).toBeNull();
    expect(m.vialSlotDelta).toBe(0);
  });

  it('is cumulative', () => {
    const m1 = dreadMods(1);
    expect(m1.enemyHpScale.elite).toBe(1.15);
    expect(m1.enemyStart.elite).toEqual({ might: 1 });
    expect(m1.enemyHpScale.normal).toBe(1);
    const m3 = dreadMods(3);
    expect(m3.enemyHpScale.elite).toBe(1.15);
    expect(m3.enemyHpScale.normal).toBe(1.1);
    expect(m3.goldScale).toBe(0.8);
    expect(m3.restHealPercent).toBe(22);
    expect(m3.startCurse).toBe('c_doubt');
    expect(m3.enemyHpScale.boss).toBe(1);
    const m5 = dreadMods(5);
    expect(m5.enemyHpScale.boss).toBe(1.12);
    expect(m5.enemyStart.boss).toEqual({ might: 1 });
    expect(m5.wardenHealPercent).toBe(25);
    expect(m5.startMaxHpDelta).toBe(-8);
    expect(m5.vialSlotDelta).toBe(-1);
  });

  it('has a described entry per level', () => {
    expect(DREAD_LEVELS.map((d) => d.level)).toEqual([0, 1, 2, 3, 4, 5]);
    for (const d of DREAD_LEVELS) expect(d.text.length).toBeGreaterThan(5);
  });
});

describe('clampDread', () => {
  it('clamps and sanitises', () => {
    expect(clampDread(-3)).toBe(0);
    expect(clampDread(2.9)).toBe(2);
    expect(clampDread(99)).toBe(MAX_DREAD);
    expect(clampDread(NaN)).toBe(0);
    expect(clampDread('3')).toBe(0);
    expect(clampDread(undefined)).toBe(0);
  });
});

describe('dread in runs', () => {
  it('dread 5 lowers max HP, adds Doubt and removes a vial slot', () => {
    const run = createRun('knight', 'D5', [], { dread: 5 });
    expect(run.dread).toBe(5);
    expect(run.maxHp).toBe(HEROES.knight.maxHp - 8);
    expect(run.hp).toBe(run.maxHp);
    expect(run.deck.some((c) => c.id === 'c_doubt')).toBe(true);
    expect(run.vialSlots).toBe(BALANCE.vials.slots - 1);
    expect(run.vialSlots).toBe(2);
  });

  it('dread 0 leaves the run untouched', () => {
    const run = createRun('knight', 'D0');
    expect(run.maxHp).toBe(HEROES.knight.maxHp);
    expect(run.deck.some((c) => c.id === 'c_doubt')).toBe(false);
    expect(run.vialSlots).toBe(BALANCE.vials.slots);
  });

  it('elites are tougher and start with Might at dread 1', () => {
    const plain = enterAs(0, 'elite').combat!;
    const dread = enterAs(1, 'elite').combat!;
    expect(dread.kind).toBe('elite');
    const foes = dread.enemies.filter((e) => !e.isMinion);
    expect(foes.length).toBeGreaterThan(0);
    for (const e of foes) expect(e.statuses.might).toBe(1);
    expect(dread.enemies[0].maxHp).toBe(Math.round(plain.enemies[0].maxHp * 1.15));
    for (const e of plain.enemies) expect(e.statuses.might ?? 0).toBe(0);
  });

  it('common enemies are unaffected at dread 1 but scaled at dread 2', () => {
    const plain = enterAs(0, 'combat').combat!;
    expect(enterAs(1, 'combat').combat!.enemies[0].maxHp).toBe(plain.enemies[0].maxHp);
    const d2 = enterAs(2, 'combat').combat!.enemies[0].maxHp;
    expect(d2).toBeGreaterThan(plain.enemies[0].maxHp);
    expect(d2).toBeLessThanOrEqual(Math.ceil(plain.enemies[0].maxHp * 1.1) + 1);
  });

  it('combat gold is reduced at dread 2', () => {
    for (let i = 0; i < 12; i++) {
      const entered = enterAs(2, 'combat', `GOLD-${i}`);
      const won = updateCombat(entered, { ...entered.combat!, phase: 'victory' });
      expect(won.reward).not.toBeNull();
      expect(won.reward!.gold).toBeLessThanOrEqual(Math.round(BALANCE.rewards.goldNormal[1] * 0.8));
    }
  });

  it('rest healing drops at dread 3', () => {
    const a = createRun('knight', 'R', [], { dread: 0 });
    const b = createRun('knight', 'R', [], { dread: 3 });
    expect(restHealAmount(a)).toBe(Math.ceil((a.maxHp * 30) / 100));
    expect(restHealAmount(b)).toBe(Math.ceil((b.maxHp * 22) / 100));
  });
});

describe('dread unlocks (recordRunEnd)', () => {
  const win = (dread: number) => ({ ...createRun('knight', 'U', [], { dread }), room: 'victory' as const, outcome: { victory: true } });

  it('a win at the max level unlocks the next', () => {
    const res = recordRunEnd(defaultProfile(), win(0));
    expect(res.profile.maxDread.knight).toBe(1);
    const res2 = recordRunEnd(res.profile, win(1));
    expect(res2.profile.maxDread.knight).toBe(2);
  });

  it('a win below the max does not unlock', () => {
    const p = { ...defaultProfile(), maxDread: { knight: 3 } };
    expect(recordRunEnd(p, win(1)).profile.maxDread.knight).toBe(3);
  });

  it('is capped at the maximum', () => {
    const p = { ...defaultProfile(), maxDread: { knight: 5 } };
    expect(recordRunEnd(p, win(5)).profile.maxDread.knight).toBe(5);
  });

  it('a loss does not unlock', () => {
    const loss = { ...createRun('knight', 'L'), room: 'defeat' as const, outcome: { victory: false } };
    expect(recordRunEnd(defaultProfile(), loss).profile.maxDread.knight ?? 0).toBe(0);
  });
});
