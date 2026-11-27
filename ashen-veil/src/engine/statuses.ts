import type { Effect, StatusId, StatusKind } from './types';

export interface StatusDef {
  id: StatusId;
  name: string;
  kind: StatusKind;
  /** Tooltip for an entity currently holding `n` stacks. */
  describe: (n: number) => string;
  /** Text used when a Power card grants this status. */
  powerText?: (n: number) => string;
  /** Duration debuffs tick down by 1 at the end of each round. */
  duration?: boolean;
  /** The amount is not meaningful (on/off). */
  flag?: boolean;
  /** Removed at the end of its owner's turn. */
  expiresAtTurnEnd?: boolean;
  onTurnStart?: (n: number) => Effect[];
  onTurnEnd?: (n: number) => Effect[];
  /** Amount lost at the end of the owner's turn after onTurnEnd resolves. */
  decayOnTurnEnd?: number;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const DEFS: StatusDef[] = [
  {
    id: 'might',
    name: 'Might',
    kind: 'buff',
    describe: (n) => `Attacks deal ${n} additional damage.`,
  },
  {
    id: 'resolve',
    name: 'Resolve',
    kind: 'buff',
    describe: (n) => `Gains ${n} additional Block from cards.`,
  },
  {
    id: 'vulnerable',
    name: 'Vulnerable',
    kind: 'debuff',
    duration: true,
    describe: (n) => `Takes 50% more damage from attacks. ${plural(n, 'round')} remaining.`,
  },
  {
    id: 'weak',
    name: 'Weak',
    kind: 'debuff',
    duration: true,
    describe: (n) => `Deals 25% less attack damage. ${plural(n, 'round')} remaining.`,
  },
  {
    id: 'brittle',
    name: 'Brittle',
    kind: 'debuff',
    duration: true,
    describe: (n) => `Gains 25% less Block from cards and actions. ${plural(n, 'round')} remaining.`,
  },
  {
    id: 'poison',
    name: 'Poison',
    kind: 'debuff',
    describe: (n) => `At the start of its turn, loses ${n} HP, then Poison decreases by 1.`,
  },
  {
    id: 'burn',
    name: 'Burn',
    kind: 'debuff',
    describe: (n) => `At the start of its turn, loses ${n} HP, then Burn is halved (rounded down).`,
  },
  {
    id: 'riposte',
    name: 'Riposte',
    kind: 'buff',
    describe: (n) => `Whenever it is hit by an attack, deals ${n} damage back to the attacker.`,
  },
  {
    id: 'bulwark',
    name: 'Bulwark',
    kind: 'buff',
    describe: (n) =>
      `At the end of its turn, gains ${n} Block. Bulwark decreases by 1 whenever it takes unblocked attack damage.`,
    onTurnEnd: (n) => [{ kind: 'block', amount: n, target: 'self' }],
  },
  {
    id: 'fortress',
    name: 'Fortress',
    kind: 'power',
    flag: true,
    describe: () => 'Block is not removed at the start of the turn.',
    powerText: () => 'Block is no longer removed at the start of your turn.',
  },
  {
    id: 'fervor',
    name: 'Fervor',
    kind: 'buff',
    expiresAtTurnEnd: true,
    describe: (n) => `Has ${n} additional Might until the end of this turn.`,
  },
  {
    id: 'charged',
    name: 'Charged',
    kind: 'buff',
    describe: (n) => `Gains ${n} Energy at the start of the next turn.`,
  },
  {
    id: 'foresight',
    name: 'Foresight',
    kind: 'buff',
    describe: (n) => `Draws ${plural(n, 'additional card')} at the start of the next turn.`,
  },
  {
    id: 'mending',
    name: 'Mending',
    kind: 'buff',
    describe: (n) => `At the end of its turn, heals ${n} HP, then Mending decreases by 1.`,
    onTurnEnd: (n) => [{ kind: 'heal', amount: n, target: 'self' }],
    decayOnTurnEnd: 1,
  },
  {
    id: 'ward',
    name: 'Ward',
    kind: 'buff',
    describe: (n) => `Negates the next ${n === 1 ? 'debuff' : `${n} debuffs`} applied to it.`,
  },
  {
    id: 'ascension',
    name: 'Ascendant',
    kind: 'buff',
    describe: (n) => `At the end of its turn, gains ${n} Might.`,
    onTurnEnd: (n) => [{ kind: 'status', status: 'might', amount: n, target: 'self' }],
  },
  {
    id: 'wrath',
    name: 'Wrath',
    kind: 'buff',
    describe: (n) => `Whenever you play a Skill, gains ${n} Might.`,
  },
  {
    id: 'lifesteal',
    name: 'Bloodthirst',
    kind: 'power',
    describe: (n) => `Whenever you deal unblocked attack damage, heal ${n} HP.`,
    powerText: (n) => `Whenever you deal unblocked attack damage, heal ${n} HP.`,
  },
  {
    id: 'ember_engine',
    name: 'Ember Engine',
    kind: 'power',
    describe: (n) => `At the start of your turn, gain ${n} Energy.`,
    powerText: (n) => `At the start of your turn, gain ${n} Energy.`,
    onTurnStart: (n) => [{ kind: 'energy', amount: n }],
  },
  {
    id: 'pyre_sigil',
    name: 'Pyre Sigil',
    kind: 'power',
    describe: (n) => `Whenever you apply Burn, apply ${n} additional Burn.`,
    powerText: (n) => `Whenever you apply Burn, apply ${n} additional Burn.`,
  },
  {
    id: 'rot_bloom',
    name: 'Rot Bloom',
    kind: 'power',
    describe: (n) => `At the start of your turn, apply ${n} Poison to ALL enemies.`,
    powerText: (n) => `At the start of your turn, apply ${n} Poison to ALL enemies.`,
    onTurnStart: (n) => [{ kind: 'status', status: 'poison', amount: n, target: 'allOpponents' }],
  },
  {
    id: 'veil_communion',
    name: 'Veil Communion',
    kind: 'power',
    describe: (n) => `Whenever you Exhaust a card, draw ${plural(n, 'card')}.`,
    powerText: (n) => `Whenever you Exhaust a card, draw ${plural(n, 'card')}.`,
  },
  {
    id: 'cinder_familiar',
    name: 'Cinder Familiar',
    kind: 'power',
    describe: (n) => `Whenever you Exhaust a card, apply ${n} Burn to a random enemy.`,
    powerText: (n) => `Whenever you Exhaust a card, apply ${n} Burn to a random enemy.`,
  },
  {
    id: 'shield_creed',
    name: 'Shieldbreaker Creed',
    kind: 'power',
    describe: (n) => `Whenever you gain Block from a card, deal ${n} damage to a random enemy.`,
    powerText: (n) => `Whenever you gain Block from a card, deal ${n} damage to a random enemy.`,
  },
  {
    id: 'war_hymn',
    name: 'War Hymn',
    kind: 'power',
    describe: (n) => `At the start of your turn, gain ${n} Might.`,
    powerText: (n) => `At the start of your turn, gain ${n} Might.`,
    onTurnStart: (n) => [{ kind: 'status', status: 'might', amount: n, target: 'self' }],
  },
  {
    id: 'blood_pact',
    name: 'Blood Pact',
    kind: 'power',
    describe: (n) => `At the start of your turn, lose 2 HP and gain ${n} Energy.`,
    powerText: (n) => `At the start of your turn, lose 2 HP and gain ${n} Energy.`,
    onTurnStart: (n) => [
      { kind: 'loseHp', amount: 2, target: 'self' },
      { kind: 'energy', amount: n },
    ],
  },
  {
    id: 'martyrdom',
    name: 'Martyrdom',
    kind: 'power',
    describe: (n) => `Whenever you lose HP from a card, gain ${n} Might.`,
    powerText: (n) => `Whenever you lose HP from a card, gain ${n} Might.`,
  },
  {
    id: 'deathless_vow',
    name: 'Deathless Vow',
    kind: 'power',
    describe: (n) => `The next time you would die this combat, heal to ${n} HP instead.`,
    powerText: (n) => `The next time you would die this combat, heal to ${n} HP instead.`,
  },
  {
    id: 'undying_flame',
    name: 'Undying Flame',
    kind: 'power',
    flag: true,
    describe: () => 'Burn on enemies decreases by 1 each turn instead of being halved.',
    powerText: () => 'Burn on enemies decreases by 1 each turn instead of being halved.',
  },
  {
    id: 'grave_feast',
    name: 'Grave Feast',
    kind: 'power',
    describe: (n) => `Whenever an enemy dies, gain 1 Energy and draw ${plural(n, 'card')}.`,
    powerText: (n) => `Whenever an enemy dies, gain 1 Energy and draw ${plural(n, 'card')}.`,
  },
  {
    id: 'shroud',
    name: 'Veil Shroud',
    kind: 'mechanic',
    describe: (n) => `Cannot lose more than ${n} HP during a single player turn.`,
  },
  {
    id: 'heat',
    name: 'Heat',
    kind: 'mechanic',
    describe: (n) => `Molten core at ${n}/4 Heat. At 4 Heat it prepares an Eruption.`,
  },
  {
    id: 'undying',
    name: 'Undying',
    kind: 'mechanic',
    flag: true,
    describe: () => 'The first time it would die, it rises again with half its Max HP.',
  },
  {
    id: 'brood',
    name: 'Brood',
    kind: 'mechanic',
    describe: (n) => `At the end of its turn, gains ${n} Block for each living Murkling.`,
    onTurnEnd: (n) => [{ kind: 'block', amount: { scalar: 'livingMinions', mult: n }, target: 'self' }],
  },
];

export const STATUSES: Record<StatusId, StatusDef> = Object.fromEntries(DEFS.map((d) => [d.id, d])) as Record<
  StatusId,
  StatusDef
>;

export function statusDef(id: StatusId): StatusDef {
  const def = STATUSES[id];
  if (!def) throw new Error(`Unknown status ${id}`);
  return def;
}

export function isDebuff(id: StatusId): boolean {
  return STATUSES[id]?.kind === 'debuff';
}

/** Display order: mechanics first, then powers, buffs, debuffs. */
export function statusSortKey(id: StatusId): number {
  const order: Record<StatusKind, number> = { mechanic: 0, power: 1, buff: 2, debuff: 3 };
  return order[STATUSES[id].kind];
}
