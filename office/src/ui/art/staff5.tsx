// Floor 5 employees.
import type { ReactElement } from 'react';
import { B, BR, DG, G, GR, I, INK, P, R, W, Y } from './kit';
import type { IconProps } from './kit';

export const Michael = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M10 14h36v34a10 10 0 0 1-10 10H20a10 10 0 0 1-10-10z" fill={W} />
    <path d="M46 20h5a8 8 0 0 1 0 18h-5" fill="none" strokeWidth={4.500} />
    <path d="M46 20h5a8 8 0 0 1 0 18h-5" fill="none" stroke={W} strokeWidth={1.500} />
    <rect x="10" y="26" width="36" height="14" fill={c} stroke="none" />
    <path d="M10 26h36M10 40h36" fill="none" strokeWidth={1.500} />
    <path d="M17 36v-6h3v6M24 36v-6l5 6v-6M33 36v-6h4M33 33h3M40 36v-6" fill="none" stroke={W} strokeWidth={1.500} />
    <path d="M22 6c-2-3 2-4 0-6M32 6c-2-3 2-4 0-6" fill="none" stroke={GR} strokeWidth={2} />
  </g>
);
export const Robert = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="8" y="6" width="38" height="52" rx="3" fill={c} />
    <rect x="12" y="6" width="34" height="52" rx="2" fill={P} />
    <path d="M12 14h34" fill="none" strokeWidth={1.200} stroke={R} />
    <path d="M17 20h10M17 26h8M17 32h10M33 20h8M33 26h6M33 32h8" fill="none" strokeWidth={1.800} />
    <path d="M30 18v18" fill="none" strokeWidth={1.200} stroke={GR} />
    <ellipse cx="46" cy="46" rx="14" ry="9" fill={W} />
    <circle cx="46" cy="46" r="6" fill={B} /><circle cx="46" cy="46" r="2.800" fill={I} />
    <path d="M30 40l6-4M62 40l-6-4" fill="none" />
  </g>
);
export const Jo = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M10 56V32c0-6 2-10 6-12l-2-8 8 4c4 0 8 2 10 6l10 6v32z" fill={DG} />
    <path d="M24 44V28" fill="none" stroke={GR} strokeWidth={1.800} />
    <path d="M30 56V40c0-6 2-9 6-11l-1-8 7 4c4 0 8 2 10 6l8 6v19z" fill={I} transform="translate(2 -4)" />
    <circle cx="20" cy="30" r="1.800" fill={Y} />
    <circle cx="46" cy="28" r="1.800" fill={Y} />
    <path d="M30 22Q40 6 52 14" fill="none" stroke={c} strokeWidth={3} />
    <path d="M12 56h48" fill="none" strokeWidth={3} stroke={GR} />
  </g>
);
export const Scarn = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="6" y="26" width="42" height="30" rx="2" fill={I} />
    <path d="M6 26 44 14l3 10-38 12z" fill={W} />
    <path d="M14 22 22 33M26 18l8 11M38 14l8 11" fill="none" stroke={I} strokeWidth={4} />
    <path d="M14 22 22 33M26 18l8 11M38 14l8 11" fill="none" stroke={W} strokeWidth={1} />
    <path d="M12 40h20M12 46h14" fill="none" stroke={W} strokeWidth={2} />
    <ellipse cx="48" cy="48" rx="13" ry="4" fill={c} />
    <path d="M35 48v8c0 3 6 5 13 5s13-2 13-5v-8" fill={Y} />
    <ellipse cx="48" cy="48" rx="13" ry="5" fill={Y} />
    <path d="M42 46h12" fill="none" strokeWidth={1.500} stroke={I} />
  </g>
);
export const Chad = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M10 8h32a3 3 0 0 1 3 3v43a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3z" fill={c} />
    <rect x="10" y="12" width="30" height="40" fill={I} stroke="none" />
    <path d="M14 18h22M14 24h16" fill="none" stroke={W} strokeWidth={3} />
    <path d="M16 36l8-6 8 6M22 36v10h12V36" fill="none" stroke={Y} strokeWidth={2} />
    <circle cx="44" cy="40" r="11" fill="#e6f3fb" fillOpacity={0.75} />
    <circle cx="44" cy="40" r="11" fill="none" strokeWidth={3} stroke={Y} />
    <path d="M52 48l8 9" fill="none" strokeWidth={5} stroke={BR} />
    <path d="M52 48l8 9" fill="none" strokeWidth={1.500} stroke={Y} />
  </g>
);
export const DwightMgr = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="4" y="44" width="56" height="16" rx="2" fill={c} />
    <rect x="7" y="47" width="50" height="10" rx="1" fill={P} />
    <path d="M12 52h16M34 52h8M46 52h6" fill="none" strokeWidth={3} />
    <path d="M32 44c-6-2 6-4 0-8s6-4 0-8" fill="none" strokeWidth={3} stroke={DG} />
    <path d="M32 26c-10 0-14 6-12 12 2 4 7 6 12 6s10-2 12-6c2-6-2-12-12-12z" fill="#9b2f5a" />
    <path d="M32 16c-4-4-5-9-2-13 3 1 4 4 3 8 1-5 4-8 7-8 2 5-1 10-8 13z" fill={G} />
    <path d="M22 28c4 4 5 9 5 15M42 28c-4 4-5 9-5 15" fill="none" stroke="#c4577f" strokeWidth={1.500} />
  </g>
);
