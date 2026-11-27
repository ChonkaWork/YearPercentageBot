import type { EncounterDef, EnemyDef } from '../engine/types';
import { bag, cycle, opening, weighted } from './ai';
import { apply, block, dmg, gain } from './dsl';

const ENEMIES: EnemyDef[] = [
  // =========================================================================
  // ACT I — THE ASHEN MARCHES
  // =========================================================================
  {
    id: 'cinder_hound',
    name: 'Cinder Hound',
    lore: 'Once a shepherd’s dog. The Veil hollowed it out and filled the space with coals.',
    portrait: 'cinder_hound',
    kind: 'normal',
    size: 'medium',
    hp: [24, 28],
    moves: {
      bite: { id: 'bite', name: 'Searing Bite', intent: 'attack', effects: [dmg(7)] },
      pounce: { id: 'pounce', name: 'Pounce', intent: 'attack', effects: [dmg(4, { hits: 2 })] },
    },
    ai: weighted([
      { move: 'bite', weight: 55 },
      { move: 'pounce', weight: 45 },
    ]),
  },
  {
    id: 'hollow_sentinel',
    name: 'Hollow Sentinel',
    lore: 'Armour that kept standing guard long after the knight inside turned to ash.',
    portrait: 'hollow_sentinel',
    kind: 'normal',
    size: 'large',
    hp: [36, 40],
    moves: {
      brace: { id: 'brace', name: 'Brace', intent: 'defend', effects: [block(10)] },
      shield_strike: { id: 'shield_strike', name: 'Shield Strike', intent: 'attack_defend', effects: [dmg(6), block(6)] },
      crush: { id: 'crush', name: 'Hollow Crush', intent: 'attack', effects: [dmg(13)] },
    },
    ai: cycle(['shield_strike', 'brace', 'crush']),
  },
  {
    id: 'veil_acolyte',
    name: 'Veil Acolyte',
    lore: 'They tore out their eyes to see the Veil more clearly. It saw them first.',
    portrait: 'veil_acolyte',
    kind: 'normal',
    size: 'medium',
    hp: [30, 34],
    passives: ['Each Dark Gathering permanently strengthens its Veilbolt.'],
    moves: {
      hex: { id: 'hex', name: 'Hex', intent: 'debuff', effects: [apply('weak', 2)] },
      veilbolt: { id: 'veilbolt', name: 'Veilbolt', intent: 'attack', effects: [dmg(10)] },
      gather: { id: 'gather', name: 'Dark Gathering', intent: 'buff', effects: [gain('might', 3), block(5)] },
    },
    ai: cycle(['hex', 'veilbolt', 'gather', 'veilbolt']),
  },
  {
    id: 'bone_rat',
    name: 'Bone Rat',
    lore: 'They gnaw the dead clean, then start on the living.',
    portrait: 'bone_rat',
    kind: 'normal',
    size: 'small',
    hp: [11, 14],
    moves: {
      nibble: { id: 'nibble', name: 'Nibble', intent: 'attack', effects: [dmg(4)] },
      gnaw: { id: 'gnaw', name: 'Gnaw', intent: 'attack_debuff', effects: [dmg(3), apply('weak', 1)] },
    },
    ai: weighted([
      { move: 'nibble', weight: 60 },
      { move: 'gnaw', weight: 40 },
    ]),
  },
  {
    id: 'ash_wraith',
    name: 'Ash Wraith',
    lore: 'The memory of a pyre, still looking for something to burn.',
    portrait: 'ash_wraith',
    kind: 'normal',
    size: 'medium',
    hp: [22, 26],
    moves: {
      touch: {
        id: 'touch',
        name: 'Ashen Touch',
        intent: 'attack_debuff',
        effects: [dmg(5), { kind: 'addCard', card: 's_ashfall', count: 1, to: 'discard' }],
      },
      wail: { id: 'wail', name: 'Mournful Wail', intent: 'debuff', effects: [apply('weak', 1), apply('brittle', 2)] },
      rake: { id: 'rake', name: 'Cinder Rake', intent: 'attack', effects: [dmg(9)] },
    },
    ai: opening(
      ['touch'],
      weighted(
        [
          { move: 'touch', weight: 35 },
          { move: 'wail', weight: 25 },
          { move: 'rake', weight: 40 },
        ],
        1,
      ),
    ),
  },
  {
    id: 'rot_shambler',
    name: 'Rot Shambler',
    lore: 'A hill of the drowned dead, walking. Fungus blooms where it has passed.',
    portrait: 'rot_shambler',
    kind: 'normal',
    size: 'large',
    hp: [44, 48],
    moves: {
      spew: { id: 'spew', name: 'Spore Spew', intent: 'debuff', effects: [apply('poison', 4)] },
      crush: { id: 'crush', name: 'Crushing Mass', intent: 'attack', effects: [dmg(11)] },
      lurch: { id: 'lurch', name: 'Lurch', intent: 'buff', effects: [gain('might', 2), block(8)] },
    },
    ai: cycle(['spew', 'crush', 'lurch', 'crush']),
  },
  {
    id: 'grave_caller',
    name: 'Grave Caller',
    lore: 'He sings to the bones under the field. They always answer.',
    portrait: 'grave_caller',
    kind: 'normal',
    size: 'medium',
    hp: [32, 36],
    passives: ['Raises Risen Bones to fight for it (at most 2 at a time).'],
    moves: {
      raise: { id: 'raise', name: 'Raise the Dead', intent: 'summon', effects: [{ kind: 'summon', enemy: 'risen_bones', count: 1, max: 2 }] },
      bless: { id: 'bless', name: 'Grave Blessing', intent: 'buff', effects: [apply('might', 2, 'allAllies'), block(6)] },
      bolt: { id: 'bolt', name: 'Corpse Bolt', intent: 'attack_debuff', effects: [dmg(6), apply('weak', 1)] },
    },
    ai: (ctx) => {
      if (ctx.moveCount === 0) return 'raise';
      const last = ctx.history[ctx.history.length - 1];
      if (ctx.livingMinions < 2 && last !== 'raise' && ctx.rng() < 0.6) return 'raise';
      return last === 'bolt' ? 'bless' : 'bolt';
    },
  },
  {
    id: 'risen_bones',
    name: 'Risen Bones',
    lore: 'Rusted sword, borrowed purpose.',
    portrait: 'risen_bones',
    kind: 'minion',
    size: 'small',
    hp: [10, 12],
    moves: {
      slash: { id: 'slash', name: 'Rusted Slash', intent: 'attack', effects: [dmg(5)] },
      guard: { id: 'guard', name: 'Rattle Guard', intent: 'defend', effects: [block(5)] },
    },
    ai: weighted([
      { move: 'slash', weight: 70 },
      { move: 'guard', weight: 30 },
    ]),
  },

  // =========================================================================
  // ACT II — THE SHROUDED REACH
  // =========================================================================
  {
    id: 'veil_stalker',
    name: 'Veil Stalker',
    lore: 'It wears a porcelain face it took from a shrine. It moves between your heartbeats.',
    portrait: 'veil_stalker',
    kind: 'normal',
    size: 'large',
    hp: [46, 50],
    moves: {
      flurry: { id: 'flurry', name: 'Blade Flurry', intent: 'attack', effects: [dmg(3, { hits: 4 })] },
      step: { id: 'step', name: 'Shadowstep', intent: 'defend', effects: [block(14)] },
      hamstring: { id: 'hamstring', name: 'Hamstring', intent: 'attack_debuff', effects: [dmg(8), apply('weak', 2)] },
    },
    ai: bag(['flurry', 'step', 'hamstring']),
  },
  {
    id: 'pale_inquisitor',
    name: 'Pale Inquisitor',
    lore: 'Judge of the last cathedral. Every verdict is guilty. Every sentence is fire.',
    portrait: 'pale_inquisitor',
    kind: 'normal',
    size: 'large',
    hp: [52, 58],
    passives: ['After Preparing Judgement, it delivers a devastating Judgement next turn.'],
    moves: {
      brand: { id: 'brand', name: 'Searing Brand', intent: 'attack_debuff', effects: [dmg(8), apply('burn', 4)] },
      ward: { id: 'ward', name: 'Pious Ward', intent: 'defend', effects: [block(14), gain('mending', 3)] },
      prepare: { id: 'prepare', name: 'Preparing Judgement', intent: 'charge', effects: [block(6)] },
      judgement: { id: 'judgement', name: 'Judgement', intent: 'attack', effects: [dmg(22)] },
    },
    ai: cycle(['brand', 'ward', 'prepare', 'judgement']),
  },
  {
    id: 'chimera_horror',
    name: 'Chimeric Horror',
    lore: 'The Veil does not understand what animals are. It tried anyway.',
    portrait: 'chimera_horror',
    kind: 'normal',
    size: 'large',
    hp: [56, 60],
    startStatuses: { wrath: 1 },
    passives: ['Wrath: gains Might whenever you play a Skill.'],
    moves: {
      maul: { id: 'maul', name: 'Maul', intent: 'attack', effects: [dmg(11)] },
      bite: { id: 'bite', name: 'Twin Bite', intent: 'attack', effects: [dmg(5, { hits: 2 })] },
      roar: { id: 'roar', name: 'Discordant Roar', intent: 'debuff', effects: [apply('vulnerable', 2)] },
    },
    ai: opening(['maul'], bag(['bite', 'roar', 'maul'])),
  },

  // =========================================================================
  // ELITES
  // =========================================================================
  {
    id: 'fallen_paladin',
    name: 'Ser Morrow',
    title: 'the Fallen Paladin',
    lore: 'He swore to hold the gate until the Veil was driven back. He is still holding it.',
    portrait: 'fallen_paladin',
    kind: 'elite',
    size: 'large',
    hp: [76, 80],
    passives: ['Oath of Vengeance: when brought below half HP, he immediately renews his oath and grows stronger.'],
    onHalfHp: { move: 'vengeance', banner: 'Ser Morrow renews his oath' },
    moves: {
      sunder: { id: 'sunder', name: 'Sundering Blow', intent: 'attack_debuff', effects: [dmg(8), apply('vulnerable', 2)] },
      oathstrike: { id: 'oathstrike', name: 'Oathstrike', intent: 'attack', effects: [dmg(12)] },
      faith: { id: 'faith', name: 'Shield of Faith', intent: 'buff', effects: [block(12), gain('might', 2)] },
      vengeance: { id: 'vengeance', name: 'Oath of Vengeance', intent: 'buff', effects: [gain('might', 3), block(10), { kind: 'cleanse', target: 'self' }] },
    },
    ai: cycle(['sunder', 'oathstrike', 'faith']),
  },
  {
    id: 'veil_matron',
    name: 'The Veil Matron',
    lore: 'She sings lullabies to the lights of the drowned. They come when she calls.',
    portrait: 'veil_matron',
    kind: 'elite',
    size: 'large',
    hp: [56, 60],
    passives: ['Calls Veil Wisps to her side (at most 2).'],
    moves: {
      lash: { id: 'lash', name: 'Veil Lash', intent: 'attack', effects: [dmg(6, { hits: 2 })] },
      call: { id: 'call', name: 'Call the Lost', intent: 'summon', effects: [{ kind: 'summon', enemy: 'veil_wisp', count: 1, max: 2 }] },
      hex: { id: 'hex', name: 'Withering Hex', intent: 'debuff', effects: [apply('weak', 1), apply('vulnerable', 2)] },
      siphon: { id: 'siphon', name: 'Siphon Light', intent: 'attack', effects: [dmg(9), { kind: 'heal', amount: 8, target: 'self' }] },
    },
    ai: (ctx) => {
      const last = ctx.history[ctx.history.length - 1];
      if (ctx.moveCount === 0) return 'lash';
      if (ctx.livingMinions < 1 && last !== 'call') return 'call';
      const order = ['hex', 'lash', 'siphon', 'lash'];
      return order[ctx.moveCount % order.length];
    },
  },
  {
    id: 'veil_wisp',
    name: 'Veil Wisp',
    lore: 'A drowned soul, still glowing.',
    portrait: 'veil_wisp',
    kind: 'minion',
    size: 'small',
    hp: [10, 12],
    moves: {
      flicker: { id: 'flicker', name: 'Flicker', intent: 'attack_debuff', effects: [dmg(3), apply('brittle', 1)] },
      gutter: { id: 'gutter', name: 'Gutter', intent: 'attack', effects: [dmg(5)] },
    },
    ai: weighted([
      { move: 'flicker', weight: 50 },
      { move: 'gutter', weight: 50 },
    ]),
  },
  {
    id: 'ashen_behemoth',
    name: 'Ashen Behemoth',
    lore: 'Bred in the furnaces under the old capital. Every year it grows; every year the furnaces burn hotter.',
    portrait: 'ashen_behemoth',
    kind: 'elite',
    size: 'huge',
    hp: [112, 118],
    passives: ['After its Kindled Rage, it gains Might at the end of every turn. End this quickly.'],
    moves: {
      rage: { id: 'rage', name: 'Kindled Rage', intent: 'buff', effects: [gain('ascension', 1), block(12)] },
      slam: { id: 'slam', name: 'Obsidian Slam', intent: 'attack', effects: [dmg(14)] },
      quake: { id: 'quake', name: 'Quake', intent: 'attack_debuff', effects: [dmg(6, { hits: 2 }), apply('brittle', 2)] },
      harden: { id: 'harden', name: 'Harden', intent: 'defend', effects: [block(18)] },
    },
    ai: opening(['rage'], cycle(['slam', 'quake', 'slam', 'harden'])),
  },
  {
    id: 'veil_revenant',
    name: 'Veil Revenant',
    lore: 'A king who refused to stay buried. The Veil was happy to oblige.',
    portrait: 'veil_revenant',
    kind: 'elite',
    size: 'large',
    hp: [84, 88],
    startStatuses: { undying: 1 },
    passives: ['Undying: the first time it falls, it rises again with half its HP and greater fury.'],
    moves: {
      rend: {
        id: 'rend',
        name: 'Soul Rend',
        intent: 'attack_debuff',
        effects: [dmg(10), { kind: 'addCard', card: 's_ashfall', count: 1, to: 'draw' }],
      },
      chains: { id: 'chains', name: 'Grave Chains', intent: 'debuff', effects: [apply('weak', 2), apply('brittle', 2)] },
      deathblow: { id: 'deathblow', name: 'Deathblow', intent: 'attack', effects: [dmg(17)] },
    },
    ai: cycle(['rend', 'chains', 'deathblow']),
  },

  // =========================================================================
  // BOSSES
  // =========================================================================
  {
    id: 'cinder_colossus',
    name: 'The Cinder Colossus',
    title: 'Warden of the Marches',
    lore:
      'The old kingdom built it to guard the border against the Veil. The Veil simply climbed inside. Its core still burns with the last fire of the capital.',
    portrait: 'cinder_colossus',
    kind: 'boss',
    size: 'huge',
    hp: [135, 135],
    startStatuses: { heat: 1 },
    passives: [
      'Molten Core: every action builds Heat. At 4 Heat it unleashes Eruption, a massive blow. Prepare your Block.',
      'After an Eruption its core cracks open, leaving it Vulnerable.',
    ],
    onHalfHp: { move: 'fury', banner: 'The core blazes white-hot' },
    moves: {
      fist: { id: 'fist', name: 'Magma Fist', intent: 'attack', effects: [dmg(13), gain('heat', 1)] },
      rain: { id: 'rain', name: 'Ember Rain', intent: 'attack_debuff', effects: [dmg(4, { hits: 3 }), apply('burn', 2), gain('heat', 1)] },
      smelt: { id: 'smelt', name: 'Smelt', intent: 'buff', effects: [block(12), gain('might', 1), gain('heat', 1)] },
      eruption: {
        id: 'eruption',
        name: 'Eruption',
        intent: 'attack',
        effects: [dmg(28), { kind: 'removeStatus', status: 'heat', target: 'self' }, gain('vulnerable', 2)],
      },
      fury: { id: 'fury', name: 'Molten Fury', intent: 'buff', effects: [gain('might', 2), gain('heat', 2), { kind: 'cleanse', target: 'self' }] },
    },
    ai: (ctx) => {
      if ((ctx.statuses.heat ?? 0) >= 4) return 'eruption';
      return bag(['fist', 'rain', 'smelt'])(ctx);
    },
  },
  {
    id: 'murk_mother',
    name: 'The Murk Mother',
    title: 'Warden of the Drowned Fen',
    lore:
      'Where the Veil touched the fen, something began to breed. She is endlessly hungry, and endlessly fertile. Her children are also her larder.',
    portrait: 'murk_mother',
    kind: 'boss',
    size: 'huge',
    hp: [130, 130],
    startStatuses: { brood: 3 },
    passives: [
      'Brood: at the end of her turn, gains 3 Block for each living Murkling.',
      'Devour: she eats a Murkling to heal and grow stronger. Kill them first to starve her.',
      'Her brood is not endless: she can spawn only three more times.',
      'When she dies, her brood dies with her.',
    ],
    moves: {
      spawn: { id: 'spawn', name: 'Spawn', intent: 'summon', effects: [{ kind: 'summon', enemy: 'murkling', count: 2, max: 3 }] },
      devour: {
        id: 'devour',
        name: 'Devour Young',
        intent: 'buff',
        effects: [{ kind: 'devourAlly', then: [{ kind: 'heal', amount: 12, target: 'self' }, gain('might', 2)] }],
      },
      tide: { id: 'tide', name: 'Black Tide', intent: 'attack_debuff', effects: [dmg(5, { hits: 2 }), apply('weak', 1)] },
      drown: { id: 'drown', name: 'Drown', intent: 'attack', effects: [dmg(12)] },
    },
    ai: (ctx) => {
      const last = ctx.history[ctx.history.length - 1];
      const spawns = ctx.history.filter((m) => m === 'spawn').length;
      const recent = ctx.history.slice(-2);
      if (ctx.livingMinions === 0 && spawns < 3 && !recent.includes('spawn')) return 'spawn';
      if (ctx.livingMinions >= 2 && last !== 'devour' && ctx.hp < ctx.maxHp * 0.8 && ctx.rng() < 0.5) return 'devour';
      return last === 'drown' ? 'tide' : ctx.rng() < 0.5 ? 'tide' : 'drown';
    },
  },
  {
    id: 'murkling',
    name: 'Murkling',
    lore: 'Born hungry.',
    portrait: 'murkling',
    kind: 'minion',
    size: 'small',
    hp: [10, 13],
    moves: {
      lash: { id: 'lash', name: 'Lash', intent: 'attack', effects: [dmg(4)] },
      spit: { id: 'spit', name: 'Murk Spit', intent: 'attack_debuff', effects: [dmg(3), apply('weak', 1)] },
    },
    ai: weighted([
      { move: 'lash', weight: 60 },
      { move: 'spit', weight: 40 },
    ]),
  },
  {
    id: 'pale_sovereign',
    name: 'The Pale Sovereign',
    title: 'Heart of the Veil',
    lore:
      'There was a queen who would not let her kingdom die. She wove a shroud to hold back the end, and the shroud wove her. She is the Veil now. She is still trying to save you.',
    portrait: 'pale_sovereign',
    kind: 'boss',
    size: 'huge',
    hp: [220, 220],
    startStatuses: { shroud: 40 },
    passives: [
      'Veil Shroud: cannot lose more than 40 HP during a single turn of yours.',
      'Eclipse: when the eclipse gathers, the next turn brings Total Eclipse.',
      'At half HP the Veil tears and she becomes Ascendant.',
    ],
    onHalfHp: { move: 'tear', banner: 'The Veil tears' },
    moves: {
      lash: { id: 'lash', name: 'Shroud Lash', intent: 'attack', effects: [dmg(6, { hits: 3 })] },
      unmake: {
        id: 'unmake',
        name: 'Unmaking',
        intent: 'debuff',
        effects: [apply('vulnerable', 2), apply('weak', 2), { kind: 'addCard', card: 's_ashfall', count: 2, to: 'draw' }],
      },
      crown: { id: 'crown', name: 'Crown of Ash', intent: 'buff', effects: [block(20), gain('might', 2)] },
      gather: { id: 'gather', name: 'The Eclipse Gathers', intent: 'charge', effects: [block(10)] },
      eclipse: { id: 'eclipse', name: 'Total Eclipse', intent: 'attack', effects: [dmg(32)] },
      tear: {
        id: 'tear',
        name: 'The Veil Tears',
        intent: 'buff',
        effects: [{ kind: 'cleanse', target: 'self' }, gain('ascension', 1), { kind: 'setFlag', flag: 'phase', value: 2 }],
      },
      shatter: { id: 'shatter', name: 'Shattered Lash', intent: 'attack', effects: [dmg(5, { hits: 4 })] },
      devour_light: {
        id: 'devour_light',
        name: 'Devour the Light',
        intent: 'attack_debuff',
        effects: [dmg(14), apply('brittle', 2), { kind: 'heal', amount: 12, target: 'self' }],
      },
    },
    ai: (ctx) => {
      const tearIndex = ctx.history.lastIndexOf('tear');
      if (tearIndex >= 0) {
        const sinceTear = ctx.history.length - 1 - tearIndex;
        return ['shatter', 'unmake', 'devour_light', 'gather', 'eclipse'][sinceTear % 5];
      }
      return ['lash', 'unmake', 'crown', 'gather', 'eclipse'][ctx.moveCount % 5];
    },
  },
];

export const ENEMY_DEFS: Record<string, EnemyDef> = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));

export function getEnemyDef(id: string): EnemyDef {
  const def = ENEMY_DEFS[id];
  if (!def) throw new Error(`Unknown enemy ${id}`);
  return def;
}

export const ALL_ENEMIES = ENEMIES;

export const ENCOUNTERS: EncounterDef[] = [
  // easy openers
  { id: 'lone_hound', name: 'Cinder Hound', enemies: ['cinder_hound'], pool: 'easy' },
  { id: 'rat_pair', name: 'Bone Rats', enemies: ['bone_rat', 'bone_rat'], pool: 'easy' },
  { id: 'lone_acolyte', name: 'Veil Acolyte', enemies: ['veil_acolyte'], pool: 'easy' },
  { id: 'wraith_rat', name: 'Ash and Bone', enemies: ['ash_wraith', 'bone_rat'], pool: 'easy' },
  // act I
  { id: 'sentinel', name: 'Hollow Sentinel', enemies: ['hollow_sentinel'], pool: 'normal1' },
  { id: 'shambler', name: 'Rot Shambler', enemies: ['rot_shambler'], pool: 'normal1' },
  { id: 'grave_caller', name: 'Grave Caller', enemies: ['grave_caller'], pool: 'normal1' },
  { id: 'hound_pack', name: 'Hound Pack', enemies: ['cinder_hound', 'cinder_hound'], pool: 'normal1' },
  { id: 'rat_swarm', name: 'Rat Swarm', enemies: ['bone_rat', 'bone_rat', 'bone_rat'], pool: 'normal1' },
  { id: 'wraith_acolyte', name: 'Ashen Rite', enemies: ['ash_wraith', 'veil_acolyte'], pool: 'normal1' },
  // act I elites
  { id: 'paladin', name: 'Ser Morrow', enemies: ['fallen_paladin'], pool: 'elite1' },
  { id: 'matron', name: 'The Veil Matron', enemies: ['veil_wisp', 'veil_matron'], pool: 'elite1' },
  // wardens
  { id: 'colossus', name: 'The Cinder Colossus', enemies: ['cinder_colossus'], pool: 'warden' },
  { id: 'murk_mother', name: 'The Murk Mother', enemies: ['murkling', 'murk_mother', 'murkling'], pool: 'warden' },
  // act II
  { id: 'stalker', name: 'Veil Stalker', enemies: ['veil_stalker'], pool: 'normal2' },
  { id: 'inquisitor', name: 'Pale Inquisitor', enemies: ['pale_inquisitor'], pool: 'normal2' },
  { id: 'horror', name: 'Chimeric Horror', enemies: ['chimera_horror'], pool: 'normal2' },
  { id: 'stalker_hound', name: 'The Hunt', enemies: ['cinder_hound', 'veil_stalker'], pool: 'normal2', hpScale: 1.15 },
  { id: 'sentinel_acolyte', name: 'Cathedral Guard', enemies: ['hollow_sentinel', 'veil_acolyte'], pool: 'normal2', hpScale: 1.3 },
  { id: 'caller_shambler', name: 'The Rotting Choir', enemies: ['rot_shambler', 'grave_caller'], pool: 'normal2', hpScale: 1.25 },
  { id: 'wraith_trio', name: 'Pyre Ghosts', enemies: ['ash_wraith', 'ash_wraith', 'ash_wraith'], pool: 'normal2', hpScale: 1.3 },
  // act II elites
  { id: 'behemoth', name: 'Ashen Behemoth', enemies: ['ashen_behemoth'], pool: 'elite2' },
  { id: 'revenant', name: 'Veil Revenant', enemies: ['veil_revenant'], pool: 'elite2' },
  // final
  { id: 'sovereign', name: 'The Pale Sovereign', enemies: ['pale_sovereign'], pool: 'final' },
  // event-only
  { id: 'duelist', name: 'The Unburied Duelist', enemies: ['fallen_paladin'], pool: 'event' },
];

export function getEncounter(id: string): EncounterDef {
  const enc = ENCOUNTERS.find((e) => e.id === id);
  if (!enc) throw new Error(`Unknown encounter ${id}`);
  return enc;
}

export function encountersInPool(pool: EncounterDef['pool']): EncounterDef[] {
  return ENCOUNTERS.filter((e) => e.pool === pool);
}
