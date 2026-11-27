/**
 * Run-level state machine: map navigation, rooms, rewards, shops, rest sites,
 * events, treasure, deck editing and combat integration.
 * Every exported action takes an immutable RunState and returns a new one.
 */
import { produce } from 'immer';
import { getCardDef, rewardableCards } from '../content/cards';
import { encountersInPool, getEncounter } from '../content/enemies';
import { ALL_EVENTS, getEventDef } from '../content/events';
import { HEROES } from '../content/heroes';
import { getRelicDef } from '../content/relics';
import { getVialDef } from '../content/vials';
import type { BackdropId } from '../content/artIds';
import { BALANCE } from './balance';
import { createCombat, useItem } from './combat/api';
import { clampDread, dreadMods } from './dread';
import { generateMap } from './map';
import { gainVial, generateShopVials, randomVial, rollVialReward } from './vials';
import { chance, deriveSeed, hashSeed, nextFloat, pick, randInt, sample } from './rng';
import {
  generateCardChoices,
  goldRoll,
  markRelicSeen,
  newCardInstance,
  randomCurse,
  randomHeroCard,
  randomNeutralCard,
  randomRelic,
  rollRarity,
  rollRelicRarity,
} from './rewards';
import type {
  CardInstance,
  CombatKind,
  DeckAction,
  EncounterPool,
  EventChoiceReq,
  HeroId,
  MapNode,
  RunEffect,
  RunState,
  ShopState,
  UnlockReq,
} from './types';
import type { CombatState } from './types';

export const RUN_VERSION = 2;

export interface RunActionResult {
  state: RunState;
  error?: string;
}

const ok = (state: RunState): RunActionResult => ({ state });
const fail = (state: RunState, error: string): RunActionResult => ({ state, error });

// ---------------------------------------------------------------------------
// Creation
// ---------------------------------------------------------------------------

export function createRun(heroId: HeroId, seed: string, unlocks: UnlockReq[] = [], opts: { dread?: number } = {}): RunState {
  const hero = HEROES[heroId];
  const dread = clampDread(opts.dread);
  const mods = dreadMods(dread);
  const startMaxHp = Math.max(1, hero.maxHp + mods.startMaxHpDelta);
  const holder = { rng: hashSeed(`${seed}:${heroId}`) };
  const map = generateMap(holder);
  const wardens = encountersInPool('warden').map((e) => e.id);
  const run: RunState = {
    version: RUN_VERSION,
    seed,
    heroId,
    hp: startMaxHp,
    maxHp: startMaxHp,
    gold: BALANCE.run.startingGold,
    deck: [],
    relics: [hero.startingRelic],
    dread,
    vials: [BALANCE.vials.starter],
    vialSlots: Math.max(1, BALANCE.vials.slots + mods.vialSlotDelta),
    vialPity: 0,
    relicFlags: {},
    map,
    currentNodeId: null,
    visited: [],
    bosses: { warden: pick(holder, wardens), final: encountersInPool('final')[0].id },
    rng: holder.rng,
    uidSeq: 0,
    room: 'map',
    combat: null,
    reward: null,
    shop: null,
    event: null,
    treasure: null,
    restUsed: false,
    deckAction: null,
    recentEncounters: [],
    combatsInAct: 0,
    removalCost: BALANCE.shop.removalBase,
    rareOffset: 0,
    stats: {
      floorsCleared: 0,
      enemiesKilled: 0,
      elitesKilled: 0,
      bossesKilled: 0,
      damageDealt: 0,
      damageTaken: 0,
      maxHit: 0,
      cardsPlayed: 0,
      goldEarned: 0,
      goldSpent: 0,
      cardsAdded: 0,
      cardsRemoved: 0,
      cardsUpgraded: 0,
      turns: 0,
      healed: 0,
      vialsUsed: 0,
    },
    seenCards: [],
    seenRelics: [hero.startingRelic],
    startedAt: Date.now(),
    outcome: null,
    seenEvents: [],
    bossesDefeated: [],
    unlocks: [...unlocks],
    combatRelicOverride: null,
  };
  for (const id of hero.startingDeck) run.deck.push(newCardInstance(run, id));
  if (mods.startCurse) run.deck.push(newCardInstance(run, mods.startCurse));
  return run;
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export function currentNode(run: RunState): MapNode | null {
  return run.currentNodeId ? run.map.nodes[run.currentNodeId] : null;
}

export function reachableNodeIds(run: RunState): string[] {
  if (run.room !== 'map') return [];
  const cur = currentNode(run);
  if (!cur) return Object.values(run.map.nodes).filter((n) => n.row === 0).map((n) => n.id);
  return cur.next;
}

export function actOf(run: RunState, row: number): 1 | 2 {
  return row <= run.map.wardenRow ? 1 : 2;
}

export function floorNumber(run: RunState): number {
  return run.visited.length;
}

export function isRemovable(card: CardInstance): boolean {
  return getCardDef(card.id).pool !== 'status';
}

export function isDeckUpgradable(card: CardInstance): boolean {
  return !card.upgraded && getCardDef(card.id).upgraded !== null;
}

export function checkRequirement(run: RunState, req: EventChoiceReq | undefined): string | null {
  if (!req) return null;
  if (req.gold !== undefined && run.gold < req.gold) return `Requires ${req.gold} Gold`;
  if (req.hpAbove !== undefined && run.hp <= req.hpAbove) return `Requires more than ${req.hpAbove} HP`;
  if (req.maxHpAbove !== undefined && run.maxHp <= req.maxHpAbove) return `Requires more than ${req.maxHpAbove} Max HP`;
  if (req.hasCurse && !run.deck.some((c) => getCardDef(c.id).pool === 'curse')) return 'Requires a curse in your deck';
  if (req.hasUpgradable && !run.deck.some(isDeckUpgradable)) return 'Requires an upgradable card';
  if (req.hasRemovable && !run.deck.some(isRemovable)) return 'Requires a card in your deck';
  if (req.beltSpace && run.vials.length >= run.vialSlots) return 'Requires a free belt slot';
  return null;
}

// ---------------------------------------------------------------------------
// Relics & run effects
// ---------------------------------------------------------------------------

function obtainRelic(run: RunState, id: string, notes: string[]): void {
  if (run.relics.includes(id)) return;
  run.relics.push(id);
  markRelicSeen(run, id);
  const def = getRelicDef(id);
  notes.push(`Obtained ${def.name}.`);
  if (def.run?.onPickup) applyRunEffects(run, def.run.onPickup, notes);
}

function healRun(run: RunState, amount: number): number {
  const healed = Math.max(0, Math.min(amount, run.maxHp - run.hp));
  run.hp += healed;
  run.stats.healed += healed;
  return healed;
}

function gainGold(run: RunState, amount: number): void {
  if (amount >= 0) {
    run.gold += amount;
    run.stats.goldEarned += amount;
  } else {
    const spent = Math.min(run.gold, -amount);
    run.gold -= spent;
    run.stats.goldSpent += spent;
  }
}

function addCardToDeck(run: RunState, id: string, upgraded = false): CardInstance {
  const card = newCardInstance(run, id, upgraded);
  run.deck.push(card);
  run.stats.cardsAdded += 1;
  return card;
}

export function applyRunEffects(run: RunState, effects: RunEffect[], notes: string[]): void {
  for (const e of effects) {
    switch (e.kind) {
      case 'gold':
        gainGold(run, e.amount);
        notes.push(e.amount >= 0 ? `Gained ${e.amount} Gold.` : `Lost ${-e.amount} Gold.`);
        break;
      case 'heal': {
        const h = healRun(run, e.amount);
        if (h > 0) notes.push(`Healed ${h} HP.`);
        break;
      }
      case 'healPercent': {
        const h = healRun(run, Math.ceil((run.maxHp * e.percent) / 100));
        if (h > 0) notes.push(`Healed ${h} HP.`);
        break;
      }
      case 'loseHp': {
        const lost = Math.min(e.amount, run.hp - 1);
        run.hp -= Math.max(0, lost);
        run.stats.damageTaken += Math.max(0, lost);
        notes.push(`Lost ${Math.max(0, lost)} HP.`);
        break;
      }
      case 'maxHp':
        run.maxHp = Math.max(1, run.maxHp + e.amount);
        if (e.amount > 0) run.hp += e.amount;
        run.hp = Math.max(1, Math.min(run.hp, run.maxHp));
        notes.push(e.amount >= 0 ? `Gained ${e.amount} Max HP.` : `Lost ${-e.amount} Max HP.`);
        break;
      case 'addCard': {
        addCardToDeck(run, e.card, e.upgraded ?? false);
        notes.push(`Added ${getCardDef(e.card).name} to your deck.`);
        break;
      }
      case 'addRandomCard': {
        const def =
          e.pool === 'neutral' ? randomNeutralCard(run, new Set()) : (randomHeroCard(run, e.rarity) ?? randomHeroCard(run, 'uncommon'));
        if (def) {
          addCardToDeck(run, def.id, e.upgraded ?? false);
          notes.push(`Added ${def.name} to your deck.`);
        }
        break;
      }
      case 'cardChoice': {
        if (run.event) {
          run.event.cardChoice = generateCardChoices(run, 'event', e.count, e.rarity === 'any' ? undefined : e.rarity);
        }
        break;
      }
      case 'addCurse': {
        const id = e.card ?? randomCurse(run);
        addCardToDeck(run, id);
        notes.push(`${getCardDef(id).name} has been added to your deck.`);
        break;
      }
      case 'relic': {
        const id = e.relic && !run.relics.includes(e.relic) ? e.relic : randomRelic(run, e.rarity ?? 'common');
        if (id) obtainRelic(run, id, notes);
        else {
          gainGold(run, 50);
          notes.push('You already own every relic of that kind. Gained 50 Gold instead.');
        }
        break;
      }
      case 'vial': {
        const id = e.vial ?? randomVial(run, e.rarity);
        const name = getVialDef(id).name;
        if (gainVial(run, id)) notes.push(`Obtained ${name}.`);
        else notes.push(`Your belt is full. ${name} is left behind.`);
        break;
      }
      case 'upgradeRandom': {
        const candidates = sample(run, run.deck.filter(isDeckUpgradable), e.count);
        for (const c of candidates) {
          c.upgraded = true;
          run.stats.cardsUpgraded += 1;
        }
        if (candidates.length > 0) notes.push(`Upgraded ${candidates.map((c) => getCardDef(c.id).name).join(' and ')}.`);
        break;
      }
      case 'deckAction':
        run.deckAction = { action: e.action, count: e.count, source: 'event', cancellable: false };
        break;
      case 'removeCurses': {
        const before = run.deck.length;
        run.deck = run.deck.filter((c) => getCardDef(c.id).pool !== 'curse');
        const removed = before - run.deck.length;
        run.stats.cardsRemoved += removed;
        notes.push(removed > 0 ? `Removed ${removed} curse${removed > 1 ? 's' : ''}.` : 'You carry no curses.');
        break;
      }
      case 'combat':
        if (run.event) run.event.pendingCombat = { encounter: e.encounter, relic: e.relic };
        break;
      case 'chance': {
        const success = chance(run, e.percent / 100);
        notes.push(success ? e.successText : e.failureText);
        applyRunEffects(run, success ? e.success : e.failure, notes);
        break;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------

function backdropFor(run: RunState, node: MapNode): BackdropId {
  if (node.row === run.map.finalRow) return 'sanctum';
  return actOf(run, node.row) === 1 ? 'marches' : 'reach';
}

function pickEncounter(run: RunState, node: MapNode): { id: string; kind: CombatKind } {
  if (node.type === 'boss') {
    return { id: node.row === run.map.wardenRow ? run.bosses.warden : run.bosses.final, kind: 'boss' };
  }
  const act = actOf(run, node.row);
  let pool: EncounterPool;
  if (node.type === 'elite') pool = act === 1 ? 'elite1' : 'elite2';
  else if (act === 1) pool = run.combatsInAct < BALANCE.run.easyCombats ? 'easy' : 'normal1';
  else pool = 'normal2';
  const options = encountersInPool(pool);
  const fresh = options.filter((e) => !run.recentEncounters.includes(e.id));
  const chosen = pick(run, fresh.length > 0 ? fresh : options);
  return { id: chosen.id, kind: node.type === 'elite' ? 'elite' : 'normal' };
}

function startCombat(run: RunState, encounterId: string, kind: CombatKind, backdrop: BackdropId): void {
  const enc = getEncounter(encounterId);
  run.combat = createCombat({
    seed: deriveSeed(run),
    heroId: run.heroId,
    hp: run.hp,
    maxHp: run.maxHp,
    deck: run.deck,
    relics: run.relics,
    relicFlags: run.relicFlags,
    encounterId,
    kind,
    backdrop,
    hpScale: (enc.hpScale ?? 1) * dreadMods(run.dread).enemyHpScale[kind],
    enemyStart: dreadMods(run.dread).enemyStart[kind],
  });
  run.recentEncounters = [...run.recentEncounters, encounterId].slice(-3);
  if (kind === 'normal') run.combatsInAct += 1;
  run.room = 'combat';
}

function generateShop(run: RunState): ShopState {
  const cards: ShopState['cards'] = [];
  const used = new Set<string>();
  const types: ('attack' | 'skill' | 'power')[] = ['attack', 'attack', 'skill', 'skill', 'power'];
  for (const type of types) {
    const rarity = rollRarity(run, BALANCE.rewards.rarityNormal);
    let def = randomHeroCard(run, rarity, type);
    let guard = 0;
    while (def && used.has(def.id) && guard++ < 10) def = randomHeroCard(run, rarity, type);
    if (!def || used.has(def.id)) {
      def = rewardableCards(run.heroId).find((c) => !used.has(c.id) && c.type === type) ?? null;
    }
    if (!def) continue;
    used.add(def.id);
    const r = def.rarity as 'common' | 'uncommon' | 'rare';
    const [lo, hi] = BALANCE.shop.cardPrice[r];
    cards.push({ card: newCardInstance(run, def.id), price: randInt(run, lo, hi), sold: false, onSale: false });
  }
  for (let i = 0; i < 2; i++) {
    const def = randomNeutralCard(run, used);
    if (!def) continue;
    used.add(def.id);
    const r = def.rarity as 'common' | 'uncommon' | 'rare';
    const [lo, hi] = BALANCE.shop.cardPrice[r];
    cards.push({
      card: newCardInstance(run, def.id),
      price: Math.round(randInt(run, lo, hi) * BALANCE.shop.neutralMarkup),
      sold: false,
      onSale: false,
    });
  }
  if (cards.length > 0) {
    const saleIdx = Math.floor(nextFloat(run) * Math.min(5, cards.length));
    cards[saleIdx].onSale = true;
    cards[saleIdx].price = Math.round((cards[saleIdx].price * BALANCE.shop.salePercent) / 100);
  }
  const relics: ShopState['relics'] = [];
  const relicRarities: ('common' | 'uncommon' | 'rare')[] = ['common', 'uncommon', rollRelicRarity(run, 'shop')];
  for (const rarity of relicRarities) {
    const id = randomRelic(run, rarity, relics.map((r) => r.relic));
    if (!id) continue;
    const actual = getRelicDef(id).rarity as 'common' | 'uncommon' | 'rare';
    const [lo, hi] = BALANCE.shop.relicPrice[actual] ?? BALANCE.shop.relicPrice.common;
    relics.push({ relic: id, price: randInt(run, lo, hi), sold: false });
  }
  return { cards, relics, vials: generateShopVials(run), removalPrice: run.removalCost, removalUsed: false };
}

function startEvent(run: RunState, node: MapNode): void {
  const act = actOf(run, node.row);
  const fresh = ALL_EVENTS.filter((e) => (!e.act || e.act === act) && !run.seenEvents.includes(e.id));
  const pool = fresh.length > 0 ? fresh : ALL_EVENTS.filter((e) => !e.act || e.act === act);
  const ev = pick(run, pool);
  run.seenEvents.push(ev.id);
  run.event = { id: ev.id, phase: 'choose', result: [], pendingCombat: null, cardChoice: null };
  run.room = 'event';
}

export function enterNode(state: RunState, nodeId: string): RunActionResult {
  if (state.room !== 'map') return fail(state, 'Finish the current room first.');
  if (!reachableNodeIds(state).includes(nodeId)) return fail(state, 'That path is not reachable from here.');
  return ok(
    produce(state, (run) => {
      const node = run.map.nodes[nodeId];
      run.currentNodeId = nodeId;
      run.visited.push(nodeId);
      run.stats.floorsCleared = run.visited.length;
      run.reward = null;
      run.shop = null;
      run.event = null;
      run.treasure = null;
      run.combatRelicOverride = null;
      if (node.row === run.map.wardenRow + 1) run.combatsInAct = 0;
      switch (node.type) {
        case 'combat':
        case 'elite':
        case 'boss': {
          const enc = pickEncounter(run, node);
          startCombat(run, enc.id, enc.kind, backdropFor(run, node));
          break;
        }
        case 'shop':
          run.shop = generateShop(run);
          run.room = 'shop';
          break;
        case 'rest':
          run.restUsed = false;
          run.room = 'rest';
          break;
        case 'event':
          startEvent(run, node);
          break;
        case 'treasure': {
          const relic = randomRelic(run, rollRelicRarity(run, 'treasure'));
          run.treasure = { opened: false, relic, gold: goldRoll(run, BALANCE.rewards.goldTreasure) };
          run.room = 'treasure';
          break;
        }
      }
    }),
  );
}

// ---------------------------------------------------------------------------
// Combat integration
// ---------------------------------------------------------------------------

/** Store the latest combat state and resolve the end of combat when it finishes. */
export function updateCombat(state: RunState, combat: RunState['combat']): RunState {
  return produce(state, (run) => {
    run.combat = combat as RunState['combat'];
    if (!combat || run.room !== 'combat') return;
    if (combat.phase === 'victory') resolveVictory(run);
    else if (combat.phase === 'defeat') resolveDefeat(run);
  });
}

function syncCombatToRun(run: RunState): void {
  const c = run.combat!;
  run.hp = Math.max(0, Math.min(c.player.hp, c.player.maxHp));
  run.maxHp = c.player.maxHp;
  for (const [k, v] of Object.entries(c.relicState)) if (k.startsWith('used_')) run.relicFlags[k] = v;
  run.stats.damageDealt += c.counters.damageDealt;
  run.stats.damageTaken += c.counters.damageTaken;
  run.stats.maxHit = Math.max(run.stats.maxHit, c.counters.maxHit);
  run.stats.cardsPlayed += c.counters.cardsPlayed;
  run.stats.turns += c.turn;
  run.stats.enemiesKilled += c.counters.kills;
}

function resolveVictory(run: RunState): void {
  const c = run.combat!;
  syncCombatToRun(run);
  const node = currentNode(run);
  const kind = c.kind;
  const notes: string[] = [];
  const isEventCombat = run.room === 'combat' && node?.type === 'event';

  if (kind === 'elite' || isEventCombat) run.stats.elitesKilled += 1;
  if (kind === 'boss') {
    run.stats.bossesKilled += 1;
    run.bossesDefeated.push(c.encounterId);
  }

  // After-combat relic effects.
  for (const id of run.relics) {
    const rr = getRelicDef(id).run;
    if (!rr) continue;
    if (rr.afterCombat) applyRunEffects(run, rr.afterCombat, notes);
    if (rr.afterEliteCombat && (kind === 'elite' || isEventCombat)) applyRunEffects(run, rr.afterEliteCombat, notes);
    if (rr.afterCombatBelowHalf && run.hp < run.maxHp / 2) applyRunEffects(run, rr.afterCombatBelowHalf, notes);
  }

  if (kind === 'boss' && node?.row === run.map.finalRow) {
    run.room = 'victory';
    run.outcome = { victory: true };
    run.combat = null;
    return;
  }

  const mods = dreadMods(run.dread);
  const goldBonus = run.relics.reduce((sum, id) => sum + (getRelicDef(id).run?.goldBonus ?? 0), 0);
  let gold: number;
  let relic: string | null = null;
  let bossRelics: string[] | null = null;
  let source: 'normal' | 'elite' | 'boss' | 'event';
  if (kind === 'boss') {
    source = 'boss';
    gold = goldRoll(run, BALANCE.rewards.goldWarden);
    const choices: string[] = [];
    for (let i = 0; i < 3; i++) {
      const id = randomRelic(run, 'boss', choices);
      if (id) choices.push(id);
    }
    bossRelics = choices;
    const healed = healRun(run, Math.ceil(((run.maxHp - run.hp) * mods.wardenHealPercent) / 100));
    if (healed > 0) notes.push(`The Warden's fall restores ${healed} HP.`);
  } else if (kind === 'elite' || isEventCombat) {
    source = isEventCombat ? 'event' : 'elite';
    gold = goldRoll(run, BALANCE.rewards.goldElite);
    relic = run.combatRelicOverride && !run.relics.includes(run.combatRelicOverride)
      ? run.combatRelicOverride
      : randomRelic(run, rollRelicRarity(run, 'elite'));
  } else {
    source = 'normal';
    gold = goldRoll(run, BALANCE.rewards.goldNormal);
  }
  if (relic) markRelicSeen(run, relic);
  run.reward = {
    source: source === 'event' ? 'elite' : source,
    gold: Math.round(gold * mods.goldScale) + goldBonus,
    goldClaimed: false,
    cards: generateCardChoices(run, source === 'event' ? 'elite' : source),
    cardResolved: false,
    relic,
    relicClaimed: false,
    bossRelics,
    bossRelicClaimed: false,
    vial: rollVialReward(run, source === 'event' ? 'elite' : source),
    vialClaimed: false,
    notes,
  };
  run.combatRelicOverride = null;
  run.combat = null;
  run.room = 'reward';
}

function resolveDefeat(run: RunState): void {
  const c = run.combat!;
  syncCombatToRun(run);
  run.hp = 0;
  const killer = c.enemies.find((e) => e.alive && !e.isMinion) ?? c.enemies.find((e) => e.alive) ?? c.enemies[0];
  run.outcome = { victory: false, killedBy: killer?.name };
  run.room = 'defeat';
}

/** Give up the current run (counts as a defeat). */
export function abandonRun(state: RunState): RunState {
  return produce(state, (run) => {
    run.room = 'defeat';
    run.outcome = { victory: false, killedBy: 'Abandoned' };
    run.combat = null;
  });
}

// ---------------------------------------------------------------------------
// Rewards
// ---------------------------------------------------------------------------

export function claimRewardGold(state: RunState): RunActionResult {
  const r = state.reward;
  if (state.room !== 'reward' || !r || r.goldClaimed) return fail(state, 'No gold to claim.');
  return ok(
    produce(state, (run) => {
      gainGold(run, run.reward!.gold);
      run.reward!.goldClaimed = true;
    }),
  );
}

export function chooseRewardCard(state: RunState, index: number): RunActionResult {
  const r = state.reward;
  if (state.room !== 'reward' || !r || r.cardResolved || !r.cards || !r.cards[index]) return fail(state, 'That card is not available.');
  return ok(
    produce(state, (run) => {
      const card = run.reward!.cards![index];
      run.deck.push({ ...card });
      run.stats.cardsAdded += 1;
      run.reward!.cardResolved = true;
    }),
  );
}

export function skipRewardCard(state: RunState): RunActionResult {
  if (state.room !== 'reward' || !state.reward || state.reward.cardResolved) return fail(state, 'Nothing to skip.');
  return ok(
    produce(state, (run) => {
      run.reward!.cardResolved = true;
    }),
  );
}

export function claimRewardRelic(state: RunState): RunActionResult {
  const r = state.reward;
  if (state.room !== 'reward' || !r || !r.relic || r.relicClaimed) return fail(state, 'No relic to claim.');
  return ok(
    produce(state, (run) => {
      obtainRelic(run, run.reward!.relic!, run.reward!.notes);
      run.reward!.relicClaimed = true;
    }),
  );
}

export function chooseBossRelic(state: RunState, index: number): RunActionResult {
  const r = state.reward;
  if (state.room !== 'reward' || !r || !r.bossRelics || r.bossRelicClaimed || !r.bossRelics[index]) {
    return fail(state, 'That relic is not available.');
  }
  return ok(
    produce(state, (run) => {
      obtainRelic(run, run.reward!.bossRelics![index], run.reward!.notes);
      run.reward!.bossRelicClaimed = true;
    }),
  );
}

/** Leave the reward screen. Unclaimed gold and relics are collected automatically. */
export function leaveReward(state: RunState): RunActionResult {
  if (state.room !== 'reward' || !state.reward) return fail(state, 'Not on a reward screen.');
  return ok(
    produce(state, (run) => {
      const r = run.reward!;
      if (!r.goldClaimed) {
        gainGold(run, r.gold);
        r.goldClaimed = true;
      }
      if (r.relic && !r.relicClaimed) {
        obtainRelic(run, r.relic, r.notes);
        r.relicClaimed = true;
      }
      run.reward = null;
      run.room = 'map';
    }),
  );
}

// ---------------------------------------------------------------------------
// Treasure
// ---------------------------------------------------------------------------

export function openTreasure(state: RunState): RunActionResult {
  if (state.room !== 'treasure' || !state.treasure || state.treasure.opened) return fail(state, 'Nothing to open.');
  return ok(
    produce(state, (run) => {
      const t = run.treasure!;
      t.opened = true;
      gainGold(run, t.gold);
      const notes: string[] = [];
      if (t.relic) obtainRelic(run, t.relic, notes);
    }),
  );
}

export function leaveRoom(state: RunState): RunActionResult {
  if (!['treasure', 'shop', 'rest', 'event'].includes(state.room)) return fail(state, 'You cannot leave from here.');
  if (state.deckAction && !state.deckAction.cancellable) return fail(state, 'Finish choosing cards first.');
  if (state.room === 'event' && state.event?.cardChoice) return fail(state, 'Choose a card or skip first.');
  if (state.room === 'event' && state.event?.pendingCombat) return fail(state, 'You cannot walk away from this fight.');
  return ok(
    produce(state, (run) => {
      if (run.room === 'treasure' && run.treasure && !run.treasure.opened) {
        run.treasure.opened = true;
        gainGold(run, run.treasure.gold);
        if (run.treasure.relic) obtainRelic(run, run.treasure.relic, []);
      }
      run.deckAction = null;
      run.room = 'map';
      run.shop = null;
      run.event = null;
      run.treasure = null;
    }),
  );
}

// ---------------------------------------------------------------------------
// Rest site
// ---------------------------------------------------------------------------

export function restHealAmount(run: RunState): number {
  if (run.relics.some((id) => getRelicDef(id).run?.noRestHeal)) return 0;
  const bonus = run.relics.reduce((sum, id) => sum + (getRelicDef(id).run?.restHealBonus ?? 0), 0);
  return Math.ceil((run.maxHp * dreadMods(run.dread).restHealPercent) / 100) + bonus;
}

export function canRestHeal(run: RunState): boolean {
  return !run.relics.some((id) => getRelicDef(id).run?.noRestHeal);
}

export function restHeal(state: RunState): RunActionResult {
  if (state.room !== 'rest' || state.restUsed) return fail(state, 'You have already rested here.');
  if (!canRestHeal(state)) return fail(state, 'The Crown of Cinders will not let you sleep.');
  return ok(
    produce(state, (run) => {
      healRun(run, restHealAmount(run));
      run.restUsed = true;
    }),
  );
}

export function restUpgrade(state: RunState): RunActionResult {
  if (state.room !== 'rest' || state.restUsed) return fail(state, 'You have already used this campfire.');
  if (!state.deck.some(isDeckUpgradable)) return fail(state, 'You have nothing left to upgrade.');
  return ok(
    produce(state, (run) => {
      run.deckAction = { action: 'upgrade', count: 1, source: 'rest', cancellable: true };
    }),
  );
}

export function restPurge(state: RunState): RunActionResult {
  if (state.room !== 'rest' || state.restUsed) return fail(state, 'You have already used this campfire.');
  if (state.hp <= BALANCE.rest.purgeHpCost) return fail(state, 'You are too weak to perform the rite.');
  if (!state.deck.some(isRemovable)) return fail(state, 'You have nothing to remove.');
  return ok(
    produce(state, (run) => {
      run.deckAction = { action: 'remove', count: 1, source: 'rest', cancellable: true };
    }),
  );
}

// ---------------------------------------------------------------------------
// Shop
// ---------------------------------------------------------------------------

export function buyShopCard(state: RunState, index: number): RunActionResult {
  const item = state.shop?.cards[index];
  if (state.room !== 'shop' || !item || item.sold) return fail(state, 'That card is not for sale.');
  if (state.gold < item.price) return fail(state, 'Not enough Gold.');
  return ok(
    produce(state, (run) => {
      const it = run.shop!.cards[index];
      gainGold(run, -it.price);
      it.sold = true;
      run.deck.push({ ...it.card });
      run.stats.cardsAdded += 1;
    }),
  );
}

export function buyShopRelic(state: RunState, index: number): RunActionResult {
  const item = state.shop?.relics[index];
  if (state.room !== 'shop' || !item || item.sold) return fail(state, 'That relic is not for sale.');
  if (state.gold < item.price) return fail(state, 'Not enough Gold.');
  return ok(
    produce(state, (run) => {
      const it = run.shop!.relics[index];
      gainGold(run, -it.price);
      it.sold = true;
      obtainRelic(run, it.relic, []);
    }),
  );
}

export function buyRemoval(state: RunState): RunActionResult {
  const shop = state.shop;
  if (state.room !== 'shop' || !shop || shop.removalUsed) return fail(state, 'The service is no longer available.');
  if (state.gold < shop.removalPrice) return fail(state, 'Not enough Gold.');
  if (!state.deck.some(isRemovable)) return fail(state, 'You have nothing to remove.');
  return ok(
    produce(state, (run) => {
      run.deckAction = { action: 'remove', count: 1, source: 'shop', cancellable: true };
    }),
  );
}

// ---------------------------------------------------------------------------
// Deck actions (upgrade / remove / transform / duplicate)
// ---------------------------------------------------------------------------

export function deckActionOptions(run: RunState, action: DeckAction['action']): CardInstance[] {
  switch (action) {
    case 'upgrade':
      return run.deck.filter(isDeckUpgradable);
    case 'remove':
    case 'transform':
    case 'duplicate':
      return run.deck.filter(isRemovable);
  }
}

export function cancelDeckAction(state: RunState): RunActionResult {
  if (!state.deckAction) return fail(state, 'Nothing to cancel.');
  if (!state.deckAction.cancellable) return fail(state, 'This choice cannot be cancelled.');
  return ok(
    produce(state, (run) => {
      run.deckAction = null;
    }),
  );
}

export function resolveDeckAction(state: RunState, uids: string[]): RunActionResult {
  const action = state.deckAction;
  if (!action) return fail(state, 'No card choice is pending.');
  const options = deckActionOptions(state, action.action).map((c) => c.uid);
  const needed = Math.min(action.count, options.length);
  if (new Set(uids).size !== uids.length || uids.length !== needed || !uids.every((u) => options.includes(u))) {
    return fail(state, `Choose ${needed} valid card${needed === 1 ? '' : 's'}.`);
  }
  if (action.source === 'shop' && state.shop && state.gold < state.shop.removalPrice) return fail(state, 'Not enough Gold.');
  return ok(
    produce(state, (run) => {
      const notes: string[] = [];
      for (const uid of uids) {
        const idx = run.deck.findIndex((c) => c.uid === uid);
        if (idx < 0) continue;
        const card = run.deck[idx];
        const name = getCardDef(card.id).name;
        switch (action.action) {
          case 'upgrade':
            card.upgraded = true;
            run.stats.cardsUpgraded += 1;
            notes.push(`Upgraded ${name}.`);
            break;
          case 'remove':
            run.deck.splice(idx, 1);
            run.stats.cardsRemoved += 1;
            notes.push(`Removed ${name} from your deck.`);
            break;
          case 'duplicate': {
            const copy = newCardInstance(run, card.id, card.upgraded);
            run.deck.push(copy);
            run.stats.cardsAdded += 1;
            notes.push(`Duplicated ${name}.`);
            break;
          }
          case 'transform': {
            run.deck.splice(idx, 1);
            const def = getCardDef(card.id);
            const pool = rewardableCards(run.heroId).filter((c) => c.id !== card.id);
            const next = pool.length > 0 ? pool[Math.floor(nextFloat(run) * pool.length)] : null;
            if (next) {
              run.deck.push(newCardInstance(run, next.id, false));
              notes.push(`${def.name} became ${next.name}.`);
            }
            break;
          }
        }
      }
      if (action.source === 'rest') {
        run.restUsed = true;
        if (action.action === 'remove') {
          const lost = Math.min(BALANCE.rest.purgeHpCost, run.hp - 1);
          run.hp -= lost;
          notes.push(`The rite costs ${lost} HP.`);
        }
      }
      if (action.source === 'shop' && run.shop) {
        gainGold(run, -run.shop.removalPrice);
        run.shop.removalUsed = true;
        run.removalCost += BALANCE.shop.removalStep;
      }
      if (action.source === 'event' && run.event) run.event.result.push(...notes);
      run.deckAction = null;
    }),
  );
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export function chooseEventOption(state: RunState, index: number): RunActionResult {
  const ev = state.event;
  if (state.room !== 'event' || !ev || ev.phase !== 'choose') return fail(state, 'No choice to make.');
  const def = getEventDef(ev.id);
  const choice = def.choices[index];
  if (!choice) return fail(state, 'Invalid choice.');
  const blocked = checkRequirement(state, choice.requires);
  if (blocked) return fail(state, blocked);
  return ok(
    produce(state, (run) => {
      const notes: string[] = [];
      run.event!.phase = 'result';
      run.event!.result = [choice.result];
      applyRunEffects(run, choice.effects, notes);
      run.event!.result.push(...notes);
    }),
  );
}

export function chooseEventCard(state: RunState, index: number | null): RunActionResult {
  const ev = state.event;
  if (state.room !== 'event' || !ev?.cardChoice) return fail(state, 'No card to choose.');
  if (index !== null && !ev.cardChoice[index]) return fail(state, 'Invalid card.');
  return ok(
    produce(state, (run) => {
      const e = run.event!;
      if (index !== null) {
        const card = e.cardChoice![index];
        run.deck.push({ ...card });
        run.stats.cardsAdded += 1;
        e.result.push(`Added ${getCardDef(card.id).name} to your deck.`);
      }
      e.cardChoice = null;
    }),
  );
}

export function startEventCombat(state: RunState): RunActionResult {
  const pending = state.event?.pendingCombat;
  if (state.room !== 'event' || !pending) return fail(state, 'There is no fight here.');
  return ok(
    produce(state, (run) => {
      const node = currentNode(run)!;
      run.combatRelicOverride = pending.relic ?? null;
      run.event!.pendingCombat = null;
      startCombat(run, pending.encounter, 'elite', backdropFor(run, node));
    }),
  );
}

// ---------------------------------------------------------------------------
// Debug helpers (used by automated tests and the ?debug console)
// ---------------------------------------------------------------------------

export function debugJumpToBoss(state: RunState, which: 'warden' | 'final'): RunState {
  return produce(state, (run) => {
    const row = which === 'warden' ? run.map.wardenRow : run.map.finalRow;
    const boss = Object.values(run.map.nodes).find((n) => n.row === row)!;
    const before = Object.values(run.map.nodes).find((n) => n.next.includes(boss.id))!;
    run.currentNodeId = before.id;
    run.visited = [before.id];
    run.room = 'map';
    run.combat = null;
    run.reward = null;
  });
}

// ---------------------------------------------------------------------------
// Vials
// ---------------------------------------------------------------------------

export function canUseVial(run: RunState, slot: number): { ok: true } | { ok: false; reason: string } {
  const id = run.vials[slot];
  if (!id) return { ok: false, reason: 'Your belt slot is empty.' };
  const def = getVialDef(id);
  if (run.room === 'combat') {
    const c = run.combat;
    if (!c || c.phase !== 'player' || c.pending) return { ok: false, reason: 'It is not your turn.' };
    return { ok: true };
  }
  if (!def.outOfCombat || run.room === 'victory' || run.room === 'defeat' || run.deckAction) {
    return { ok: false, reason: 'This vial can only be used in combat.' };
  }
  return { ok: true };
}

/** True only in combat for vials that need an enemy target. */
export function vialNeedsTarget(run: RunState, slot: number): boolean {
  const id = run.vials[slot];
  if (!id || run.room !== 'combat') return false;
  return getVialDef(id).target === 'enemy';
}

export function useVial(
  state: RunState,
  slot: number,
  targetUid?: string | null,
): RunActionResult & { combat?: CombatState; notes?: string[] } {
  const check = canUseVial(state, slot);
  if (!check.ok) return fail(state, check.reason);
  const def = getVialDef(state.vials[slot]);
  if (state.room === 'combat') {
    const res = useItem(state.combat!, def, targetUid ?? null);
    if (res.error) return fail(state, res.error);
    const removed = produce(state, (run) => {
      run.vials.splice(slot, 1);
      run.stats.vialsUsed += 1;
    });
    return { state: updateCombat(removed, res.state), combat: res.state };
  }
  const notes: string[] = [];
  const next = produce(state, (run) => {
    run.vials.splice(slot, 1);
    run.stats.vialsUsed += 1;
    applyRunEffects(run, def.outOfCombat!, notes);
  });
  return { state: next, notes };
}

export function discardVial(state: RunState, slot: number): RunActionResult {
  if (!state.vials[slot]) return fail(state, 'Your belt slot is empty.');
  if (state.room === 'combat' && state.combat?.phase !== 'player') return fail(state, 'It is not your turn.');
  return ok(
    produce(state, (run) => {
      run.vials.splice(slot, 1);
    }),
  );
}

export function claimRewardVial(state: RunState): RunActionResult {
  const r = state.reward;
  if (state.room !== 'reward' || !r || !r.vial || r.vialClaimed) return fail(state, 'No vial to claim.');
  if (state.vials.length >= state.vialSlots) return fail(state, 'Your belt is full. Use or discard a vial first.');
  return ok(
    produce(state, (run) => {
      gainVial(run, run.reward!.vial!);
      run.reward!.vialClaimed = true;
    }),
  );
}

export function buyShopVial(state: RunState, index: number): RunActionResult {
  const item = state.shop?.vials[index];
  if (state.room !== 'shop' || !item || item.sold) return fail(state, 'That vial is not for sale.');
  if (state.gold < item.price) return fail(state, 'Not enough Gold.');
  if (state.vials.length >= state.vialSlots) return fail(state, 'Your belt is full. Use or discard a vial first.');
  return ok(
    produce(state, (run) => {
      const it = run.shop!.vials[index];
      gainGold(run, -it.price);
      it.sold = true;
      gainVial(run, it.vial);
    }),
  );
}
