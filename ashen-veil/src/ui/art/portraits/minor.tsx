import type { FC } from 'react';
import type { ArtProps } from '../types';
import { BoneRat, ChimeraHorror, CinderHound } from './minor/beasts';
import { GraveCaller, PaleInquisitor, VeilAcolyte, VeilStalker } from './minor/casters';
import { AshWraith, HollowSentinel, RisenBones, RotShambler } from './minor/undead';

export type MinorPortraitId =
  | 'cinder_hound'
  | 'hollow_sentinel'
  | 'veil_acolyte'
  | 'bone_rat'
  | 'ash_wraith'
  | 'rot_shambler'
  | 'grave_caller'
  | 'risen_bones'
  | 'veil_stalker'
  | 'pale_inquisitor'
  | 'chimera_horror';

/** Portraits for regular (non-elite, non-boss) enemies and minions. */
export const PORTRAITS_MINOR: Record<MinorPortraitId, FC<ArtProps>> = {
  cinder_hound: CinderHound,
  hollow_sentinel: HollowSentinel,
  veil_acolyte: VeilAcolyte,
  bone_rat: BoneRat,
  ash_wraith: AshWraith,
  rot_shambler: RotShambler,
  grave_caller: GraveCaller,
  risen_bones: RisenBones,
  veil_stalker: VeilStalker,
  pale_inquisitor: PaleInquisitor,
  chimera_horror: ChimeraHorror,
};
