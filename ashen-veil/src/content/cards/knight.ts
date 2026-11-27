import type { CardDef } from '../../engine/types';
import { C, apply, block, defineCard, dmg, dmgAll, draw, gain, scaled, u } from '../dsl';

const K = 'knight' as const;

export const KNIGHT_CARDS: CardDef[] = [
  // ----- starters -----
  defineCard(
    { id: 'k_sunder', name: 'Sunder', pool: K, type: 'attack', rarity: 'starter', art: { motif: 'sword', palette: 'ember', scene: 'ruins' }, flavor: 'The first lesson of the Oath: strike true.' },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(u(up, 6, 9))] }),
  ),
  defineCard(
    { id: 'k_raise_shield', name: 'Raise Shield', pool: K, type: 'skill', rarity: 'starter', art: { motif: 'shield', palette: 'iron', scene: 'cathedral' }, flavor: 'Old steel remembers every blow it turned.' },
    (up) => ({ cost: 1, target: 'none', effects: [block(u(up, 5, 8))] }),
  ),
  defineCard(
    { id: 'k_crushing_blow', name: 'Crushing Blow', pool: K, type: 'attack', rarity: 'starter', art: { motif: 'gauntlet', secondary: 'starburst', palette: 'ember', scene: 'mountains' } },
    (up) => ({ cost: 2, target: 'enemy', effects: [dmg(u(up, 8, 10)), apply('vulnerable', u(up, 2, 3))] }),
  ),
  defineCard(
    { id: 'k_shield_bash', name: 'Shield Bash', pool: K, type: 'attack', rarity: 'starter', art: { motif: 'tower_shield', secondary: 'starburst', palette: 'iron', scene: 'ruins' }, flavor: 'A wall is also a hammer.' },
    (up) => ({ cost: u(up, 1, 0), target: 'enemy', effects: [dmg(scaled('selfBlock'))] }),
  ),

  // ----- common -----
  defineCard(
    { id: 'k_iron_cleave', name: 'Iron Cleave', pool: K, type: 'attack', rarity: 'common', art: { motif: 'axe', palette: 'ember', scene: 'ruins' } },
    (up) => ({ cost: 1, target: 'none', effects: [dmgAll(u(up, 8, 11))] }),
  ),
  defineCard(
    { id: 'k_guarded_advance', name: 'Guarded Advance', pool: K, type: 'attack', rarity: 'common', art: { motif: 'sword', secondary: 'shield', palette: 'iron', scene: 'mountains' } },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(u(up, 5, 7)), block(u(up, 5, 7))] }),
  ),
  defineCard(
    { id: 'k_twin_edge', name: 'Twin Edge', pool: K, type: 'attack', rarity: 'common', art: { motif: 'twin_swords', palette: 'ember', scene: 'cathedral' } },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(u(up, 5, 7), { hits: 2 })] }),
  ),
  defineCard(
    { id: 'k_brace', name: 'Brace', pool: K, type: 'skill', rarity: 'common', art: { motif: 'tower_shield', palette: 'iron', scene: 'cathedral' } },
    (up) => ({ cost: 1, target: 'none', effects: [block(u(up, 7, 10)), draw(1)] }),
  ),
  defineCard(
    { id: 'k_thorned_mail', name: 'Thorned Mail', pool: K, type: 'skill', rarity: 'common', art: { motif: 'helm', secondary: 'thorn_vine', palette: 'iron', scene: 'forest' }, flavor: 'Every link a barb, every barb a grudge.' },
    (up) => ({ cost: 1, target: 'none', effects: [block(u(up, 5, 7)), gain('riposte', u(up, 1, 2))] }),
  ),
  defineCard(
    { id: 'k_hilt_smash', name: 'Hilt Smash', pool: K, type: 'attack', rarity: 'common', art: { motif: 'gauntlet', palette: 'iron', scene: 'ruins' } },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(u(up, 8, 10)), apply('weak', u(up, 1, 2))] }),
  ),
  defineCard(
    { id: 'k_vengeful_cut', name: 'Vengeful Cut', pool: K, type: 'attack', rarity: 'common', art: { motif: 'sword', secondary: 'thorn_vine', palette: 'blood', scene: 'ruins' } },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(scaled('selfRiposte', { base: u(up, 5, 7), mult: u(up, 3, 4) }))] }),
  ),
  defineCard(
    { id: 'k_whetstone', name: 'Whetstone', pool: K, type: 'skill', rarity: 'common', art: { motif: 'greatsword', secondary: 'starburst', palette: 'gold', scene: 'none' }, flavor: 'Steel sharpened on ash cuts deeper.' },
    (up) => ({
      cost: 1,
      target: 'none',
      effects: up ? [block(6), { kind: 'upgradeHand' }] : [block(4), { kind: 'choose', action: 'upgrade', count: 1 }],
    }),
  ),
  defineCard(
    { id: 'k_shield_wall', name: 'Shield Wall', pool: K, type: 'skill', rarity: 'common', art: { motif: 'tower_shield', secondary: 'banner', palette: 'iron', scene: 'mountains' } },
    (up) => ({ cost: 2, target: 'none', effects: [block(u(up, 13, 17))] }),
  ),

  // ----- uncommon -----
  defineCard(
    { id: 'k_iron_vigil', name: 'Iron Vigil', pool: K, type: 'power', rarity: 'uncommon', art: { motif: 'tower', palette: 'iron', scene: 'mountains' }, flavor: 'The watch never ends. Neither does the armour.' },
    (up) => ({ cost: 1, target: 'none', effects: [gain('bulwark', u(up, 3, 4))] }),
  ),
  defineCard(
    { id: 'k_riposte_stance', name: 'Riposte Stance', pool: K, type: 'power', rarity: 'uncommon', art: { motif: 'greatsword', secondary: 'whirl', palette: 'gold', scene: 'cathedral' } },
    (up) => ({ cost: 1, target: 'none', effects: [gain('riposte', u(up, 3, 4))] }),
  ),
  defineCard(
    { id: 'k_unyielding_slam', name: 'Unyielding Slam', pool: K, type: 'attack', rarity: 'uncommon', art: { motif: 'tower_shield', secondary: 'flame', palette: 'ember', scene: 'cavern' } },
    (up) => ({ cost: 2, target: 'enemy', effects: [block(u(up, 8, 11)), dmg(scaled('selfBlock'))] }),
  ),
  defineCard(
    { id: 'k_oath_of_embers', name: 'Oath of Embers', pool: K, type: 'power', rarity: 'uncommon', art: { motif: 'banner', secondary: 'flame', palette: 'ember', scene: 'ruins' }, flavor: 'Swear it on the last fire in the world.' },
    (up) => ({ cost: 1, target: 'none', effects: [gain('might', u(up, 2, 3))] }),
  ),
  defineCard(
    { id: 'k_fortify', name: 'Fortify', pool: K, type: 'skill', rarity: 'uncommon', art: { motif: 'tower', secondary: 'shield', palette: 'gold', scene: 'mountains' } },
    (up) => ({ cost: u(up, 2, 1), target: 'none', effects: [{ kind: 'multiplyBlock', factor: 2 }] }),
  ),
  defineCard(
    { id: 'k_punishing_counter', name: 'Punishing Counter', pool: K, type: 'attack', rarity: 'uncommon', art: { motif: 'sword', secondary: 'eye', palette: 'blood', scene: 'cathedral' } },
    (up) => ({
      cost: 1,
      target: 'enemy',
      effects: [dmg(u(up, 7, 9)), { kind: 'if', cond: C.intendsAttack, then: [apply('weak', u(up, 2, 3))] }],
    }),
  ),
  defineCard(
    { id: 'k_ashen_whirl', name: 'Ashen Whirl', pool: K, type: 'attack', rarity: 'uncommon', art: { motif: 'whirl', secondary: 'sword', palette: 'ember', scene: 'ruins' } },
    (up) => ({ cost: 'X', target: 'none', effects: [dmg(u(up, 6, 8), { hits: scaled('x'), target: 'allOpponents' })] }),
  ),
  defineCard(
    { id: 'k_breach', name: 'Breach', pool: K, type: 'skill', rarity: 'uncommon', art: { motif: 'spear', secondary: 'shield', palette: 'iron', scene: 'ruins' }, flavor: 'Find the seam. Open it.' },
    (up) => ({ cost: 1, target: 'enemy', effects: [{ kind: 'stripBlock', target: 'target' }, apply('vulnerable', u(up, 2, 3))] }),
  ),
  defineCard(
    { id: 'k_last_stand', name: 'Last Stand', pool: K, type: 'skill', rarity: 'uncommon', art: { motif: 'banner', secondary: 'skull', palette: 'blood', scene: 'graveyard' } },
    (up) => ({ cost: 1, target: 'none', effects: [block(u(up, 6, 8), { if: C.hpBelow(50), amount: u(up, 6, 8) })] }),
  ),

  // ----- rare -----
  defineCard(
    { id: 'k_unbroken_oath', name: 'Unbroken Oath', pool: K, type: 'power', rarity: 'rare', art: { motif: 'tower', secondary: 'crown', palette: 'gold', scene: 'cathedral' }, flavor: 'What was sworn in fire cannot be undone by ash.' },
    (up) => ({ cost: u(up, 3, 2), target: 'none', effects: [gain('fortress', 1)] }),
  ),
  defineCard(
    { id: 'k_shieldbreaker_creed', name: 'Shieldbreaker Creed', pool: K, type: 'power', rarity: 'rare', art: { motif: 'shield', secondary: 'starburst', palette: 'ember', scene: 'mountains' } },
    (up) => ({ cost: 2, target: 'none', effects: [gain('shield_creed', u(up, 4, 6))] }),
  ),
  defineCard(
    { id: 'k_war_hymn', name: 'War Hymn', pool: K, type: 'power', rarity: 'rare', art: { motif: 'banner', secondary: 'crown', palette: 'gold', scene: 'mountains' }, flavor: 'Sung by the dead, for the living.' },
    (up) => ({ cost: 3, target: 'none', effects: [gain('war_hymn', u(up, 2, 3))] }),
  ),
  defineCard(
    { id: 'k_impervious_vow', name: 'Impervious Vow', pool: K, type: 'skill', rarity: 'rare', art: { motif: 'shield', secondary: 'rune_circle', palette: 'gold', scene: 'cathedral' } },
    (up) => ({ cost: 2, target: 'none', exhaust: true, effects: [block(u(up, 28, 36))] }),
  ),
  defineCard(
    { id: 'k_titans_reckoning', name: "Titan's Reckoning", pool: K, type: 'attack', rarity: 'rare', art: { motif: 'greatsword', secondary: 'eclipse', palette: 'ember', scene: 'mountains' }, flavor: 'One swing, and the mountain kneels.' },
    (up) => ({ cost: 3, target: 'enemy', effects: [apply('vulnerable', 2), dmg(u(up, 22, 28))] }),
  ),
];
