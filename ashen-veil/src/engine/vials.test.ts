import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { ALL_VIALS } from '../content/vials';
import { BALANCE } from './balance';
import { generateShopVials, rollVialReward } from './vials';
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

function twoEnemies(run: RunState, hp = 80): RunState {
  return {
    ...run,
    combat: mutateCombat(run.combat!, (d) => {
      const first = { ...d.enemies[0], hp, maxHp: hp, block: 0, alive: true };
      d.enemies = [first, { ...first, uid: 'e_second' }];
    }),
  };
}

function containsChoose(effects: unknown[]): boolean {
  return effects.some((e) => {
    const x = e as { kind: string; then?: unknown[]; else?: unknown[] };
    return x.kind === 'choose' || containsChoose(x.then ?? []) || containsChoose(x.else ?? []);
  });
}

describe('vial content', () => {
  it('has 15 distinct, well-formed vials', () => {
    expect(ALL_VIALS).toHaveLength(15);
    expect(new Set(ALL_VIALS.map((v) => v.id)).size).toBe(15);
    for (const v of ALL_VIALS) {
      expect(v.description.length).toBeGreaterThan(5);
      expect(v.flavor.length).toBeGreaterThan(5);
      expect(containsChoose(v.effects)).toBe(false);
      if (v.target === 'enemy') {
        expect(vialTargets(v.effects)).toBe(true);
      }
    }
    expect(ALL_VIALS.filter((v) => v.rarity === 'common')).toHaveLength(7);
    expect(ALL_VIALS.filter((v) => v.rarity === 'uncommon')).toHaveLength(5);
    expect(ALL_VIALS.filter((v) => v.rarity === 'rare')).toHaveLength(3);
  });

  it('every vial resolves in a scripted combat', () => {
    for (const v of ALL_VIALS) {
      let run = twoEnemies(withVials(inCombat(`ALL-${v.id}`), [v.id]));
      run = { ...run, combat: mutateCombat(run.combat!, (d) => void (d.player.hp = 20)) };
      const res = useVial(run, 0, v.target === 'enemy' ? 'e_second' : null);
      expect(res.error, v.id).toBeUndefined();
      expect(res.state.vials).toEqual([]);
      expect(res.state.stats.vialsUsed).toBe(1);
    }
  });

  it('effects match their descriptions', () => {
    const use = (id: string, mut?: (d: any) => void, target: string | null = null) => {
      let run = twoEnemies(withVials(inCombat(`EFF-${id}`), [id]));
      run = { ...run, combat: mutateCombat(run.combat!, (d) => void mut?.(d)) };
      const res = useVial(run, 0, target);
      expect(res.error, id).toBeUndefined();
      return { before: run.combat!, after: res.state.combat! };
    };
    expect(use('ironbark_draught').after.player.block).toBe(14);
    expect(use('quickening_phial').after.player.energy).toBe(use('quickening_phial').before.player.energy + 2);
    const seer = use('seers_drops');
    expect(seer.after.hand.length).toBe(seer.before.hand.length + 3);
    expect(use('withering_dust', undefined, 'e_second').after.enemies[1].statuses.weak).toBe(3);
    expect(use('flaying_salt', undefined, 'e_second').after.enemies[1].statuses.vulnerable).toBe(3);
    const burst = use('cinderburst_jar').after;
    for (const e of burst.enemies) {
      expect(e.hp).toBe(72);
      expect(e.statuses.burn).toBe(4);
    }
    expect(use('blightcap_extract', undefined, 'e_second').after.enemies[1].statuses.poison).toBe(6);
    expect(use('warcry_tonic').after.player.statuses.might).toBe(2);
    expect(use('thornskin_oil').after.player.statuses.riposte).toBe(4);
    const purge = use('purging_salts', (d) => {
      d.player.statuses.weak = 2;
      d.player.statuses.vulnerable = 2;
    }).after.player.statuses;
    expect(purge.weak ?? 0).toBe(0);
    expect(purge.vulnerable ?? 0).toBe(0);
    expect(purge.ward).toBe(1);
    const heart = use('heartwood_elixir').after.player;
    expect(heart.maxHp).toBe(use('heartwood_elixir').before.player.maxHp + 5);
    const storm = use('stormglass_dram');
    expect(storm.after.player.energy).toBe(storm.before.player.energy + 2);
    expect(storm.after.hand.length).toBe(storm.before.hand.length + 2);
    expect(storm.after.player.statuses.charged).toBe(1);
    const king = use('kingsbane_draught', (d) => void (d.enemies[1].block = 30), 'e_second').after.enemies[1];
    expect(king.block).toBe(0);
    expect(king.hp).toBe(52);
  });

  it('vial damage ignores Might and Vulnerable', () => {
    let run = twoEnemies(withVials(inCombat('FLAT'), ['firebrand_flask']));
    run = {
      ...run,
      combat: mutateCombat(run.combat!, (d) => {
        d.player.statuses.might = 5;
        d.enemies[1].statuses.vulnerable = 3;
      }),
    };
    const res = useVial(run, 0, 'e_second');
    expect(res.state.combat!.enemies[1].hp).toBe(62);
  });
});

/** True when some effect resolves against the chosen target (the default selector for these kinds). */
function vialTargets(effects: unknown[]): boolean {
  return effects.some((e) => {
    const x = e as { kind: string; target?: string };
    return ['damage', 'status', 'stripBlock'].includes(x.kind) && (x.target === undefined || x.target === 'target');
  });
}

describe('vial drops and shop', () => {
  const simulate = (seed: string, n: number) => {
    let run = createRun('knight', seed);
    const drops: (string | null)[] = [];
    for (let i = 0; i < n; i++) run = produce(run, (d) => void drops.push(rollVialReward(d, 'normal')));
    return { drops, run };
  };

  it('is seed-deterministic', () => {
    expect(simulate('DROP', 12).drops).toEqual(simulate('DROP', 12).drops);
  });

  it('pity guarantees a drop within 8 normal fights', () => {
    for (let i = 0; i < 60; i++) {
      const { drops } = simulate(`PITY-${i}`, 8);
      expect(drops.some((d) => d !== null), `seed ${i}`).toBe(true);
    }
  });

  it('a drop resets pity and a miss raises it', () => {
    let hit = false;
    let run = createRun('knight', 'PITY-STEP');
    for (let i = 0; i < 20 && !hit; i++) {
      const before = run.vialPity;
      let got: string | null = null;
      run = produce(run, (d) => void (got = rollVialReward(d, 'normal')));
      if (got) {
        hit = true;
        expect(run.vialPity).toBe(0);
      } else expect(run.vialPity).toBe(before + BALANCE.vials.pityStep);
    }
    expect(hit).toBe(true);
  });

  it('boss fights always drop', () => {
    for (let i = 0; i < 20; i++) {
      const run = createRun('witch', `BOSS-${i}`);
      produce(run, (d) => void expect(rollVialReward(d, 'boss')).not.toBeNull());
    }
  });

  it('shop vials are distinct and priced in range', () => {
    for (let i = 0; i < 80; i++) {
      const run = createRun('gravebound', `SV-${i}`);
      let list: ReturnType<typeof generateShopVials> = [];
      produce(run, (d) => void (list = generateShopVials(d)));
      expect(list).toHaveLength(BALANCE.vials.shopCount);
      expect(new Set(list.map((x) => x.vial)).size).toBe(list.length);
      for (const it of list) {
        const [lo, hi] = BALANCE.vials.price[ALL_VIALS.find((v) => v.id === it.vial)!.rarity];
        expect(it.price).toBeGreaterThanOrEqual(lo);
        expect(it.price).toBeLessThanOrEqual(hi);
        expect(it.sold).toBe(false);
      }
    }
  });
});
