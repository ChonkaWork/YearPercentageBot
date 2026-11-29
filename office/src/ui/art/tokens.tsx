// Battle tokens.
import type { ReactElement } from 'react';
import { BR, DG, GR, I, INK, P, R, W, Y, G } from './kit';
import type { IconProps } from './kit';

export const Pallet = (): ReactElement => (
  <g {...INK}>
    <path d="M8 52h48v6H8z" fill={BR} />
    <path d="M12 58v3M32 58v3M52 58v3" fill="none" strokeWidth={4} stroke={BR} />
    <path d="M10 18h44l2 34H8z" fill={W} fillOpacity={0.8} />
    <path d="M10 28h44M10 38h44M10 46h44" fill="none" strokeWidth={1.500} stroke={GR} />
    <path d="M14 18v34M22 18v34M30 18v34M38 18v34M46 18v34" fill="none" strokeWidth={1.500} stroke={P} />
    <path d="M12 18c4-12 36-12 40 0" fill="none" stroke={DG} />
    <rect x="22" y="24" width="20" height="12" rx="1.500" fill={Y} />
    <path d="M26 30h12" fill="none" strokeWidth={1.800} />
  </g>
);
export const Cat = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M10 40c-2-12 4-20 10-22l-2-12 10 8h8l10-8-2 12c6 2 12 10 10 22-2 12-14 18-24 18S12 52 10 40z" fill={DG} />
    <path d="M10 40c-2-12 4-20 10-22" fill="none" />
    <path d="M14 33h36v8H14z" fill={I} />
    <path d="M20 33v8M26 33v8M38 33v8M44 33v8" fill="none" stroke={DG} strokeWidth={1.500} />
    <path d="M18 31l7 2M46 31l-7 2" fill="none" stroke={R} strokeWidth={3} />
    <path d="M26 50c4 3 8 3 12 0M32 46v4" fill="none" strokeWidth={1.800} />
    <path d="M18 46l-10 2M18 50l-10 4M46 46l10 2M46 50l10 4" fill="none" strokeWidth={1.500} stroke={GR} />
    <circle cx="32" cy="45" r="2" fill={c} />
  </g>
);
export const Dane = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M8 18c4-6 6-8 10-6l2 14c4 0 10-2 14-2 8 0 16 2 22 8l4 6-4 6-10 2-4 12H20l-2-10c-4-6-10-16-10-24z" fill={DG} />
    <path d="M14 14 8 10l-2 14" fill={I} />
    <path d="M52 44c4 0 6 2 8 4M54 36h4" fill="none" />
    <path d="M44 54h6v6h-6z" fill={I} stroke="none" />
    <circle cx="26" cy="34" r="2.500" fill={Y} />
    <path d="M18 50c4 6 12 8 20 8" fill="none" stroke={c} strokeWidth={5} />
    <circle cx="26" cy="58" r="2.500" fill={Y} /><circle cx="36" cy="58" r="2.500" fill={Y} />
    <path d="M56 40a3 3 0 1 1 0 6" fill="none" />
    <path d="M60 36c1 3 0 5-2 7" fill="none" stroke={G} strokeWidth={0} />
  </g>
);
