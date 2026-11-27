import type { CardDef } from '../../engine/types';
import { C, apply, block, defineCard, dmg, dmgAll, draw, energy, gain, heal, loseHp, scaled, u } from '../dsl';

const G = 'gravebound' as const;

export const GRAVEBOUND_CARDS: CardDef[] = [
  // ----- starters -----
  defineCard(
    { id: 'g_rend', name: 'Rend', pool: G, type: 'attack', rarity: 'starter', art: { motif: 'claw', palette: 'blood', scene: 'graveyard' } },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(u(up, 6, 9))] }),
  ),
  defineCard(
    { id: 'g_bone_ward', name: 'Bone Ward', pool: G, type: 'skill', rarity: 'starter', art: { motif: 'ribcage', palette: 'bone', scene: 'graveyard' } },
    (up) => ({ cost: 1, target: 'none', effects: [block(u(up, 5, 8))] }),
  ),
  defineCard(
    { id: 'g_open_vein', name: 'Open Vein', pool: G, type: 'skill', rarity: 'starter', art: { motif: 'blood_drop', secondary: 'dagger', palette: 'blood', scene: 'none' }, flavor: 'The grave lends power. It always collects.' },
    (up) => ({ cost: 0, target: 'none', effects: [loseHp(3), energy(1), draw(u(up, 1, 2))] }),
  ),
  defineCard(
    { id: 'g_sanguine_lash', name: 'Sanguine Lash', pool: G, type: 'attack', rarity: 'starter', art: { motif: 'chains', secondary: 'blood_drop', palette: 'blood', scene: 'cavern' } },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(u(up, 6, 8)), heal(u(up, 2, 3))] }),
  ),

  // ----- common -----
  defineCard(
    { id: 'g_blood_price', name: 'Blood Price', pool: G, type: 'attack', rarity: 'common', art: { motif: 'dagger', secondary: 'blood_drop', palette: 'blood', scene: 'ruins' } },
    (up) => ({ cost: 0, target: 'enemy', effects: [loseHp(2), dmg(u(up, 9, 12))] }),
  ),
  defineCard(
    { id: 'g_leeching_claws', name: 'Leeching Claws', pool: G, type: 'attack', rarity: 'common', art: { motif: 'claw', secondary: 'heart', palette: 'blood', scene: 'forest' } },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(u(up, 3, 4), { hits: 3 }), heal(u(up, 2, 3))] }),
  ),
  defineCard(
    { id: 'g_grim_resolve', name: 'Grim Resolve', pool: G, type: 'skill', rarity: 'common', art: { motif: 'skull', secondary: 'shield', palette: 'bone', scene: 'graveyard' } },
    (up) => ({ cost: 1, target: 'none', effects: [block(u(up, 7, 9), { if: C.hpBelow(50), amount: u(up, 5, 6) })] }),
  ),
  defineCard(
    { id: 'g_blood_frenzy', name: 'Blood Frenzy', pool: G, type: 'skill', rarity: 'common', art: { motif: 'heart', secondary: 'flame', palette: 'blood', scene: 'none' } },
    (up) => ({ cost: 0, target: 'none', effects: [loseHp(2), gain('fervor', u(up, 3, 5))] }),
  ),
  defineCard(
    { id: 'g_reapers_swing', name: "Reaper's Swing", pool: G, type: 'attack', rarity: 'common', art: { motif: 'scythe', palette: 'bone', scene: 'graveyard' } },
    (up) => ({ cost: 2, target: 'none', effects: [dmgAll(u(up, 10, 13)), { kind: 'if', cond: C.killedAny, then: [energy(1)] }] }),
  ),
  defineCard(
    { id: 'g_grave_chill', name: 'Grave Chill', pool: G, type: 'skill', rarity: 'common', art: { motif: 'moon', secondary: 'coffin', palette: 'iron', scene: 'graveyard' } },
    (up) => ({ cost: 1, target: 'none', effects: [block(u(up, 6, 9)), apply('weak', 1, 'allOpponents')] }),
  ),
  defineCard(
    { id: 'g_desperate_strike', name: 'Desperate Strike', pool: G, type: 'attack', rarity: 'common', art: { motif: 'sword', secondary: 'blood_drop', palette: 'blood', scene: 'ruins' }, flavor: 'Closer to death, closer to the edge.' },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(scaled('missingHp', { base: u(up, 6, 8), div: u(up, 5, 4) }))] }),
  ),
  defineCard(
    { id: 'g_sacrificial_ward', name: 'Sacrificial Ward', pool: G, type: 'skill', rarity: 'common', art: { motif: 'ribcage', secondary: 'blood_drop', palette: 'blood', scene: 'shrine' } },
    (up) => ({ cost: 0, target: 'none', effects: [loseHp(3), block(u(up, 9, 12))] }),
  ),
  defineCard(
    { id: 'g_gash', name: 'Gash', pool: G, type: 'attack', rarity: 'common', art: { motif: 'claw', secondary: 'eye', palette: 'blood', scene: 'cavern' } },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(u(up, 7, 9)), apply('vulnerable', u(up, 1, 2))] }),
  ),

  // ----- uncommon -----
  defineCard(
    { id: 'g_martyrdom', name: 'Martyrdom', pool: G, type: 'power', rarity: 'uncommon', art: { motif: 'crown', secondary: 'thorn_vine', palette: 'blood', scene: 'cathedral' }, flavor: 'Every wound a coronation.' },
    (up) => ({ cost: u(up, 1, 0), target: 'none', effects: [gain('martyrdom', 1)] }),
  ),
  defineCard(
    { id: 'g_vampiric_hunger', name: 'Vampiric Hunger', pool: G, type: 'power', rarity: 'uncommon', art: { motif: 'chalice', secondary: 'blood_drop', palette: 'blood', scene: 'cathedral' } },
    (up) => ({ cost: u(up, 2, 1), target: 'none', effects: [gain('lifesteal', 1)] }),
  ),
  defineCard(
    { id: 'g_soul_harvest', name: 'Soul Harvest', pool: G, type: 'attack', rarity: 'uncommon', art: { motif: 'scythe', secondary: 'skull_flame', palette: 'veil', scene: 'graveyard' }, flavor: 'The Veil keeps the body. You keep the rest.' },
    (up) => ({ cost: 2, target: 'enemy', effects: [dmg(u(up, 13, 17)), { kind: 'if', cond: C.targetDead, then: [heal(u(up, 3, 5))] }] }),
  ),
  defineCard(
    { id: 'g_crimson_eclipse', name: 'Crimson Eclipse', pool: G, type: 'attack', rarity: 'uncommon', art: { motif: 'eclipse', palette: 'blood', scene: 'mountains' } },
    (up) => ({ cost: 2, target: 'none', effects: [dmgAll(scaled('hpLostThisTurn', { base: 5, mult: u(up, 2, 3) }))] }),
  ),
  defineCard(
    { id: 'g_hollow_pact', name: 'Hollow Pact', pool: G, type: 'skill', rarity: 'uncommon', art: { motif: 'hand', secondary: 'rune_circle', palette: 'void', scene: 'shrine' } },
    (up) => ({ cost: 1, target: 'none', exhaust: true, effects: [loseHp(u(up, 6, 4)), energy(2), draw(2)] }),
  ),
  defineCard(
    { id: 'g_dirge', name: 'Dirge', pool: G, type: 'attack', rarity: 'uncommon', art: { motif: 'bone', secondary: 'moon', palette: 'bone', scene: 'graveyard' } },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(u(up, 8, 11), { bonus: { if: C.hpBelow(50), amount: u(up, 8, 11) } })] }),
  ),
  defineCard(
    { id: 'g_grave_shroud', name: 'Grave Shroud', pool: G, type: 'skill', rarity: 'uncommon', art: { motif: 'coffin', palette: 'bone', scene: 'graveyard' } },
    (up) => ({ cost: 2, target: 'none', effects: [loseHp(2), block(u(up, 15, 19))] }),
  ),
  defineCard(
    { id: 'g_unholy_vigor', name: 'Unholy Vigor', pool: G, type: 'skill', rarity: 'uncommon', art: { motif: 'heart', secondary: 'spores', palette: 'rot', scene: 'forest' } },
    (up) => ({ cost: 1, target: 'none', exhaust: true, effects: [heal(u(up, 6, 9))] }),
  ),
  defineCard(
    { id: 'g_carrion_feast', name: 'Carrion Feast', pool: G, type: 'attack', rarity: 'uncommon', art: { motif: 'skull', secondary: 'bone', palette: 'blood', scene: 'cavern' } },
    (up) => ({
      cost: 2,
      target: 'enemy',
      exhaust: true,
      effects: [dmg(u(up, 11, 14)), { kind: 'if', cond: C.targetDead, then: [{ kind: 'maxHp', amount: u(up, 3, 4) }] }],
    }),
  ),
  defineCard(
    { id: 'g_flaying_flurry', name: 'Flaying Flurry', pool: G, type: 'attack', rarity: 'uncommon', art: { motif: 'dagger', secondary: 'whirl', palette: 'blood', scene: 'ruins' } },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(u(up, 2, 3), { hits: 4 })] }),
  ),

  // ----- rare -----
  defineCard(
    { id: 'g_deathless_vow', name: 'Deathless Vow', pool: G, type: 'power', rarity: 'rare', art: { motif: 'skull', secondary: 'crown', palette: 'gold', scene: 'cathedral' }, flavor: 'Not yet.' },
    (up) => ({ cost: 2, target: 'none', effects: [gain('deathless_vow', u(up, 12, 20))] }),
  ),
  defineCard(
    { id: 'g_covenant_of_blood', name: 'Covenant of Blood', pool: G, type: 'power', rarity: 'rare', art: { motif: 'chalice', secondary: 'rune_circle', palette: 'blood', scene: 'shrine' } },
    (up) => ({ cost: u(up, 1, 0), target: 'none', effects: [gain('blood_pact', 1)] }),
  ),
  defineCard(
    { id: 'g_last_rites', name: 'Last Rites', pool: G, type: 'attack', rarity: 'rare', art: { motif: 'coffin', secondary: 'candle', palette: 'bone', scene: 'graveyard' }, flavor: 'Read them for the living.' },
    (up) => ({ cost: u(up, 2, 1), target: 'enemy', exhaust: true, effects: [dmg(scaled('missingHp'))] }),
  ),
  defineCard(
    { id: 'g_grave_feast', name: 'Grave Feast', pool: G, type: 'power', rarity: 'rare', art: { motif: 'chalice', secondary: 'skull', palette: 'void', scene: 'graveyard' } },
    (up) => ({ cost: 1, target: 'none', effects: [gain('grave_feast', u(up, 1, 2))] }),
  ),
  defineCard(
    { id: 'g_bloodstorm', name: 'Bloodstorm', pool: G, type: 'attack', rarity: 'rare', art: { motif: 'whirl', secondary: 'blood_drop', palette: 'blood', scene: 'void' } },
    (up) => ({
      cost: 'X',
      target: 'none',
      effects: [dmg(u(up, 6, 8), { hits: scaled('x'), target: 'randomOpponent' }), heal(scaled('x', { mult: 2 }))],
    }),
  ),
];
