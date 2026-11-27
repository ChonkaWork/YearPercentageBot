/**
 * Centralized balance constants. Tuning numbers live here, not scattered in rules code.
 */
export const BALANCE = {
  hand: {
    drawPerTurn: 5,
    maxHandSize: 10,
  },
  energy: {
    base: 3,
  },
  damage: {
    weakMultiplier: 0.75,
    vulnerableMultiplier: 1.5,
    brittleMultiplier: 0.75,
  },
  map: {
    cols: 7,
    pathsPerAct: 6,
    /** Row layout: rows 0..6 act I (row 6 rest), row 7 warden, rows 8..13 act II (row 13 rest), row 14 final boss. */
    actOneRows: 7,
    actTwoRows: 6,
  },
  rest: {
    healPercent: 30,
    purgeHpCost: 8,
  },
  rewards: {
    goldNormal: [12, 20] as [number, number],
    goldElite: [28, 38] as [number, number],
    goldWarden: [70, 85] as [number, number],
    goldTreasure: [30, 50] as [number, number],
    cardChoices: 3,
    /** Rarity weights (percent) for card rewards. */
    rarityNormal: { common: 60, uncommon: 34, rare: 6 },
    rarityElite: { common: 45, uncommon: 40, rare: 15 },
    rareOffsetStep: 1,
    rareOffsetMax: 15,
    actTwoUpgradeChance: 0.15,
    wardenHealPercent: 50,
  },
  shop: {
    cardPrice: { common: [42, 52], uncommon: [66, 80], rare: [125, 150] } as Record<
      'common' | 'uncommon' | 'rare',
      [number, number]
    >,
    neutralMarkup: 1.15,
    relicPrice: { common: [115, 140], uncommon: [150, 180], rare: [210, 250] } as Record<
      'common' | 'uncommon' | 'rare',
      [number, number]
    >,
    salePercent: 50,
    removalBase: 60,
    removalStep: 25,
  },
  vials: {
    slots: 3,
    starter: 'mending_tincture',
    dropChance: { normal: 26, elite: 50, boss: 100 },
    pityStep: 10,
    rarity: { common: 65, uncommon: 27, rare: 8 },
    price: { common: [36, 46], uncommon: [58, 70], rare: [88, 104] },
    shopCount: 2,
  },
  dread: {
    max: 5,
    eliteHpScale: 1.15,
    eliteStartMight: 1,
    normalHpScale: 1.1,
    goldScale: 0.8,
    restHealPercent: 22,
    startCurse: 'c_doubt',
    bossHpScale: 1.12,
    bossStartMight: 1,
    wardenHealPercent: 25,
    startMaxHpDelta: -8,
    vialSlotDelta: -1,
  },
  run: {
    startingGold: 99,
    easyCombats: 2,
  },
} as const;
