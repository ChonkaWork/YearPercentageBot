// Floor 1 employees. Every icon is a 64x64 picture of objects only.
import type { ReactElement } from 'react';
import { BR, DG, G, GR, I, INK, O, P, PK, R, Y } from './kit';
import type { IconProps } from './kit';

export const PamRec = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M10 38h32v10a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" fill={c} />
    <path d="M8 31a3 3 0 0 1 3-3h28a3 3 0 0 1 3 3v3H8z" fill={DG} />
    <circle cx="26" cy="43" r="4" fill={P} />
    <path d="M12 34c-4 2 4 5 0 7s4 5 0 7" fill="none" />
    <path d="M45 41h14l-2 15H47z" fill={P} />
    <path d="M52 41V28" fill="none" stroke={G} />
    <path d="M52 27c-6-2-6-9-4-12 2 1 4 3 4 5 0-2 2-4 4-5 2 3 2 10-4 12z" fill={PK} />
  </g>
);
export const Toby = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M8 18a3 3 0 0 1 3-3h14l5 6h23a3 3 0 0 1 3 3v26a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z" fill={c} />
    <rect x="15" y="30" width="24" height="14" rx="2" fill={P} />
    <path d="M19 35h14M19 39h9" fill="none" strokeWidth={1.500} />
    <path d="M46 24v26a5 5 0 0 0 10 0V30a3 3 0 0 0-6 0v18a1.500 1.500 0 0 0 3 0V34" fill="none" stroke={GR} strokeWidth={2.500} />
    <path d="M47 52c1.500-2 4.500-2 6 0" fill="none" strokeWidth={1.500} />
  </g>
);
export const RyanTemp = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="8" y="30" width="42" height="24" rx="4" fill={c} />
    <rect x="13" y="35" width="24" height="14" rx="2" fill={O} />
    <path d="M17 49v-8M23 49v-8M29 49v-8" fill="none" stroke={R} />
    <circle cx="43" cy="38" r="2.500" fill={P} /><circle cx="43" cy="46" r="2.500" fill={P} />
    <path d="M18 24c-4-3 4-5 0-9M28 24c-4-3 4-5 0-10M38 24c-4-3 4-5 0-9" fill="none" stroke={DG} strokeWidth={3} />
    <path d="M54 22c3 3 3 6 0 8-3-2-3-5 0-8z" fill={Y} />
  </g>
);
export const Meredith = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M4 26h12v22H4z" fill={c} />
    <rect x="14" y="24" width="26" height="26" rx="9" fill={P} />
    <path d="M20 24v26M27 24v26M34 24v26" fill="none" strokeWidth={1.500} stroke={GR} />
    <path d="M42 20h8v6c4 2 6 5 6 9v17a3 3 0 0 1-3 3H41a3 3 0 0 1-3-3V35c0-4 2-7 4-9z" fill={GR} />
    <rect x="43" y="14" width="6" height="7" rx="1.500" fill={DG} />
    <path d="M44 38h8" fill="none" stroke={R} strokeWidth={3} />
  </g>
);
export const Phyllis = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <circle cx="30" cy="36" r="19" fill={c} />
    <path d="M14 30c10 2 20-2 29-8M12 38c12 2 24-1 34-9M16 47c10 1 20-3 28-10M24 19c-4 10-3 22 4 33M34 18c-4 10-3 22 3 33" fill="none" strokeWidth={1.500} stroke={P} />
    <path d="M44 48c6 4 8 8 14 6" fill="none" />
    <path d="M46 6 20 52M54 12 26 54" fill="none" stroke={GR} strokeWidth={3} />
    <circle cx="46" cy="6" r="2.500" fill={Y} /><circle cx="54" cy="12" r="2.500" fill={Y} />
  </g>
);
export const Roy = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M10 26v-9a3 3 0 0 1 6 0v8m0-10a3 3 0 0 1 6 0v9m0-9a3 3 0 0 1 6 0v10m0-8a3 3 0 0 1 6 0v18c0 8-5 14-13 14s-12-5-12-12l-5-9a3 3 0 0 1 5-3l3 4" fill={Y} />
    <path d="M12 44h18" fill="none" />
    <rect x="33" y="8" width="25" height="40" rx="3" fill={c} />
    <rect x="36" y="11" width="19" height="34" fill="#dff1fa" />
    <path d="M52 11 44 27l6 3-9 15" fill="none" stroke={I} strokeWidth={1.800} />
    <path d="M36 52h22" fill="none" stroke={BR} strokeWidth={4} />
  </g>
);
export const Oscar = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="12" y="24" width="40" height="34" rx="4" fill={c} />
    <rect x="17" y="29" width="30" height="8" rx="1.500" fill="#dff1fa" />
    <path d="M19 42h4M30 42h4M41 42h4M19 48h4M30 48h4M41 48h4M19 54h4M30 54h4M41 54h4" fill="none" stroke={P} strokeWidth={3} />
    <circle cx="20" cy="17" r="9" fill="#e6f3fb" fillOpacity={0.6} /><circle cx="44" cy="17" r="9" fill="#e6f3fb" fillOpacity={0.6} />
    <path d="M29 16c2-2 4-2 6 0M11 15 4 12M53 15l7-3" fill="none" />
  </g>
);
export const Stanley = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="6" y="8" width="38" height="38" rx="2" fill={P} />
    <path d="M6 20.600h38M6 33.300h38M18.700 8v38M31.300 8v38" fill="none" strokeWidth={1.200} />
    <rect x="18.700" y="8" width="12.600" height="12.600" fill={I} /><rect x="6" y="33.300" width="12.700" height="12.700" fill={I} /><rect x="31.300" y="20.600" width="12.700" height="12.700" fill={I} />
    <path d="M26 56 52 22l5 4-26 34-7 2z" fill={Y} />
    <path d="M52 22l5 4 3-4-5-4z" fill={PK} />
    <path d="M10 56c0-5 5-8 11-8s9 3 9 6-4 5-10 5-10-1-10-3z" fill={c} />
    <path d="M14 53c3-2 6-2 9 0M20 49c-1 3 1 5 4 6" fill="none" strokeWidth={1.500} stroke={P} />
  </g>
);
