/**
 * Vial generation helpers. Must not import run.ts (run.ts imports this).
 */
import { ALL_VIALS, getVialDef } from '../content/vials';
import { BALANCE } from './balance';
import { chance, nextFloat, randInt, weightedPick } from './rng';
import type { RunState, ShopItemVial, VialRarity } from './types';

/** Add a vial to the belt (mutates a draft). Returns false when the belt is full. */
export function gainVial(run: RunState, id: string): boolean {
  if (run.vials.length >= run.vialSlots) return false;
  run.vials.push(id);
  return true;
}

export function randomVial(run: RunState, rarity?: VialRarity): string {
  const r: VialRarity =
    rarity ??
    weightedPick(run, [
      { item: 'common' as const, weight: BALANCE.vials.rarity.common },
      { item: 'uncommon' as const, weight: BALANCE.vials.rarity.uncommon },
      { item: 'rare' as const, weight: BALANCE.vials.rarity.rare },
    ]);
  let pool = ALL_VIALS.filter((v) => v.rarity === r);
  if (pool.length === 0) pool = ALL_VIALS;
  return pool[Math.floor(nextFloat(run) * pool.length)].id;
}

/**
 * Roll for a vial drop after a victory. Chance = base for the source + accumulated pity.
 * A drop resets pity; a miss raises it. Uses run RNG only.
 */
export function rollVialReward(run: RunState, source: 'normal' | 'elite' | 'boss'): string | null {
  const percent = BALANCE.vials.dropChance[source] + run.vialPity;
  if (chance(run, percent / 100)) {
    run.vialPity = 0;
    return randomVial(run);
  }
  run.vialPity += BALANCE.vials.pityStep;
  return null;
}

/** Distinct vials for sale, priced by rarity. */
export function generateShopVials(run: RunState): ShopItemVial[] {
  const items: ShopItemVial[] = [];
  const taken = new Set<string>();
  let guard = 0;
  while (items.length < BALANCE.vials.shopCount && guard++ < 50) {
    const id = randomVial(run);
    if (taken.has(id)) continue;
    taken.add(id);
    const [lo, hi] = BALANCE.vials.price[getVialDef(id).rarity];
    items.push({ vial: id, price: randInt(run, lo, hi), sold: false });
  }
  return items;
}
