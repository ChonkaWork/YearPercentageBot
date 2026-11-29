// Floor 3 employees.
import type { ReactElement } from 'react';
import { B, BR, DG, G, GR, I, INK, P, R, W, Y } from './kit';
import type { IconProps } from './kit';

export const Dwight = (): ReactElement => (
  <g {...INK}>
    <path d="M32 24c-6-6-8-14-4-20 4 2 6 6 4 12 0-8 6-14 10-14 3 7-1 16-10 22z" fill={G} />
    <path d="M32 22c-14 0-20 12-18 22 2 8 9 14 18 14s16-6 18-14c2-10-4-22-18-22z" fill="#9b2f5a" />
    <path d="M24 30c-4 6-4 12-1 18M32 28v20" fill="none" stroke="#c4577f" strokeWidth={1.500} />
    <path d="M32 58v5" fill="none" strokeWidth={3} stroke="#9b2f5a" />
    <rect x="12" y="32" width="18" height="12" rx="2" fill={Y} fillOpacity={0.8} />
    <rect x="34" y="32" width="18" height="12" rx="2" fill={Y} fillOpacity={0.8} />
    <path d="M30 36h4M12 36 6 33M52 36l6-3" fill="none" />
  </g>
);
export const Angela = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="8" y="46" width="48" height="8" rx="1.500" fill={c} />
    <rect x="11" y="54" width="42" height="7" rx="1.500" fill={BR} />
    <path d="M14 46V38M20 46V40M26 54v7M34 54v7" fill="none" strokeWidth={1.500} stroke={P} />
    <path d="M16 46c-2-8 2-14 8-16l-2-14 8 8h6l8-8-2 14c6 2 10 8 8 16z" fill={I} />
    <path d="M44 40c8 0 12-6 10-12" fill="none" stroke={I} strokeWidth={3.500} />
    <path d="M26 34h3M37 34h3" fill="none" stroke={Y} strokeWidth={3} />
  </g>
);
export const Darryl = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="4" y="38" width="56" height="18" rx="3" fill={DG} />
    <path d="M10 38v18M16 38v18M22 38v18" fill="none" strokeWidth={1.500} stroke={GR} />
    <rect x="28" y="42" width="6" height="10" fill={P} /><rect x="36" y="42" width="6" height="10" fill={P} /><rect x="44" y="42" width="6" height="10" fill={P} />
    <path d="M10 34c-2-14 6-24 22-24s24 10 22 24z" fill={Y} />
    <path d="M6 34h52v5H6z" fill={Y} />
    <path d="M32 10v24M24 12v20M40 12v20" fill="none" strokeWidth={1.500} />
    <rect x="28" y="12" width="8" height="8" fill={c} stroke="none" fillOpacity={0} />
  </g>
);
export const Holly = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M10 56c-2-14 2-26 8-34 4-6 12-6 14 0 2 8-2 12-2 18 0 6 8 4 12 8-2 4-18 12-32 8z" fill={c} fillOpacity={0.85} />
    <path d="M14 46c6 2 12 2 20-2M16 36c4 2 8 2 14 0" fill="none" stroke={P} strokeWidth={3} />
    <path d="M40 36V26l8-7 8 7v10z" fill={P} />
    <path d="M40 26l8-7 8 7" fill={R} />
    <rect x="46" y="29" width="4" height="7" fill={BR} />
    <path d="M30 28 40 30" fill="none" />
    <path d="M32 20c-4-2-6-6-4-10" fill="none" stroke={DG} strokeWidth={1.500} />
  </g>
);
export const RyanCorp = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="14" y="14" width="26" height="46" rx="5" fill={DG} />
    <rect x="17" y="20" width="20" height="30" fill={c} />
    <path d="M22 56h10" fill="none" stroke={GR} />
    <circle cx="46" cy="14" r="8" fill={R} />
    <path d="M43 14h6M46 11v6" fill="none" stroke={W} strokeWidth={1.800} />
    <rect x="44" y="26" width="16" height="11" rx="3" fill={B} />
    <path d="M47 37l-2 5 6-5" fill={B} />
    <rect x="46" y="42" width="14" height="10" rx="3" fill={G} />
    <path d="M57 52l2 5-6-5" fill={G} />
    <path d="M20 26h14M20 32h10M20 38h12" fill="none" stroke={P} strokeWidth={1.800} />
  </g>
);
export const BobVance = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="12" y="4" width="34" height="56" rx="4" fill={W} />
    <path d="M12 24h34" fill="none" />
    <path d="M17 10v10M17 30v14" fill="none" strokeWidth={3} stroke={GR} />
    <path d="M44 28 62 28 62 46 44 46 38 37z" fill={c} transform="translate(-4 4)" />
    <circle cx="50" cy="37" r="1.800" fill={W} />
    <path d="M24 56v4M36 56v4" fill="none" strokeWidth={4} />
    <path d="M44 40 50 40M44 44h6" fill="none" stroke={P} strokeWidth={1.500} transform="translate(2 6)" />
  </g>
);
export const Packer = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="4" y="38" width="30" height="16" rx="3" fill={c} />
    <rect x="7" y="41" width="24" height="10" rx="1.500" fill={P} />
    <path d="M10 46h18" fill="none" strokeWidth={3} stroke={R} />
    <path d="M36 28 58 14v36L36 36z" fill={Y} />
    <rect x="30" y="26" width="10" height="12" rx="2" fill={DG} />
    <path d="M62 24c-2 6-2 12 0 18" fill="none" stroke={R} strokeWidth={2.500} />
    <path d="M58 20c2 4 2 8 0 12" fill="none" stroke={R} strokeWidth={2.500} />
    <path d="M8 58h26" fill="none" stroke={GR} strokeWidth={3} />
  </g>
);
export const Charles = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <circle cx="24" cy="38" r="20" fill={W} />
    <path d="M24 28 32 33l-3 9h-10l-3-9z" fill={I} />
    <path d="M24 18v10M32 33l12-3M29 42l8 8M19 42l-8 8M16 33 4 30" fill="none" strokeWidth={1.800} />
    <path d="M50 4h8l2 6-6 4-6-4z" fill={c} />
    <path d="M54 14 49 40l5 18 5-18z" fill={c} />
    <path d="M51 26h6M51 34h6" fill="none" stroke={P} strokeWidth={1.500} />
  </g>
);
export const Mose = (): ReactElement => (
  <g {...INK}>
    <path d="M32 24v36M16 38h32" fill="none" strokeWidth={4} stroke={BR} />
    <path d="M16 18h32c-2-8-8-12-16-12s-14 4-16 12z" fill={Y} />
    <path d="M10 20h44" fill="none" strokeWidth={4} stroke={Y} />
    <path d="M10 20h44" fill="none" strokeWidth={1.500} />
    <path d="M22 12v6M32 8v10M42 12v6" fill="none" strokeWidth={1.500} stroke={BR} />
    <path d="M8 56c2-6 8-6 10 0M22 58c2-7 8-7 10 0M36 56c2-6 8-6 10 0" fill="#9b2f5a" />
    <path d="M12 56v-4l4 0M26 58v-4h4" fill="none" stroke={G} strokeWidth={2.500} />
    <path d="M12 38 6 46M52 38l6 8" fill="none" stroke={Y} strokeWidth={3} />
  </g>
);
export const David = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M28 24v-5a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v5" fill="none" strokeWidth={3} />
    <path d="M26 22 27 6l20-2 2 16z" fill={P} transform="translate(-5 4) rotate(-8 30 14)" />
    <path d="M30 12h10M32 17h7" fill="none" strokeWidth={1.500} />
    <rect x="6" y="24" width="52" height="32" rx="4" fill={c} />
    <path d="M6 38h52" fill="none" />
    <rect x="28" y="35" width="8" height="8" rx="1.500" fill={Y} />
    <rect x="22" y="2" width="22" height="14" rx="1" fill={G} transform="rotate(-6 33 9)" />
    <circle cx="33" cy="9" r="3.500" fill="none" stroke={P} strokeWidth={1.500} transform="rotate(-6 33 9)" />
  </g>
);
