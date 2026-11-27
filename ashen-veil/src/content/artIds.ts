/**
 * Central registry of every visual asset identifier used by content.
 * Content definitions reference art only through these ids, and the UI art
 * layer provides an implementation for every id (enforced by Record<Id, ...> types).
 */

/** Full-figure portraits for heroes, enemies, bosses and NPCs. */
export const PORTRAIT_IDS = [
  // heroes
  'knight',
  'witch',
  'gravebound',
  // act I normal enemies
  'cinder_hound',
  'hollow_sentinel',
  'veil_acolyte',
  'bone_rat',
  'ash_wraith',
  'rot_shambler',
  'grave_caller',
  'risen_bones',
  // act II normal enemies
  'veil_stalker',
  'pale_inquisitor',
  'chimera_horror',
  // elites
  'fallen_paladin',
  'veil_matron',
  'veil_wisp',
  'ashen_behemoth',
  'veil_revenant',
  // bosses
  'cinder_colossus',
  'murk_mother',
  'murkling',
  'pale_sovereign',
  // npc
  'merchant',
] as const;
export type PortraitId = (typeof PORTRAIT_IDS)[number];

/** Symbolic motifs drawn in the foreground of card / event illustrations. */
export const MOTIF_IDS = [
  'sword',
  'twin_swords',
  'greatsword',
  'shield',
  'tower_shield',
  'helm',
  'gauntlet',
  'spear',
  'axe',
  'scythe',
  'dagger',
  'claw',
  'flame',
  'flame_ring',
  'ember_orb',
  'skull',
  'skull_flame',
  'bone',
  'ribcage',
  'heart',
  'blood_drop',
  'chalice',
  'eye',
  'veil_eye',
  'moon',
  'eclipse',
  'rune_circle',
  'tome',
  'vial',
  'censer',
  'chains',
  'crown',
  'broken_crown',
  'hourglass',
  'candle',
  'lantern',
  'raven',
  'serpent',
  'thorn_vine',
  'spores',
  'hand',
  'mask',
  'tower',
  'wing',
  'starburst',
  'whirl',
  'coffin',
  'cauldron',
  'key',
  'chest',
  'dice',
  'coin',
  'mirror',
  'banner',
] as const;
export type MotifId = (typeof MOTIF_IDS)[number];

/** Colour palettes for procedural illustrations. */
export const PALETTE_IDS = ['ember', 'veil', 'blood', 'bone', 'rot', 'iron', 'void', 'gold'] as const;
export type PaletteId = (typeof PALETTE_IDS)[number];

/** Background scene silhouettes for card / event illustrations. */
export const SCENE_IDS = [
  'ruins',
  'cathedral',
  'forest',
  'void',
  'mountains',
  'graveyard',
  'shrine',
  'cavern',
  'none',
] as const;
export type SceneId = (typeof SCENE_IDS)[number];

/** Icons for relics. */
export const RELIC_ICON_IDS = [
  'oathbound_aegis',
  'cindered_grimoire',
  'ossuary_heart',
  'blackened_heart',
  'ember_compass',
  'iron_locket',
  'wayfarer_lantern',
  'rusted_spur',
  'cracked_hourglass',
  'gilded_tooth',
  'witch_eye_pendant',
  'grave_moss_charm',
  'broken_crown',
  'thorn_bracer',
  'venom_gland',
  'phoenix_cinder',
  'funeral_bell',
  'sanguine_chalice',
  'pilgrim_censer',
  'glass_sigil',
  'ashen_phylactery',
  'eternal_brazier',
  'warden_sigil',
  'crown_of_cinders',
  'veil_shard',
  'grim_covenant',
  'seer_mantle',
  'stranger_ring',
  'duelist_favor',
] as const;
export type RelicIconId = (typeof RELIC_ICON_IDS)[number];

/** Icons for combat statuses (buffs, debuffs, powers, boss mechanics). */
export const STATUS_ICON_IDS = [
  'might',
  'resolve',
  'vulnerable',
  'weak',
  'brittle',
  'poison',
  'burn',
  'riposte',
  'bulwark',
  'fortress',
  'fervor',
  'charged',
  'foresight',
  'mending',
  'ward',
  'ascension',
  'wrath',
  'lifesteal',
  'ember_engine',
  'pyre_sigil',
  'rot_bloom',
  'veil_communion',
  'cinder_familiar',
  'shield_creed',
  'war_hymn',
  'blood_pact',
  'martyrdom',
  'deathless_vow',
  'undying_flame',
  'grave_feast',
  'shroud',
  'heat',
  'undying',
  'brood',
] as const;
export type StatusIconId = (typeof STATUS_ICON_IDS)[number];

/** Enemy intent icons. */
export const INTENT_ICON_IDS = [
  'attack',
  'defend',
  'buff',
  'debuff',
  'attack_debuff',
  'attack_defend',
  'summon',
  'charge',
  'heal',
  'unknown',
] as const;
export type IntentIconId = (typeof INTENT_ICON_IDS)[number];

/** Map node icons. */
export const NODE_ICON_IDS = ['combat', 'elite', 'event', 'shop', 'rest', 'treasure', 'boss'] as const;
export type NodeIconId = (typeof NODE_ICON_IDS)[number];

/** Generic UI icons. */
export const UI_ICON_IDS = [
  'energy',
  'gold',
  'hp',
  'block',
  'deck',
  'draw_pile',
  'discard_pile',
  'exhaust_pile',
  'map',
  'settings',
  'close',
  'sound',
  'music',
  'lock',
  'star',
  'upgrade',
  'remove',
  'flag',
  'skull',
] as const;
export type UiIconId = (typeof UI_ICON_IDS)[number];

/** Full-screen environment backdrops. */
export const BACKDROP_IDS = ['menu', 'marches', 'reach', 'sanctum', 'camp'] as const;
export type BackdropId = (typeof BACKDROP_IDS)[number];
