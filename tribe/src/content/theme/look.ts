// THE THEME LAYER, part 3: colours, ornaments and icons as data (docs/PLAN.md 10). The drawing code lives in src/art/theme/.
// A re-theme replaces this file, names.ts, uk.ts and src/art/theme/; nothing else knows what a role looks like.
import type { Role } from '../../shared/types.ts';

/** The palette. tokens.css is generated from these names by hand (PLAN 10.1): keep the two in step. */
export const PALETTE = {
  night0: '#0E1B22', night1: '#15262E', night2: '#1F3640',     // the evening: deep, base, raised panel
  pine: '#0B1418',                                             // silhouettes of pines, outlines on cards
  hide: '#F3E7CF', hide2: '#E4D3B0', hideLine: '#C9B48A',      // card face (undyed wool), its shade, its weave line
  ink: '#1B1A17', inkSoft: '#5E5546',                          // text on a card
  text: '#F6EBD3', textSoft: '#B9C4BE',                        // text on the night
  ember: '#FFB347',                                            // confirm, «yours», the sun, points
  ok: '#7FD6A8', bad: '#FF8166',
  skin: ['#E8B48A', '#D49A6A', '#B97A4E', '#8F5A3A'],          // four skin tones, flat
  hair: ['#1B1A17', '#3B2A1E', '#6E4A2B', '#B9B4AA'],          // black, dark brown, chestnut, grey
} as const;

export type OrnamentId = 'waves' | 'diamonds' | 'kernels' | 'stars' | 'steps';
export type IconId = 'boat' | 'weave' | 'bowl' | 'moon' | 'flame';

export interface RoleLook {
  color: string;        // the role's flat colour
  dark: string;         // its shade (ornament on the colour, pressed state)
  on: string;           // ink on the colour (icon and number)
  ornament: OrnamentId; // the band ornament: distinct in shape, so colour is never the only signal
  icon: IconId;
  tool: string;         // what a person of this role holds or wears in the portrait (PLAN 10.4)
}

export const ROLE_LOOK: Record<Role, RoleLook> = {
  r1: { color: '#2F7FC1', dark: '#1D5A8E', on: '#F6EBD3', ornament: 'waves', icon: 'boat', tool: 'paddle' },
  r2: { color: '#2E9E78', dark: '#1D7558', on: '#F6EBD3', ornament: 'diamonds', icon: 'weave', tool: 'shawl' },
  r3: { color: '#F0C13C', dark: '#C4962A', on: '#1B1A17', ornament: 'kernels', icon: 'bowl', tool: 'ladle' },
  r4: { color: '#3A3548', dark: '#121016', on: '#F3E7CF', ornament: 'stars', icon: 'moon', tool: 'swirl' },
  r5: { color: '#E2552F', dark: '#AE3A1C', on: '#F6EBD3', ornament: 'steps', icon: 'flame', tool: 'torch' },
};

export const LURE_LOOK = { color: '#D98E32', dark: '#A8661C', on: '#1B1A17' };
