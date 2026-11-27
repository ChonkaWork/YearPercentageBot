import { describe, expect, it } from 'vitest';
import { createPersistence, KEYS, MemoryStorage } from '../state/persistence';
import { mutateCombat } from './combat/api';
import { clampDread, dreadMods } from './dread';
import {
  buyShopVial,
  canUseVial,
  claimRewardVial,
  createRun,
  discardVial,
  enterNode,
  reachableNodeIds,
  restHealAmount,
  useVial,
  vialNeedsTarget,
} from './run';
import type { RunState } from './types';

function inCombat(seed = 'VIAL'): RunState {
  const run = createRun('knight', seed);
  return enterNode(run, reachableNodeIds(run)[0]).state;
}

const withVials = (run: RunState, vials: string[]): RunState => ({ ...run, vials });

describe('vial core', () => {
  it('starts a run with one Mending Tincture and 3 slots', () => {
    const run = createRun('knight', 'START');
    expect(run.vials).toEqual(['mending_tincture']);
    expect(run.vialSlots).toBe(3);
    expect(run.dread).toBe(0);
    expect(run.stats.vialsUsed).toBe(0);
  });

  it('dread 0 is the identity', () => {
    const m = dreadMods(0);
    expect(m.goldScale).toBe(1);
    expect(m.startMaxHpDelta).toBe(0);
    expect(clampDread(99)).toBe(5);
    expect(clampDread(-1)).toBe(0);
    expect(clampDread('x')).toBe(0);
  });

  it('heals in combat', () => {
    let run = inCombat();
    run = { ...run, combat: mutateCombat(run.combat!, (d) => void (d.player.hp = 10)) };
    const res = useVial(run, 0);
    expect(res.error).toBeUndefined();
    expect(res.state.combat!.player.hp).toBe(24);
    expect(res.state.vials).toEqual([]);
    expect(res.state.stats.vialsUsed).toBe(1);
  });

  it('damages a lone enemy automatically and ends combat into the reward room', () => {
    let run = withVials(inCombat(), ['firebrand_flask']);
    run = {
      ...run,
      combat: mutateCombat(run.combat!, (d) => {
        d.enemies = d.enemies.slice(0, 1);
        d.enemies[0].hp = 5;
        d.enemies[0].block = 0;
      }),
    };
    const res = useVial(run, 0);
    expect(res.error).toBeUndefined();
    expect(res.combat!.phase).toBe('victory');
    expect(res.state.room).toBe('reward');
    expect(res.state.reward!.vial).toBeNull();
    expect(res.state.reward!.vialClaimed).toBe(false);
  });

  it('requires a target when two enemies live, then deals flat 18 to that enemy', () => {
    let run = withVials(inCombat(), ['firebrand_flask']);
    run = {
      ...run,
      combat: mutateCombat(run.combat!, (d) => {
        const first = { ...d.enemies[0], hp: 60, maxHp: 60, block: 0, alive: true };
        d.enemies = [first, { ...first, uid: 'e_second' }];
        d.player.statuses.weak = 3;
      }),
    };
    expect(vialNeedsTarget(run, 0)).toBe(true);
    const bad = useVial(run, 0);
    expect(bad.error).toBeTruthy();
    expect(bad.state).toBe(run);
    const res = useVial(run, 0, 'e_second');
    expect(res.error).toBeUndefined();
    expect(res.state.combat!.enemies[1].hp).toBe(42);
    expect(res.state.combat!.enemies[0].hp).toBe(60);
  });

  it('refuses use outside the player phase', () => {
    let run = inCombat();
    run = { ...run, combat: mutateCombat(run.combat!, (d) => void (d.phase = 'enemy')) };
    expect(useVial(run, 0).error).toBe('It is not your turn.');
  });

  it('heals outside combat; combat-only vials are refused', () => {
    let run = createRun('knight', 'OUT');
    run = { ...run, hp: 20, vials: ['mending_tincture', 'firebrand_flask'] };
    const res = useVial(run, 0);
    expect(res.error).toBeUndefined();
    expect(res.state.hp).toBe(34);
    expect(res.state.vials).toEqual(['firebrand_flask']);
    expect(res.notes!.join(' ')).toMatch(/Healed 14/);
    expect(useVial(run, 1).error).toBe('This vial can only be used in combat.');
    expect(canUseVial(run, 5)).toEqual({ ok: false, reason: 'Your belt slot is empty.' });
  });

  it('discards a vial', () => {
    const run = createRun('knight', 'DISC');
    const res = discardVial(run, 0);
    expect(res.state.vials).toEqual([]);
    expect(discardVial(res.state, 0).error).toBeTruthy();
  });

  it('claim fails with a full belt, and works with space', () => {
    let run = createRun('knight', 'CLAIM');
    run = {
      ...run,
      room: 'reward',
      vials: ['mending_tincture', 'mending_tincture', 'mending_tincture'],
      reward: {
        source: 'normal',
        gold: 0,
        goldClaimed: true,
        cards: null,
        cardResolved: true,
        relic: null,
        relicClaimed: false,
        bossRelics: null,
        bossRelicClaimed: false,
        vial: 'firebrand_flask',
        vialClaimed: false,
        notes: [],
      },
    };
    expect(claimRewardVial(run).error).toBe('Your belt is full. Use or discard a vial first.');
    const freed = discardVial(run, 0).state;
    const res = claimRewardVial(freed);
    expect(res.error).toBeUndefined();
    expect(res.state.vials).toContain('firebrand_flask');
    expect(res.state.reward!.vialClaimed).toBe(true);
  });

  it('buys a shop vial', () => {
    let run = createRun('knight', 'SHOP');
    run = {
      ...run,
      room: 'shop',
      gold: 100,
      vials: [],
      shop: { cards: [], relics: [], vials: [{ vial: 'firebrand_flask', price: 40, sold: false }], removalPrice: 60, removalUsed: false },
    };
    const res = buyShopVial(run, 0);
    expect(res.error).toBeUndefined();
    expect(res.state.gold).toBe(60);
    expect(res.state.vials).toEqual(['firebrand_flask']);
    expect(buyShopVial(res.state, 0).error).toBeTruthy();
  });

  it('rest heal still uses the baseline percent', () => {
    const run = createRun('knight', 'REST');
    expect(restHealAmount(run)).toBe(Math.ceil((run.maxHp * 30) / 100));
  });
});

describe('save migration v1 -> v2', () => {
  it('loads a hand-built v1 envelope and plays on', () => {
    const run = createRun('knight', 'MIG');
    const v1: Record<string, unknown> = JSON.parse(JSON.stringify(run));
    for (const k of ['dread', 'vials', 'vialSlots', 'vialPity']) delete v1[k];
    v1.version = 1;
    delete (v1.stats as Record<string, unknown>).vialsUsed;
    const storage = new MemoryStorage();
    storage.setItem(KEYS.run, JSON.stringify({ saveVersion: 1, savedAt: 0, data: v1 }));
    const loaded = createPersistence(storage).loadRun();
    expect(loaded).not.toBeNull();
    expect(loaded!.version).toBe(2);
    expect(loaded!.vials).toEqual([]);
    expect(loaded!.vialSlots).toBe(3);
    expect(loaded!.dread).toBe(0);
    expect(loaded!.stats.vialsUsed).toBe(0);
    const next = enterNode(loaded!, reachableNodeIds(loaded!)[0]);
    expect(next.error).toBeUndefined();
    expect(next.state.room).toBe('combat');
  });

  it('migrates shop structures', () => {
    const run = createRun('knight', 'MIG2');
    const v1: Record<string, unknown> = JSON.parse(JSON.stringify(run));
    v1.version = 1;
    v1.room = 'shop';
    v1.shop = { cards: [], relics: [], removalPrice: 60, removalUsed: false };
    const storage = new MemoryStorage();
    storage.setItem(KEYS.run, JSON.stringify({ saveVersion: 1, savedAt: 0, data: v1 }));
    const loaded = createPersistence(storage).loadRun();
    expect(loaded!.shop!.vials).toEqual([]);
  });

  it('rejects an unknown vial id', () => {
    const run = createRun('knight', 'BADV');
    const storage = new MemoryStorage();
    storage.setItem(KEYS.run, JSON.stringify({ saveVersion: 2, savedAt: 0, data: { ...run, vials: ['no_such_vial'] } }));
    expect(createPersistence(storage).loadRun()).toBeNull();
  });
});
