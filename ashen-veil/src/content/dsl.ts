/**
 * Small builder helpers for writing content definitions compactly.
 * They only construct typed data; all behaviour lives in the engine resolver.
 */
import type {
  CardArtSpec,
  CardDef,
  CardPool,
  CardRarity,
  CardSpec,
  CardType,
  Condition,
  Effect,
  ScalarId,
  StatusId,
  TargetSel,
  UnlockReq,
  Value,
} from '../engine/types';

export const scaled = (scalar: ScalarId, opts: { base?: number; mult?: number; div?: number; max?: number } = {}): Value => ({
  scalar,
  ...opts,
});

export const dmg = (
  amount: Value,
  opts: { hits?: Value; target?: TargetSel; bonus?: { if: Condition; amount: Value } } = {},
): Effect => ({ kind: 'damage', amount, ...opts });

export const dmgAll = (amount: Value, hits?: Value): Effect => ({ kind: 'damage', amount, target: 'allOpponents', hits });

export const block = (amount: Value, bonus?: { if: Condition; amount: Value }): Effect => ({
  kind: 'block',
  amount,
  target: 'self',
  bonus,
});

export const apply = (status: StatusId, amount: Value, target: TargetSel = 'target'): Effect => ({
  kind: 'status',
  status,
  amount,
  target,
});

export const gain = (status: StatusId, amount: Value): Effect => apply(status, amount, 'self');

export const draw = (amount: Value): Effect => ({ kind: 'draw', amount });
export const energy = (amount: Value): Effect => ({ kind: 'energy', amount });
export const heal = (amount: Value): Effect => ({ kind: 'heal', amount, target: 'self' });
export const loseHp = (amount: Value): Effect => ({ kind: 'loseHp', amount, target: 'self' });
export const when = (cond: Condition, then: Effect[], otherwise?: Effect[]): Effect => ({
  kind: 'if',
  cond,
  then,
  else: otherwise,
});

export const C = {
  targetHas: (status: StatusId, min?: number): Condition => ({ kind: 'targetHas', status, min }),
  selfHas: (status: StatusId, min?: number): Condition => ({ kind: 'selfHas', status, min }),
  targetDead: { kind: 'targetDead' } as Condition,
  killedAny: { kind: 'killedAny' } as Condition,
  hpBelow: (percent: number): Condition => ({ kind: 'selfHpBelow', percent }),
  intendsAttack: { kind: 'targetIntendsAttack' } as Condition,
  powerActive: { kind: 'powerActive' } as Condition,
  anyOpponentHas: (status: StatusId): Condition => ({ kind: 'anyOpponentHas', status }),
};

export interface CardMeta {
  id: string;
  name: string;
  pool: CardPool;
  type: CardType;
  rarity: CardRarity;
  art: CardArtSpec;
  flavor?: string;
  unlock?: UnlockReq;
}

/**
 * Define a card from a spec builder. The builder receives `true` for the upgraded version.
 * Pass `upgradable: false` for curses and status cards.
 */
export function defineCard(meta: CardMeta, build: (upgraded: boolean) => CardSpec, upgradable = true): CardDef {
  return {
    ...meta,
    base: build(false),
    upgraded: upgradable ? build(true) : null,
  };
}

/** Pick between base and upgraded values. */
export const u = <T>(isUpgraded: boolean, base: T, upgraded: T): T => (isUpgraded ? upgraded : base);
