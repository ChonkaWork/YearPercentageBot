import type { FC } from 'react';
import type { ArtProps } from '../types';
import { CampBackdrop } from './camp';
import { MarchesBackdrop } from './marches';
import { MenuBackdrop } from './menu';
import { ReachBackdrop } from './reach';
import { SanctumBackdrop } from './sanctum';

export type BackdropKey = 'menu' | 'marches' | 'reach' | 'sanctum' | 'camp';

/**
 * Full-screen environment backdrops (1600x900, slice-scaled).
 * Animatable hooks: `.av-fog-a`, `.av-fog-b` (drifting fog) and `.av-rays` (light shafts / aurora).
 */
export const BACKDROPS: Record<BackdropKey, FC<ArtProps>> = {
  menu: MenuBackdrop,
  marches: MarchesBackdrop,
  reach: ReachBackdrop,
  sanctum: SanctumBackdrop,
  camp: CampBackdrop,
};
