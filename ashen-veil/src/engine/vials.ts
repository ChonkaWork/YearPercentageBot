/**
 * Vial generation helpers. Must not import run.ts (run.ts imports this).
 */
import { ALL_VIALS } from '../content/vials';
import { BALANCE } from './balance';
import { nextFloat, weightedPick } from './rng';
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

/** WS0 stub: no vial drops yet. */
export function rollVialReward(_run: RunState, _source: 'normal' | 'elite' | 'boss'): string | null {
  return null;
}

/** WS0 stub: no vials in shops yet. */
export function generateShopVials(_run: RunState): ShopItemVial[] {
  return [];
}
