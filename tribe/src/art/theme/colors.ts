// The colours the drawings use, all taken from look.ts, plus the few shades that only the drawings need.
import { PALETTE, ROLE_LOOK } from '../../content/theme/look.ts';
import type { Role } from '../../shared/types.ts';

export { PALETTE, ROLE_LOOK };
export const PINE = PALETTE.pine;
export const HIDE = PALETTE.hide;
export const HIDE2 = PALETTE.hide2;
export const INK = PALETTE.ink;
export const EMBER = PALETTE.ember;
export const WOOD = '#8A5A33';
export const RED = '#E2552F';
export const SKIN_SHADE = ['#CC9870', '#B98054', '#9C6239', '#74462B'] as const;
export const CLOTH = [PALETTE.hide2, '#B9603A', '#4B5F6B', '#55703F', '#2B2A28'] as const;

/** The craft colour where it is drawn on a light ground: yellow is too pale there, so it darkens. */
export const onHide = (role: Role): string => (role === 'r3' ? '#8A6410' : ROLE_LOOK[role].color);
/** The ornament's ink on the craft's dark colour (the cooks' dots are brown, not black, on ochre). */
export const ornamentInk = (role: Role): string => (role === 'r3' ? '#5A3A10' : ROLE_LOOK[role].on);
