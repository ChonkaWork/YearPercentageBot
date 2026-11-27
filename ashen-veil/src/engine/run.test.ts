import { describe, expect, it } from 'vitest';
import { ALL_CARDS } from '../content/cards';
import { ALL_ENEMIES, ENCOUNTERS } from '../content/enemies';
import { ALL_EVENTS } from '../content/events';
import { HEROES } from '../content/heroes';
import { ALL_RELICS } from '../content/relics';
import { mutateCombat, playCard } from './combat/api';
import { describeCardText } from './describe';
import {
  buyRemoval,
  buyShopCard,
  chooseBossRelic,
  chooseEventOption,
  chooseRewardCard,
  claimRewardGold,
  createRun,
  debugJumpToBoss,
  enterNode,
  leaveReward,
  leaveRoom,
  reachableNodeIds,
  resolveDeckAction,
  restHeal,
  restUpgrade,
  startEventCombat,
  updateCombat,
} from './run';
import type { RunState } from './types';

const findNodeOfType = (run: RunState, type: string) => {
  const nodes = Object.values(run.map.nodes);
  const target = nodes.find((n) => n.type === type && n.row > 0 && n.row < run.map.wardenRow)!;
  const parent = nodes.find((n) => n.next.includes(target.id))!;
  return { target, parent };
};

function placeBefore(run: RunState, type: string): { run: RunState; target: string } {
  const { target, parent } = findNodeOfType(run, type);
  return { run: { ...run, currentNodeId: parent.id, visited: [parent.id], room: 'map' }, target: target.id };
}

function winCombat(run: RunState): RunState {
  const killAll = mutateCombat(run.combat!, (d) => {
    for (const e of d.enemies) e.hp = 1;
    d.player.energy = 99;
    d.hand.push({ uid: 'kill', id: 'k_iron_cleave', upgraded: true });
  });
  const res = playCard(killAll, 'kill');
  expect(res.error).toBeUndefined();
  return updateCombat(run, res.state);
}

describe('content integrity', () => {
  it('has at least 65 playable cards and 20 relics', () => {
    const playable = ALL_CARDS.filter((c) => c.pool !== 'curse' && c.pool !== 'status');
    expect(playable.length).toBeGreaterThanOrEqual(65);
    expect(ALL_RELICS.length).toBeGreaterThanOrEqual(20);
    expect(ALL_EVENTS.length).toBeGreaterThanOrEqual(10);
    expect(ALL_ENEMIES.filter((e) => e.kind === 'boss').length).toBeGreaterThanOrEqual(3);
  });

  it('every card produces a description without placeholders', () => {
    for (const c of ALL_CARDS) {
      for (const upgraded of [false, true]) {
        if (upgraded && !c.upgraded) continue;
        const text = describeCardText({ id: c.id, upgraded });
        expect(text.length, c.id).toBeGreaterThan(3);
        expect(text, c.id).not.toMatch(/undefined|NaN|\[object/);
      }
    }
  });

  it('describes key mechanics accurately', () => {
    expect(describeCardText({ id: 'w_ash_strike', upgraded: false })).toBe(
      'Deal 7 damage. If the target has Burn, deal 4 additional damage.',
    );
    expect(describeCardText({ id: 'g_soul_harvest', upgraded: false })).toBe('Deal 13 damage. If this kills the target, heal 3 HP.');
    expect(describeCardText({ id: 'w_ember_engine', upgraded: false })).toBe('At the start of your turn, gain 1 Energy.');
    expect(describeCardText({ id: 'k_ashen_whirl', upgraded: false })).toBe('Deal 6 damage to ALL enemies X times.');
    expect(describeCardText({ id: 'k_impervious_vow', upgraded: false })).toBe('Gain 28 Block. Exhaust.');
    expect(describeCardText({ id: 'g_crimson_eclipse', upgraded: false })).toBe(
      'Deal 5 damage to ALL enemies, plus 2 for each HP you lost this turn.',
    );
    expect(describeCardText({ id: 'n_forbidden_edge', upgraded: false })).toBe('Deal 15 damage. Add an Ashfall to your discard pile.');
  });

  it('upgrades are strictly different from base cards', () => {
    for (const c of ALL_CARDS) {
      if (!c.upgraded) continue;
      expect(JSON.stringify(c.upgraded), c.id).not.toBe(JSON.stringify(c.base));
    }
  });

  it('every hero has a 10-card starting deck and a starting relic', () => {
    for (const h of Object.values(HEROES)) {
      expect(h.startingDeck).toHaveLength(10);
      expect(ALL_RELICS.some((r) => r.id === h.startingRelic)).toBe(true);
      expect(h.maxHp).toBeGreaterThanOrEqual(70);
      expect(h.maxHp).toBeLessThanOrEqual(80);
    }
  });

  it('every encounter references existing enemies and every enemy move exists', () => {
    for (const enc of ENCOUNTERS) for (const id of enc.enemies) expect(ALL_ENEMIES.some((e) => e.id === id), id).toBe(true);
    for (const e of ALL_ENEMIES) {
      if (e.onHalfHp) expect(e.moves[e.onHalfHp.move], e.id).toBeTruthy();
    }
  });
});

describe('map and navigation', () => {
  it('generates a connected branching map with two bosses', () => {
    const run = createRun('knight', 'MAPTEST');
    const nodes = Object.values(run.map.nodes);
    expect(nodes.filter((n) => n.type === 'boss')).toHaveLength(2);
    expect(nodes.filter((n) => n.row === 0).length).toBeGreaterThanOrEqual(2);
    // every non-boss node leads somewhere; every node except row 0 has a parent
    for (const n of nodes) {
      if (n.row !== run.map.finalRow) expect(n.next.length, n.id).toBeGreaterThan(0);
      if (n.row !== 0) expect(nodes.some((p) => p.next.includes(n.id)), n.id).toBe(true);
    }
    expect(run.map.finalRow + 1).toBeGreaterThanOrEqual(12);
    expect(run.map.finalRow + 1).toBeLessThanOrEqual(16);
  });

  it('is deterministic for a seed', () => {
    const a = createRun('witch', 'SAME');
    const b = createRun('witch', 'SAME');
    expect(a.map).toEqual(b.map);
    expect(a.bosses).toEqual(b.bosses);
  });

  it('only allows reachable nodes', () => {
    const run = createRun('knight', 'NAV');
    const start = reachableNodeIds(run);
    const far = Object.values(run.map.nodes).find((n) => n.row === 5)!;
    expect(enterNode(run, far.id).error).toBeTruthy();
    const ok = enterNode(run, start[0]);
    expect(ok.error).toBeUndefined();
    expect(ok.state.room).toBe('combat');
    expect(enterNode(ok.state, start[0]).error).toBeTruthy();
  });
});

describe('rewards', () => {
  it('awards gold and a card choice after a normal combat', () => {
    let run = createRun('knight', 'REWARD');
    run = enterNode(run, reachableNodeIds(run)[0]).state;
    run = winCombat(run);
    expect(run.room).toBe('reward');
    expect(run.reward!.cards).toHaveLength(3);
    const gold = run.gold;
    run = claimRewardGold(run).state;
    expect(run.gold).toBe(gold + run.reward!.gold);
    expect(claimRewardGold(run).error).toBeTruthy();
    const deck = run.deck.length;
    run = chooseRewardCard(run, 1).state;
    expect(run.deck).toHaveLength(deck + 1);
    expect(chooseRewardCard(run, 0).error).toBeTruthy();
    run = leaveReward(run).state;
    expect(run.room).toBe('map');
  });

  it('elite fights also award a relic, claimed automatically on leave', () => {
    let { run, target } = placeBefore(createRun('witch', 'ELITE'), 'elite');
    run = enterNode(run, target).state;
    expect(run.combat!.kind).toBe('elite');
    run = winCombat(run);
    expect(run.reward!.relic).toBeTruthy();
    const relics = run.relics.length;
    run = leaveReward(run).state;
    expect(run.relics.length).toBe(relics + 1);
  });

  it('warden victory offers boss relics; final boss ends the run in victory', () => {
    let run = debugJumpToBoss(createRun('knight', 'BOSS'), 'warden');
    run = enterNode(run, reachableNodeIds(run)[0]).state;
    expect(run.combat!.kind).toBe('boss');
    run = winCombat(run);
    expect(run.reward!.bossRelics!.length).toBe(3);
    run = chooseBossRelic(run, 0).state;
    expect(run.relics.some((r) => ALL_RELICS.find((x) => x.id === r)!.rarity === 'boss')).toBe(true);
    run = debugJumpToBoss(leaveReward(run).state, 'final');
    run = enterNode(run, reachableNodeIds(run)[0]).state;
    run = winCombat(run);
    expect(run.room).toBe('victory');
    expect(run.outcome?.victory).toBe(true);
  });

  it('defeat ends the run', () => {
    let run = createRun('knight', 'DEFEAT');
    run = enterNode(run, reachableNodeIds(run)[0]).state;
    const dead = mutateCombat(run.combat!, (d) => {
      d.player.hp = 0;
      d.phase = 'defeat';
    });
    run = updateCombat(run, dead);
    expect(run.room).toBe('defeat');
    expect(run.outcome?.victory).toBe(false);
  });
});

describe('event combat', () => {
  it('the Unburied Duelist fight awards its unique relic', () => {
    let { run, target } = placeBefore(createRun('knight', 'DUEL'), 'event');
    run = { ...enterNode(run, target).state };
    run = { ...run, event: { id: 'unburied_duelist', phase: 'choose', result: [], pendingCombat: null, cardChoice: null } };
    run = chooseEventOption(run, 0).state;
    expect(run.event!.pendingCombat?.encounter).toBe('duelist');
    expect(leaveRoom(run).error).toBeTruthy();
    run = startEventCombat(run).state;
    expect(run.room).toBe('combat');
    run = winCombat(run);
    expect(run.reward!.relic).toBe('duelist_favor');
    run = leaveReward(run).state;
    expect(run.relics).toContain('duelist_favor');
  });
});

describe('shop, rest and events', () => {
  it('buys cards only with enough gold and removes cards for a price', () => {
    let { run, target } = placeBefore(createRun('knight', 'SHOP'), 'shop');
    run = enterNode(run, target).state;
    expect(run.room).toBe('shop');
    const poor = { ...run, gold: 0 };
    expect(buyShopCard(poor, 0).error).toMatch(/gold/i);
    run = { ...run, gold: 999 };
    const price = run.shop!.cards[0].price;
    const bought = buyShopCard(run, 0).state;
    expect(bought.gold).toBe(999 - price);
    expect(bought.deck.length).toBe(run.deck.length + 1);
    expect(buyShopCard(bought, 0).error).toBeTruthy();

    const removing = buyRemoval(bought).state;
    expect(removing.deckAction?.action).toBe('remove');
    const victim = removing.deck[0].uid;
    const after = resolveDeckAction(removing, [victim]).state;
    expect(after.deck.some((c) => c.uid === victim)).toBe(false);
    expect(after.gold).toBe(bought.gold - bought.shop!.removalPrice);
    expect(after.shop!.removalUsed).toBe(true);
    expect(after.removalCost).toBeGreaterThan(bought.removalCost);
  });

  it('rest heals or upgrades, but not both', () => {
    let { run, target } = placeBefore(createRun('knight', 'REST'), 'rest');
    run = enterNode({ ...run, hp: 30 }, target).state;
    expect(run.room).toBe('rest');
    const healed = restHeal(run).state;
    expect(healed.hp).toBe(30 + Math.ceil(80 * 0.3));
    expect(restUpgrade(healed).error).toBeTruthy();
    const upgrading = restUpgrade(run).state;
    const card = upgrading.deck[0];
    const upgraded = resolveDeckAction(upgrading, [card.uid]).state;
    expect(upgraded.deck.find((c) => c.uid === card.uid)!.upgraded).toBe(true);
    expect(upgraded.restUsed).toBe(true);
    expect(leaveRoom(upgraded).state.room).toBe('map');
  });

  it('event choices change the run state and respect requirements', () => {
    let { run, target } = placeBefore(createRun('knight', 'EVENT'), 'event');
    run = enterNode(run, target).state;
    expect(run.room).toBe('event');
    const before = JSON.stringify({ hp: run.hp, gold: run.gold, deck: run.deck.length, relics: run.relics.length, maxHp: run.maxHp });
    // pick the first choice whose requirements are met
    let res = chooseEventOption(run, 0);
    if (res.error) res = chooseEventOption(run, 1);
    expect(res.error).toBeUndefined();
    let after = res.state;
    if (after.deckAction) after = resolveDeckAction(after, [after.deck[0].uid]).state;
    expect(after.event!.phase).toBe('result');
    const changed = JSON.stringify({ hp: after.hp, gold: after.gold, deck: after.deck.length, relics: after.relics.length, maxHp: after.maxHp });
    const isPendingChoice = !!after.event!.cardChoice || !!after.event!.pendingCombat;
    expect(changed !== before || isPendingChoice || after.deck.some((c, i) => c.upgraded !== run.deck[i]?.upgraded)).toBe(true);
    const broke = { ...run, gold: 0 };
    const goldChoice = ALL_EVENTS.find((e) => e.id === run.event!.id)!.choices.findIndex((c) => (c.requires?.gold ?? 0) > 0);
    if (goldChoice >= 0) expect(chooseEventOption(broke, goldChoice).error).toMatch(/gold/i);
  });

  it("Alchemist's Cart paid choices need a free belt slot", () => {
    const base = createRun('knight', 'CART');
    const run = { ...base, gold: 200, hp: 50, event: { id: 'alchemists_cart', phase: 'choose' as const, result: [], pendingCombat: null, cardChoice: null }, room: 'event' as const };
    const ok = chooseEventOption({ ...run, vials: [] }, 0);
    expect(ok.error).toBeUndefined();
    expect(ok.state.vials.length).toBe(1);
    const full = { ...run, vials: Array.from({ length: run.vialSlots }, () => 'mending_tincture') };
    expect(chooseEventOption(full, 0).error).toMatch(/free belt slot/i);
    expect(chooseEventOption(full, 1).error).toMatch(/free belt slot/i);
    expect(chooseEventOption(full, 2).error).toBeUndefined();
  });
});
