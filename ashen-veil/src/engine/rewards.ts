/**
 * Card, relic and gold generation for rewards, shops and events.
 */
import { ALL_CARDS, rewardableCards } from '../content/cards';
import { ALL_RELICS, getRelicDef } from '../content/relics';
import { BALANCE } from './balance';
import { chance, nextFloat, randInt, weightedPick } from './rng';
import type { CardDef, CardInstance, CardType, RelicDef, RunState } from './types';

type Rarity3 = 'common' | 'uncommon' | 'rare';

export function newCardInstance(run: RunState, id: string, upgraded = false): CardInstance {
  run.uidSeq += 1;
  markCardSeen(run, id);
  return { uid: `d${run.uidSeq}`, id, upgraded };
}

export function markCardSeen(run: RunState, id: string): void {
  if (!run.seenCards.includes(id)) run.seenCards.push(id);
}

export function markRelicSeen(run: RunState, id: string): void {
  if (!run.seenRelics.includes(id)) run.seenRelics.push(id);
}

function unlocked(run: RunState, def: { unlock?: RelicDef['unlock'] }): boolean {
  return !def.unlock || run.unlocks.includes(def.unlock);
}

export function rollRarity(run: RunState, weights: { common: number; uncommon: number; rare: number }): Rarity3 {
  const rare = Math.min(100, weights.rare + run.rareOffset);
  const common = Math.max(0, weights.common - run.rareOffset);
  const rarity = weightedPick(run, [
    { item: 'common' as const, weight: common },
    { item: 'uncommon' as const, weight: weights.uncommon },
    { item: 'rare' as const, weight: rare },
  ]);
  if (rarity === 'rare') run.rareOffset = 0;
  else run.rareOffset = Math.min(BALANCE.rewards.rareOffsetMax, run.rareOffset + BALANCE.rewards.rareOffsetStep);
  return rarity;
}

function heroPool(run: RunState, rarity: Rarity3, type?: CardType): CardDef[] {
  return rewardableCards(run.heroId).filter((c) => c.rarity === rarity && (!type || c.type === type) && unlocked(run, c));
}

function pickDistinct(run: RunState, pool: CardDef[], exclude: Set<string>): CardDef | null {
  const options = pool.filter((c) => !exclude.has(c.id));
  if (options.length === 0) return null;
  return options[Math.floor(nextFloat(run) * options.length)];
}

function isActTwo(run: RunState): boolean {
  const node = run.currentNodeId ? run.map.nodes[run.currentNodeId] : null;
  return !!node && node.row > run.map.wardenRow;
}

/** Generate a card reward. `source` controls rarity odds. */
export function generateCardChoices(
  run: RunState,
  source: 'normal' | 'elite' | 'boss' | 'event',
  count: number = BALANCE.rewards.cardChoices,
  forced?: Rarity3,
): CardInstance[] {
  const picked = new Set<string>();
  const out: CardInstance[] = [];
  for (let i = 0; i < count; i++) {
    const rarity: Rarity3 =
      forced ?? (source === 'boss' ? 'rare' : rollRarity(run, source === 'elite' ? BALANCE.rewards.rarityElite : BALANCE.rewards.rarityNormal));
    let def = pickDistinct(run, heroPool(run, rarity), picked);
    if (!def) def = pickDistinct(run, rewardableCards(run.heroId).filter((c) => unlocked(run, c)), picked);
    if (!def) break;
    picked.add(def.id);
    const upgraded = isActTwo(run) && def.upgraded !== null && chance(run, BALANCE.rewards.actTwoUpgradeChance);
    out.push(newCardInstance(run, def.id, upgraded));
  }
  return out;
}

export function randomHeroCard(run: RunState, rarity: Rarity3, type?: CardType): CardDef | null {
  const pool = heroPool(run, rarity, type);
  return pool.length > 0 ? pool[Math.floor(nextFloat(run) * pool.length)] : null;
}

export function randomNeutralCard(run: RunState, exclude: Set<string>): CardDef | null {
  return pickDistinct(run, rewardableCards('neutral'), exclude);
}

export function randomCurse(run: RunState): string {
  const curses = ALL_CARDS.filter((c) => c.pool === 'curse');
  return curses[Math.floor(nextFloat(run) * curses.length)].id;
}

/** Random relic of a given rarity the player does not own; falls back to other rarities. */
export function randomRelic(run: RunState, rarity: Rarity3 | 'boss', exclude: string[] = []): string | null {
  const eligible = (r: string) =>
    ALL_RELICS.filter(
      (d) =>
        d.rarity === r &&
        !run.relics.includes(d.id) &&
        !exclude.includes(d.id) &&
        (!d.hero || d.hero === run.heroId) &&
        unlocked(run, d),
    );
  const order: string[] =
    rarity === 'boss'
      ? ['boss']
      : rarity === 'rare'
        ? ['rare', 'uncommon', 'common']
        : rarity === 'uncommon'
          ? ['uncommon', 'common', 'rare']
          : ['common', 'uncommon', 'rare'];
  for (const r of order) {
    const pool = eligible(r);
    if (pool.length > 0) {
      const id = pool[Math.floor(nextFloat(run) * pool.length)].id;
      markRelicSeen(run, id);
      return id;
    }
  }
  return null;
}

export function rollRelicRarity(run: RunState, source: 'elite' | 'treasure' | 'shop'): Rarity3 {
  const w =
    source === 'elite'
      ? { common: 50, uncommon: 35, rare: 15 }
      : source === 'treasure'
        ? { common: 55, uncommon: 35, rare: 10 }
        : { common: 45, uncommon: 40, rare: 15 };
  return weightedPick(run, [
    { item: 'common' as const, weight: w.common },
    { item: 'uncommon' as const, weight: w.uncommon },
    { item: 'rare' as const, weight: w.rare },
  ]);
}

export function goldRoll(run: RunState, range: readonly [number, number]): number {
  return randInt(run, range[0], range[1]);
}

export function relicName(id: string): string {
  return getRelicDef(id).name;
}
