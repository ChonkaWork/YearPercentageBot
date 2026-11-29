// Floor 4 employees.
import type { ReactElement } from 'react';
import { B, BR, DG, G, GR, I, INK, P, PK, R, W, Y } from './kit';
import type { IconProps } from './kit';

export const PamArt = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M32 4v8M14 60 26 12M50 60 38 12M22 40h20" fill="none" strokeWidth={3} stroke={BR} />
    <rect x="10" y="14" width="44" height="30" rx="1.500" fill={P} />
    <rect x="15" y="19" width="34" height="20" fill="#cfe7f5" stroke="none" />
    <rect x="23" y="22" width="18" height="17" fill={c} />
    <path d="M26 26h3M32 26h3M26 31h3M32 31h3M30 39v-4h4v4" fill="none" stroke={P} strokeWidth={1.800} />
    <path d="M18 36c3-3 4 3 7 0" fill="none" stroke={G} strokeWidth={2.500} />
    <circle cx="46" cy="24" r="3" fill={Y} />
    <path d="M6 54l5-4 3 3-4 5z" fill={PK} />
  </g>
);
export const Hide = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M4 14h56M4 58h56" fill="none" strokeWidth={4} stroke={DG} />
    <path d="M4 36h56" fill="none" strokeWidth={4} stroke={DG} />
    <path d="M8 14v44M56 14v44" fill="none" stroke={GR} strokeWidth={3} />
    <path d="M12 30c4-3 12-4 20-4s16 1 20 4v10c-2 8-10 12-20 12s-18-4-20-12z" fill={c} fillOpacity={0.55} />
    <path d="M12 30c4-3 12-4 20-4s16 1 20 4v10c-2 8-10 12-20 12s-18-4-20-12z" fill="#dff1fa" />
    <path d="M16 34h32M18 39h28M22 44h20" fill="none" strokeWidth={1.500} stroke={GR} />
    <path d="M12 30 6 22M52 30l6-8M12 40 4 46M52 40l8 6" fill="none" strokeWidth={1.800} />
  </g>
);
export const Karen = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M6 22h20l-3 32a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3z" fill={P} />
    <path d="M6 22h20l-1 8H7z" fill={c} />
    <rect x="4" y="16" width="24" height="6" rx="2" fill={DG} />
    <path d="M30 28h20l-3 26a3 3 0 0 1-3 3H36a3 3 0 0 1-3-3z" fill={P} transform="translate(2 -2)" />
    <path d="M32 26h20l-1 8H33z" fill={c} />
    <rect x="30" y="20" width="24" height="6" rx="2" fill={DG} />
    <rect x="30" y="42" width="30" height="18" rx="2" fill={Y} />
    <path d="M34 48h10M34 54h6M52 46v10" fill="none" strokeWidth={1.500} />
  </g>
);
export const PrisonMike = (): ReactElement => (
  <g {...INK}>
    <path d="M14 22h32v26a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8z" fill={W} />
    <path d="M46 28h6a6 6 0 0 1 0 14h-6" fill="none" strokeWidth={4} />
    <path d="M10 8c6-4 38-4 44 0 0 8-6 12-22 14S10 16 10 8z" fill="#7a4fb0" />
    <path d="M16 12c0 2 2 2 2 4M26 10v7M36 10c0 3-2 4-2 7M46 12c-1 2 0 3 1 4" fill="none" stroke={W} strokeWidth={1.800} />
    <path d="M50 12l9 6-4 8-6-4M14 12 6 20l5 6" fill="#7a4fb0" />
    <path d="M20 40h20" fill="none" stroke={GR} strokeWidth={3} />
  </g>
);
export const KevinBar = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="4" y="52" width="56" height="8" rx="2" fill={BR} />
    <path d="M10 20h12v12H10zM14 32v14h4V32" fill={GR} />
    <path d="M6 14h20v8H6z" fill={c} />
    <rect x="12" y="10" width="8" height="4" fill={DG} />
    <path d="M12 46h20v6H12z" fill={DG} />
    <path d="M16 52 16 56" fill="none" />
    <path d="M38 24h18v6H38z" fill={DG} />
    <path d="M40 30h14l2 22H38z" fill="#e6f3fb" fillOpacity={0.7} />
    <circle cx="44" cy="46" r="3" fill={R} /><circle cx="50" cy="48" r="3" fill={Y} /><circle cx="46" cy="40" r="3" fill={G} /><circle cx="51" cy="41" r="3" fill={B} />
    <path d="M28 40c3-2 6 1 6 4s-3 5-6 3" fill={Y} stroke="none" />
  </g>
);
export const Forklift = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M42 4h18v54M48 4v54M54 4v54" fill="none" strokeWidth={1.500} stroke={DG} />
    <rect x="44" y="8" width="16" height="10" fill={P} /><rect x="44" y="22" width="16" height="10" fill={P} /><rect x="44" y="36" width="16" height="10" fill={P} />
    <path d="M6 28h18l6 8v14H6z" fill={c} />
    <rect x="10" y="30" width="12" height="6" fill="#dff1fa" />
    <path d="M24 10v-4H8v22" fill="none" strokeWidth={1.800} />
    <path d="M30 50h12M30 34h14M30 34v16M34 38v10M34 42h10" fill="none" strokeWidth={4} stroke={GR} />
    <path d="M36 44h16" fill="none" strokeWidth={4} stroke={DG} />
    <circle cx="14" cy="54" r="6" fill={I} /><circle cx="14" cy="54" r="2" fill={GR} />
    <circle cx="28" cy="54" r="5" fill={I} /><circle cx="28" cy="54" r="1.800" fill={GR} />
    <path d="M38 16l-5-3M38 22l-6-1M36 28l-4 1" fill="none" stroke={R} strokeWidth={2.500} />
  </g>
);
