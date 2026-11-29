// Floor 2 employees.
import type { ReactElement } from 'react';
import { BR, DG, G, GR, I, INK, O, P, PK, R, W, Y } from './kit';
import type { IconProps } from './kit';

export const Jim = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M12 54h40l-2-26c-1-8-6-14-18-14S13 20 14 28z" fill={Y} fillOpacity={0.85} />
    <path d="M18 54v-6M26 54v-6M34 54v-6M42 54v-6M22 24c-2 4-2 8-1 12M46 22c2 5 2 11 0 15" fill="none" strokeWidth={1.500} stroke={W} />
    <path d="M18 44h28v-6a3 3 0 0 0-3-3H21a3 3 0 0 0-3 3z" fill={c} />
    <path d="M16 38c0-6 6-11 30-9 2 .5 2 4 0 5L22 38z" fill={DG} />
    <path d="M46 29l4-2" fill="none" />
  </g>
);
export const Kevin = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <g transform="rotate(28 30 36)">
      <path d="M12 26h36l-3 24a4 4 0 0 1-4 3H19a4 4 0 0 1-4-3z" fill={c} />
      <path d="M10 26h40" fill="none" strokeWidth={4} />
      <path d="M8 31H3M52 31h5" fill="none" />
    </g>
    <path d="M44 38c10 2 14 10 14 14 0 4-4 5-8 3-3-2-4-3-8-2-5 1-9-1-8-5s6-9 10-10z" fill={R} />
    <path d="M52 48c-2 2-6 2-8 0" fill="none" stroke={O} strokeWidth={2.500} />
    <circle cx="46" cy="42" r="2" fill={G} /><circle cx="53" cy="52" r="2" fill={G} />
  </g>
);
export const Erin = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M12 38V28C12 17 20 10 30 10s18 7 18 18v10" fill="none" stroke={DG} strokeWidth={4} />
    <rect x="6" y="30" width="12" height="18" rx="5" fill={c} />
    <rect x="42" y="30" width="12" height="18" rx="5" fill={c} />
    <path d="M48 46c0 8-6 11-16 11" fill="none" stroke={DG} />
    <circle cx="30" cy="57" r="3" fill={DG} />
    <path d="M30 14c-4-6-10-5-10 0 0 4 6 4 10 0 4 4 10 4 10 0 0-5-6-6-10 0z" fill={PK} />
    <circle cx="30" cy="14" r="2.500" fill={R} />
  </g>
);
export const Creed = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="18" y="8" width="28" height="9" rx="2" fill={c} />
    <path d="M20 17h24l3 6v26a6 6 0 0 1-6 6H23a6 6 0 0 1-6-6V23z" fill="#e6f3fb" fillOpacity={0.7} />
    <path d="M19 40h26v9a5 5 0 0 1-5 5H24a5 5 0 0 1-5-5z" fill={BR} fillOpacity={0.5} stroke="none" />
    <path d="M26 46c0-8 2-12 2-18M32 46c0-6-1-10 2-16M38 46c0-7 3-9 3-15" fill="none" stroke={G} strokeWidth={2.500} />
    <circle cx="28" cy="27" r="2.500" fill={G} /><circle cx="34" cy="28" r="2.500" fill={G} /><circle cx="41" cy="29" r="2.500" fill={G} />
    <circle cx="25" cy="49" r="1.500" fill={P} /><circle cx="31" cy="50" r="1.500" fill={P} /><circle cx="38" cy="49" r="1.500" fill={P} />
  </g>
);
export const Lonny = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M12 6h6l14 44" fill="none" strokeWidth={4} stroke={DG} />
    <path d="M12 6h6l14 44" fill="none" stroke={GR} strokeWidth={1.500} />
    <path d="M30 50h14" fill="none" strokeWidth={4} />
    <circle cx="26" cy="54" r="6" fill={I} /><circle cx="26" cy="54" r="2" fill={GR} />
    <path d="M22 36h-6" fill="none" strokeWidth={3} />
    <path d="M30 24l20-6 6 22-20 6z" fill={c} />
    <path d="M30 24l26 16M43 20l6 22" fill="none" strokeWidth={1.500} />
    <path d="M34 28l8-2" fill="none" stroke={P} strokeWidth={1.500} />
  </g>
);
export const Gabe = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M18 4h8l2 8-6 4-6-4z" fill={c} />
    <path d="M22 16 18 44l4 14 4-14z" fill={c} />
    <path d="M20 26l4 0M20 34l4 0" fill="none" stroke={P} strokeWidth={1.500} />
    <rect x="34" y="12" width="24" height="40" rx="3" fill={BR} />
    <rect x="37" y="17" width="18" height="31" fill={P} />
    <rect x="42" y="9" width="8" height="8" rx="2" fill={GR} />
    <path d="M40 24h12M40 30h12M40 36h8" fill="none" strokeWidth={1.500} />
  </g>
);
export const Kelly = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M14 22h36l4 34H10z" fill={PK} />
    <path d="M22 22c0-14 20-14 20 0" fill="none" strokeWidth={3} />
    <path d="M14 32h36" fill="none" strokeWidth={1.500} />
    <circle cx="32" cy="44" r="6" fill={c} />
    <rect x="24" y="2" width="16" height="24" rx="3" fill={DG} transform="rotate(-12 32 14)" />
    <rect x="26" y="6" width="12" height="15" rx="1" fill={W} transform="rotate(-12 32 14)" />
    <path d="M29 10h6" fill="none" stroke={R} strokeWidth={1.500} transform="rotate(-12 32 14)" />
  </g>
);
export const Andy = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="2" y="8" width="60" height="48" fill={P} stroke="none" />
    <path d="M40 8h22v48H40z" fill={c} fillOpacity={0.3} stroke="none" />
    <path d="M44 22c6-2 12 2 13 8-1 5-6 7-12 6-5-1-7-6-5-9s2-4 4-5z" fill={I} />
    <path d="M44 25c4 0 6 1 6 4M45 33c3 0 6 0 8-2" fill="none" stroke={GR} strokeWidth={1.500} />
    <path d="M8 56 28 34" fill="none" strokeWidth={5} stroke={BR} />
    <ellipse cx="30" cy="42" rx="12" ry="12" fill={c} transform="rotate(-40 30 42)" />
    <circle cx="30" cy="42" r="6" fill={P} />
    <path d="M38 34l16-18" fill="none" strokeWidth={4} stroke={BR} />
    <path d="M22 50l-6 6" fill="none" strokeWidth={1.500} />
  </g>
);
export const Jan = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="14" y="22" width="36" height="34" rx="6" fill="#e6f3fb" fillOpacity={0.7} />
    <path d="M14 30h36M14 50h36" fill="none" strokeWidth={1.500} />
    <rect x="18" y="34" width="28" height="18" rx="3" fill={c} stroke="none" fillOpacity={0.85} />
    <path d="M32 22V14" fill="none" />
    <path d="M32 14c-6-4-4-10 0-12 4 4 6 8 0 12z" fill={Y} />
    <path d="M24 44h16" fill="none" stroke={P} strokeWidth={1.500} />
    <path d="M8 40v-4M56 40v-4M10 28l-3-3M54 28l3-3" fill="none" stroke={PK} strokeWidth={2.500} />
  </g>
);
