import type { PortraitId } from './artIds';
import type { HeroId, UnlockReq } from '../engine/types';

export interface HeroDef {
  id: HeroId;
  name: string;
  epithet: string;
  portrait: PortraitId;
  maxHp: number;
  startingRelic: string;
  startingDeck: string[];
  /** Short pitch shown on hero select. */
  summary: string;
  /** Gameplay identity bullet points. */
  playstyle: string[];
  lore: string;
  accent: 'ember' | 'veil' | 'blood';
  unlock?: UnlockReq;
  unlockText?: string;
}

export const HEROES: Record<HeroId, HeroDef> = {
  knight: {
    id: 'knight',
    name: 'The Ashen Knight',
    epithet: 'Last of the Ember Oath',
    portrait: 'knight',
    maxHp: 80,
    startingRelic: 'oathbound_aegis',
    startingDeck: [
      'k_sunder',
      'k_sunder',
      'k_sunder',
      'k_sunder',
      'k_raise_shield',
      'k_raise_shield',
      'k_raise_shield',
      'k_raise_shield',
      'k_crushing_blow',
      'k_shield_bash',
    ],
    summary: 'A steadfast warrior who turns armour into a weapon.',
    playstyle: ['Stack Block and keep it between turns', 'Punish attackers with Riposte', 'Strike with the weight of your shield'],
    lore: 'The order swore to hold the line until the Veil was gone. The order is gone. The line is one man wide.',
    accent: 'ember',
  },
  witch: {
    id: 'witch',
    name: 'The Veilwitch',
    epithet: 'Who Reads the Ashes',
    portrait: 'witch',
    maxHp: 72,
    startingRelic: 'cindered_grimoire',
    startingDeck: [
      'w_ember_bolt',
      'w_ember_bolt',
      'w_ember_bolt',
      'w_veil_ward',
      'w_veil_ward',
      'w_veil_ward',
      'w_veil_ward',
      'w_ash_strike',
      'w_hex_needle',
      'w_unravel',
    ],
    summary: 'A spellcaster who kills slowly, then all at once.',
    playstyle: ['Set enemies ablaze with Burn', 'Let Poison do the patient work', 'Exhaust cards to fuel your rituals'],
    lore: 'She learned to read the Veil the way others read the weather. Now she means to unweave it.',
    accent: 'veil',
  },
  gravebound: {
    id: 'gravebound',
    name: 'The Gravebound',
    epithet: 'Who Refused the Grave',
    portrait: 'gravebound',
    maxHp: 76,
    startingRelic: 'ossuary_heart',
    startingDeck: [
      'g_rend',
      'g_rend',
      'g_rend',
      'g_rend',
      'g_bone_ward',
      'g_bone_ward',
      'g_bone_ward',
      'g_bone_ward',
      'g_open_vein',
      'g_sanguine_lash',
    ],
    summary: 'A revenant who spends blood like coin and feeds on the fallen.',
    playstyle: ['Pay HP for power and tempo', 'Grow stronger the closer you are to death', 'Heal by killing'],
    lore: 'They buried this one three times. Each time, something in the Veil sent it back.',
    accent: 'blood',
    unlock: 'wardenKill',
    unlockText: 'Defeat a Warden of the Veil, or complete 3 runs.',
  },
};

export const HERO_LIST: HeroDef[] = [HEROES.knight, HEROES.witch, HEROES.gravebound];
