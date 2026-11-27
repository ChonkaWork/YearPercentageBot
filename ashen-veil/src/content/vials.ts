import type { VialDef } from '../engine/types';
import { dmg, heal } from './dsl';

const VIALS: VialDef[] = [
  {
    id: 'mending_tincture',
    name: 'Mending Tincture',
    rarity: 'common',
    art: { shape: 'round', palette: 'rot' },
    description: 'Heal 14 HP. Usable anywhere.',
    flavor: 'Bitter, green, and honest about it.',
    target: 'none',
    effects: [heal(14)],
    outOfCombat: [{ kind: 'heal', amount: 14 }],
  },
  {
    id: 'firebrand_flask',
    name: 'Firebrand Flask',
    rarity: 'common',
    art: { shape: 'flask', palette: 'ember' },
    description: 'Deal 18 damage to an enemy. Ignores Might, Weak and Vulnerable.',
    flavor: 'Shake it and it hisses back.',
    target: 'enemy',
    effects: [dmg(18)],
  },
];

export const ALL_VIALS = VIALS;
export const VIAL_DEFS: Record<string, VialDef> = Object.fromEntries(VIALS.map((v) => [v.id, v]));

export function hasVialDef(id: string): boolean {
  return id in VIAL_DEFS;
}

export function getVialDef(id: string): VialDef {
  const def = VIAL_DEFS[id];
  if (!def) throw new Error(`Unknown vial ${id}`);
  return def;
}
