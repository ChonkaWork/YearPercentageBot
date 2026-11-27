import type { CardDef } from '../../engine/types';
import { C, apply, block, defineCard, dmg, dmgAll, draw, gain, scaled, u } from '../dsl';

const W = 'witch' as const;

export const WITCH_CARDS: CardDef[] = [
  // ----- starters -----
  defineCard(
    { id: 'w_ember_bolt', name: 'Ember Bolt', pool: W, type: 'attack', rarity: 'starter', art: { motif: 'ember_orb', palette: 'ember', scene: 'void' }, flavor: 'A spark is a promise.' },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(u(up, 4, 5)), apply('burn', u(up, 2, 3))] }),
  ),
  defineCard(
    { id: 'w_veil_ward', name: 'Veil Ward', pool: W, type: 'skill', rarity: 'starter', art: { motif: 'veil_eye', palette: 'veil', scene: 'void' } },
    (up) => ({ cost: 1, target: 'none', effects: [block(u(up, 5, 8))] }),
  ),
  defineCard(
    { id: 'w_ash_strike', name: 'Ash Strike', pool: W, type: 'attack', rarity: 'starter', art: { motif: 'dagger', secondary: 'flame', palette: 'ember', scene: 'ruins' }, flavor: 'Strike where it already burns.' },
    (up) => ({
      cost: 1,
      target: 'enemy',
      effects: [dmg(u(up, 7, 9), { bonus: { if: C.targetHas('burn'), amount: u(up, 4, 5) } })],
    }),
  ),
  defineCard(
    { id: 'w_hex_needle', name: 'Hex Needle', pool: W, type: 'skill', rarity: 'starter', art: { motif: 'vial', secondary: 'dagger', palette: 'rot', scene: 'forest' } },
    (up) => ({ cost: 0, target: 'enemy', effects: [apply('poison', u(up, 3, 4))] }),
  ),
  defineCard(
    { id: 'w_unravel', name: 'Unravel', pool: W, type: 'skill', rarity: 'starter', art: { motif: 'tome', secondary: 'veil_eye', palette: 'veil', scene: 'void' }, flavor: 'Pull one thread and the whole spell comes loose.' },
    (up) => ({ cost: 0, target: 'none', effects: [draw(u(up, 2, 3)), { kind: 'choose', action: 'exhaust', count: 1 }] }),
  ),

  // ----- common -----
  defineCard(
    { id: 'w_kindle', name: 'Kindle', pool: W, type: 'skill', rarity: 'common', art: { motif: 'candle', palette: 'ember', scene: 'shrine' } },
    (up) => ({ cost: 0, target: 'enemy', effects: [apply('burn', u(up, 3, 5))] }),
  ),
  defineCard(
    { id: 'w_venom_lash', name: 'Venom Lash', pool: W, type: 'attack', rarity: 'common', art: { motif: 'serpent', palette: 'rot', scene: 'forest' } },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(u(up, 5, 6)), apply('poison', u(up, 3, 4))] }),
  ),
  defineCard(
    { id: 'w_cinder_storm', name: 'Cinder Storm', pool: W, type: 'attack', rarity: 'common', art: { motif: 'flame_ring', palette: 'ember', scene: 'mountains' } },
    (up) => ({ cost: 1, target: 'none', effects: [dmgAll(u(up, 3, 4)), apply('burn', u(up, 2, 3), 'allOpponents')] }),
  ),
  defineCard(
    { id: 'w_smoke_veil', name: 'Smoke Veil', pool: W, type: 'skill', rarity: 'common', art: { motif: 'censer', palette: 'veil', scene: 'cathedral' } },
    (up) => ({ cost: 1, target: 'enemy', effects: [block(u(up, 6, 8)), apply('weak', u(up, 1, 2))] }),
  ),
  defineCard(
    { id: 'w_ember_volley', name: 'Ember Volley', pool: W, type: 'attack', rarity: 'common', art: { motif: 'starburst', secondary: 'ember_orb', palette: 'ember', scene: 'void' } },
    (up) => ({ cost: 1, target: 'none', effects: [dmg(u(up, 3, 4), { hits: 3, target: 'randomOpponent' })] }),
  ),
  defineCard(
    { id: 'w_glimpse_beyond', name: 'Glimpse Beyond', pool: W, type: 'skill', rarity: 'common', art: { motif: 'eye', secondary: 'moon', palette: 'veil', scene: 'void' } },
    (up) => ({ cost: u(up, 1, 0), target: 'none', effects: [draw(3), { kind: 'choose', action: 'discard', count: 1 }] }),
  ),
  defineCard(
    { id: 'w_toxic_bloom', name: 'Toxic Bloom', pool: W, type: 'skill', rarity: 'common', art: { motif: 'spores', palette: 'rot', scene: 'forest' }, flavor: 'The Veil feeds the rot. The rot feeds on everything.' },
    (up) => ({ cost: 1, target: 'none', effects: [apply('poison', u(up, 3, 4), 'allOpponents')] }),
  ),
  defineCard(
    { id: 'w_ash_to_ash', name: 'Ash to Ash', pool: W, type: 'skill', rarity: 'common', art: { motif: 'hand', secondary: 'flame', palette: 'bone', scene: 'graveyard' } },
    (up) => ({ cost: 1, target: 'none', effects: [block(u(up, 8, 11)), { kind: 'choose', action: 'exhaust', count: 1 }] }),
  ),
  defineCard(
    { id: 'w_corrosive_bolt', name: 'Corrosive Bolt', pool: W, type: 'attack', rarity: 'common', art: { motif: 'vial', secondary: 'skull', palette: 'rot', scene: 'cavern' } },
    (up) => ({ cost: 1, target: 'enemy', effects: [dmg(scaled('targetPoison', { base: u(up, 4, 6) }))] }),
  ),

  // ----- uncommon -----
  defineCard(
    { id: 'w_conflagrate', name: 'Conflagrate', pool: W, type: 'attack', rarity: 'uncommon', art: { motif: 'flame', secondary: 'starburst', palette: 'ember', scene: 'ruins' }, flavor: 'All of it. At once.' },
    (up) => ({
      cost: 1,
      target: 'enemy',
      effects: [dmg(scaled('targetBurn', { mult: u(up, 2, 3) })), { kind: 'removeStatus', status: 'burn', target: 'target' }],
    }),
  ),
  defineCard(
    { id: 'w_rot_surge', name: 'Rot Surge', pool: W, type: 'skill', rarity: 'uncommon', art: { motif: 'cauldron', palette: 'rot', scene: 'cavern' } },
    (up) => ({ cost: u(up, 1, 0), target: 'enemy', exhaust: true, effects: [{ kind: 'multiplyStatus', status: 'poison', factor: 2, target: 'target' }] }),
  ),
  defineCard(
    { id: 'w_pyre_sigil', name: 'Pyre Sigil', pool: W, type: 'power', rarity: 'uncommon', art: { motif: 'rune_circle', secondary: 'flame', palette: 'ember', scene: 'shrine' } },
    (up) => ({ cost: 1, target: 'none', effects: [gain('pyre_sigil', u(up, 1, 2))] }),
  ),
  defineCard(
    { id: 'w_creeping_rot', name: 'Creeping Rot', pool: W, type: 'power', rarity: 'uncommon', art: { motif: 'spores', secondary: 'skull', palette: 'rot', scene: 'graveyard' } },
    (up) => ({ cost: 1, target: 'none', effects: [gain('rot_bloom', u(up, 2, 3))] }),
  ),
  defineCard(
    { id: 'w_veil_communion', name: 'Veil Communion', pool: W, type: 'power', rarity: 'uncommon', art: { motif: 'veil_eye', secondary: 'tome', palette: 'void', scene: 'void' }, flavor: 'What you give the Veil, it gives back. Changed.' },
    (up) => ({ cost: u(up, 1, 0), target: 'none', effects: [gain('veil_communion', 1)] }),
  ),
  defineCard(
    { id: 'w_wildfire', name: 'Wildfire', pool: W, type: 'skill', rarity: 'uncommon', art: { motif: 'flame_ring', secondary: 'tower', palette: 'ember', scene: 'forest' } },
    (up) => ({ cost: 2, target: 'none', effects: [apply('burn', u(up, 6, 8), 'allOpponents')] }),
  ),
  defineCard(
    { id: 'w_soul_ember', name: 'Soul Ember', pool: W, type: 'skill', rarity: 'uncommon', art: { motif: 'ember_orb', secondary: 'hand', palette: 'veil', scene: 'shrine' } },
    (up) => ({
      cost: u(up, 1, 0),
      target: 'none',
      effects: [{ kind: 'choose', action: 'exhaust', count: 1, perCard: [{ kind: 'energy', amount: scaled('chosenCost') }] }],
    }),
  ),
  defineCard(
    { id: 'w_withering_gaze', name: 'Withering Gaze', pool: W, type: 'skill', rarity: 'uncommon', art: { motif: 'eye', palette: 'void', scene: 'cathedral' } },
    (up) => ({ cost: 1, target: 'enemy', exhaust: true, effects: [apply('weak', u(up, 2, 3)), apply('vulnerable', u(up, 2, 3))] }),
  ),
  defineCard(
    { id: 'w_echo_of_ash', name: 'Echo of Ash', pool: W, type: 'skill', rarity: 'uncommon', art: { motif: 'hourglass', secondary: 'flame', palette: 'veil', scene: 'ruins' } },
    (up) => ({ cost: u(up, 1, 0), target: 'none', exhaust: true, effects: [{ kind: 'choose', action: 'retrieve', count: 1, costZero: true }] }),
  ),
  defineCard(
    { id: 'w_cinder_shell', name: 'Cinder Shell', pool: W, type: 'skill', rarity: 'uncommon', art: { motif: 'shield', secondary: 'flame', palette: 'ember', scene: 'cavern' } },
    (up) => ({ cost: 1, target: 'none', effects: [block(u(up, 8, 10), { if: C.anyOpponentHas('burn'), amount: u(up, 4, 5) })] }),
  ),

  // ----- rare -----
  defineCard(
    { id: 'w_ember_engine', name: 'Ember Engine', pool: W, type: 'power', rarity: 'rare', art: { motif: 'ember_orb', secondary: 'rune_circle', palette: 'gold', scene: 'cavern' }, flavor: 'A heart of coals, fed one breath at a time.' },
    (up) => ({ cost: u(up, 2, 1), target: 'none', effects: [gain('ember_engine', 1)] }),
  ),
  defineCard(
    { id: 'w_cinder_familiar', name: 'Cinder Familiar', pool: W, type: 'power', rarity: 'rare', art: { motif: 'raven', secondary: 'flame', palette: 'ember', scene: 'mountains' } },
    (up) => ({ cost: 1, target: 'none', effects: [gain('cinder_familiar', u(up, 3, 4))] }),
  ),
  defineCard(
    { id: 'w_undying_flame', name: 'Undying Flame', pool: W, type: 'power', rarity: 'rare', art: { motif: 'skull_flame', secondary: 'candle', palette: 'ember', scene: 'shrine' } },
    (up) => ({ cost: u(up, 2, 1), target: 'none', effects: [gain('undying_flame', 1)] }),
  ),
  defineCard(
    { id: 'w_veilstorm', name: 'Veilstorm', pool: W, type: 'attack', rarity: 'rare', art: { motif: 'eclipse', secondary: 'whirl', palette: 'void', scene: 'void' }, flavor: 'For a moment, the Veil answers to you.' },
    (up) => ({
      cost: 3,
      target: 'none',
      exhaust: true,
      effects: [dmgAll(u(up, 10, 13)), apply('burn', u(up, 5, 6), 'allOpponents'), apply('poison', u(up, 5, 6), 'allOpponents')],
    }),
  ),
  defineCard(
    { id: 'w_bane', name: 'Bane', pool: W, type: 'skill', rarity: 'rare', art: { motif: 'skull', secondary: 'vial', palette: 'rot', scene: 'graveyard' } },
    (up) => ({ cost: 2, target: 'enemy', effects: [apply('poison', u(up, 10, 13))] }),
  ),
  defineCard(
    { id: 'w_unmake', name: 'Unmake', pool: W, type: 'skill', rarity: 'rare', art: { motif: 'tome', secondary: 'flame', palette: 'ember', scene: 'void' } },
    (up) => ({
      cost: 1,
      target: 'none',
      effects: [{ kind: 'exhaustHand', filter: 'nonAttack', perCard: [apply('burn', u(up, 4, 6), 'randomOpponent')] }],
    }),
  ),
];
