import type { CardDef } from '../../engine/types';
import { apply, block, defineCard, dmg, draw, energy, heal, loseHp, scaled } from '../dsl';
import { u } from '../dsl';

export const NEUTRAL_CARDS: CardDef[] = [
  defineCard(
    { id: 'n_flash_of_insight', name: 'Flash of Insight', pool: 'neutral', type: 'skill', rarity: 'common', art: { motif: 'eye', secondary: 'starburst', palette: 'gold', scene: 'none' } },
    (up) => ({ cost: 0, target: 'none', exhaust: true, effects: [draw(u(up, 2, 3))] }),
  ),
  defineCard(
    { id: 'n_veilfire_flask', name: 'Veilfire Flask', pool: 'neutral', type: 'skill', rarity: 'common', art: { motif: 'vial', secondary: 'flame', palette: 'veil', scene: 'none' } },
    (up) => ({ cost: 1, target: 'none', exhaust: true, effects: [apply('burn', u(up, 4, 6), 'allOpponents'), apply('weak', 1, 'allOpponents')] }),
  ),
  defineCard(
    { id: 'n_wanderers_resolve', name: "Wanderer's Resolve", pool: 'neutral', type: 'skill', rarity: 'common', art: { motif: 'lantern', palette: 'gold', scene: 'mountains' } },
    (up) => ({ cost: 1, target: 'none', retain: true, effects: [block(u(up, 8, 11))] }),
  ),
  defineCard(
    { id: 'n_mercurial_shard', name: 'Mercurial Shard', pool: 'neutral', type: 'skill', rarity: 'uncommon', art: { motif: 'starburst', secondary: 'ember_orb', palette: 'gold', scene: 'void' } },
    (up) => ({ cost: 0, target: 'none', exhaust: true, effects: [energy(u(up, 1, 2))] }),
  ),
  defineCard(
    { id: 'n_second_breath', name: 'Second Breath', pool: 'neutral', type: 'skill', rarity: 'uncommon', art: { motif: 'heart', secondary: 'wing', palette: 'gold', scene: 'shrine' } },
    (up) => ({ cost: 1, target: 'none', exhaust: true, effects: [heal(u(up, 5, 8)), block(u(up, 5, 8))] }),
  ),
  defineCard(
    { id: 'n_forbidden_edge', name: 'Forbidden Edge', pool: 'neutral', type: 'attack', rarity: 'rare', art: { motif: 'greatsword', secondary: 'veil_eye', palette: 'void', scene: 'void' }, flavor: 'It cuts both ways. It always does.' },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(u(up, 15, 20)), { kind: 'addCard', card: 's_ashfall', count: 1, to: 'discard' }] }),
  ),
  defineCard(
    { id: 'n_pilgrims_toll', name: "Pilgrim's Toll", pool: 'neutral', type: 'attack', rarity: 'uncommon', art: { motif: 'coin', secondary: 'sword', palette: 'gold', scene: 'ruins' } },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(scaled('handSize', { base: u(up, 4, 6), mult: 2 }))] }),
  ),
  defineCard(
    { id: 'n_strangers_gift', name: "Stranger's Gift", pool: 'neutral', type: 'skill', rarity: 'special', art: { motif: 'hand', secondary: 'coin', palette: 'gold', scene: 'none' }, flavor: 'Given freely, by someone who had nothing.' },
    (up) => ({ cost: 0, target: 'none', retain: true, effects: [block(u(up, 4, 6)), draw(u(up, 1, 2))] }),
  ),
  defineCard(
    { id: 'n_duelists_salute', name: "Duelist's Salute", pool: 'neutral', type: 'attack', rarity: 'special', art: { motif: 'sword', secondary: 'banner', palette: 'gold', scene: 'graveyard' } },
    (up) => ({ cost: 1, target: 'enemy', innate: true, effects: [dmg(u(up, 9, 12)), apply('vulnerable', 1)] }),
  ),
];

export const CURSE_CARDS: CardDef[] = [
  defineCard(
    { id: 'c_doubt', name: 'Doubt', pool: 'curse', type: 'curse', rarity: 'special', art: { motif: 'mask', palette: 'void', scene: 'void' }, flavor: 'Was any of it worth it?' },
    () => ({ cost: 0, target: 'none', unplayable: true, effects: [], inHandEndOfTurn: [apply('weak', 1, 'self')] }),
    false,
  ),
  defineCard(
    { id: 'c_ashen_rot', name: 'Ashen Rot', pool: 'curse', type: 'curse', rarity: 'special', art: { motif: 'spores', secondary: 'skull', palette: 'rot', scene: 'graveyard' } },
    () => ({ cost: 0, target: 'none', unplayable: true, effects: [], inHandEndOfTurn: [loseHp(2)] }),
    false,
  ),
  defineCard(
    { id: 'c_guilt', name: 'Guilt', pool: 'curse', type: 'curse', rarity: 'special', art: { motif: 'chains', palette: 'iron', scene: 'none' }, flavor: 'Heavier than any armour.' },
    () => ({ cost: 0, target: 'none', unplayable: true, effects: [] }),
    false,
  ),
  defineCard(
    { id: 'c_shame', name: 'Shame', pool: 'curse', type: 'curse', rarity: 'special', art: { motif: 'broken_crown', palette: 'bone', scene: 'ruins' } },
    () => ({ cost: 0, target: 'none', unplayable: true, innate: true, effects: [] }),
    false,
  ),
];

export const STATUS_CARDS: CardDef[] = [
  defineCard(
    { id: 's_ashfall', name: 'Ashfall', pool: 'status', type: 'status', rarity: 'special', art: { motif: 'eclipse', palette: 'iron', scene: 'ruins' }, flavor: 'Grey flakes settle on everything.' },
    () => ({ cost: 0, target: 'none', unplayable: true, ethereal: true, effects: [] }),
    false,
  ),
  defineCard(
    { id: 's_cinder', name: 'Cinder', pool: 'status', type: 'status', rarity: 'special', art: { motif: 'ember_orb', palette: 'ember', scene: 'none' } },
    () => ({ cost: 1, target: 'none', exhaust: true, effects: [], inHandEndOfTurn: [loseHp(3)] }),
    false,
  ),
];
