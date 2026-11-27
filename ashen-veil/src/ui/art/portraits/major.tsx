import type { FC } from 'react';
import type { ArtProps } from '../types';
import { GraveboundPortrait, KnightPortrait, WitchPortrait } from './major/heroes';
import {
  AshenBehemothPortrait,
  FallenPaladinPortrait,
  VeilMatronPortrait,
  VeilRevenantPortrait,
  VeilWispPortrait,
} from './major/elites';
import {
  CinderColossusPortrait,
  MurklingPortrait,
  MurkMotherPortrait,
  PaleSovereignPortrait,
} from './major/bosses';
import { MerchantPortrait } from './major/npc';

/** Portrait ids illustrated in this module (heroes, elites, bosses, merchant). */
export type MajorPortraitId =
  | 'knight'
  | 'witch'
  | 'gravebound'
  | 'fallen_paladin'
  | 'veil_matron'
  | 'veil_wisp'
  | 'ashen_behemoth'
  | 'veil_revenant'
  | 'cinder_colossus'
  | 'murk_mother'
  | 'murkling'
  | 'pale_sovereign'
  | 'merchant';

/**
 * Hand-built SVG portraits (viewBox 0 0 240 240, transparent background).
 * Heroes face right; enemies, bosses and the merchant face left.
 * Glowing parts carry `av-glow`, drifting wisps/ash carry `av-drift` for CSS animation.
 */
export const PORTRAITS_MAJOR: Record<MajorPortraitId, FC<ArtProps>> = {
  knight: KnightPortrait,
  witch: WitchPortrait,
  gravebound: GraveboundPortrait,
  fallen_paladin: FallenPaladinPortrait,
  veil_matron: VeilMatronPortrait,
  veil_wisp: VeilWispPortrait,
  ashen_behemoth: AshenBehemothPortrait,
  veil_revenant: VeilRevenantPortrait,
  cinder_colossus: CinderColossusPortrait,
  murk_mother: MurkMotherPortrait,
  murkling: MurklingPortrait,
  pale_sovereign: PaleSovereignPortrait,
  merchant: MerchantPortrait,
};
