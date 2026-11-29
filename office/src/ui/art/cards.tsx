// Deck cards.
import type { ReactElement } from 'react';
import { B, BR, DG, G, GR, I, INK, O, P, PK, R, W, Y } from './kit';
import type { IconProps } from './kit';

export const Coffee = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M14 20h36l-5 36a3 3 0 0 1-3 2H22a3 3 0 0 1-3-2z" fill={P} />
    <path d="M16 28h32l-1 8H17z" fill={BR} stroke="none" />
    <path d="M13 20h38v-5H13z" fill={DG} />
    <path d="M22 10c-3-4 3-6 0-9M32 10c-3-4 3-6 0-9M42 10c-3-4 3-6 0-9" fill="none" stroke={GR} strokeWidth={2} />
    <circle cx="32" cy="48" r="4" fill={c} />
  </g>
);
export const Spam = (): ReactElement => (
  <g {...INK}>
    <rect x="6" y="14" width="52" height="38" rx="3" fill={P} />
    <path d="M6 16l26 20 26-20" fill="none" />
    <rect x="10" y="38" width="44" height="10" fill={R} stroke="none" />
    <path d="M13 43h6M23 43h4M31 43h8M43 43h8" fill="none" stroke={Y} strokeWidth={3} />
    <circle cx="50" cy="12" r="8" fill={Y} />
    <path d="M50 8v5M50 15.500v.5" fill="none" strokeWidth={2.500} />
  </g>
);
export const Bonus = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="6" y="18" width="52" height="38" rx="3" fill={P} />
    <path d="M6 20l26 20 26-20" fill="none" />
    <circle cx="22" cy="14" r="10" fill={Y} /><circle cx="42" cy="10" r="10" fill={Y} />
    <path d="M22 9v10M42 5v10M18 12h8M38 8h8" fill="none" strokeWidth={1.800} />
    <circle cx="32" cy="48" r="4" fill={c} />
  </g>
);
export const Pretzel = (): ReactElement => (
  <g {...INK}>
    <path d="M32 54C16 54 6 44 8 30c1-10 8-14 14-12 7 2 10 10 10 20 0-10 3-18 10-20 6-2 13 2 14 12 2 14-8 24-24 24z" fill="none" strokeWidth={9} stroke={BR} />
    <path d="M32 54C16 54 6 44 8 30c1-10 8-14 14-12 7 2 10 10 10 20 0-10 3-18 10-20 6-2 13 2 14 12 2 14-8 24-24 24z" fill="none" strokeWidth={5} stroke={O} />
    <path d="M14 26h2M20 22h2M44 22h2M50 28h2M12 38h2M50 40h2M30 46h2M24 50h2M38 50h2" fill="none" strokeWidth={3} stroke={W} />
  </g>
);
export const Client = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="8" y="38" width="48" height="8" rx="1" fill={P} /><rect x="8" y="46" width="48" height="8" rx="1" fill={P} />
    <path d="M8 42h48M8 50h48" fill="none" strokeWidth={1} stroke={GR} />
    <path d="M4 22l14-4 14 4 14-4 14 4v14L46 34 32 38 18 34 4 36z" fill={c} />
    <path d="M18 18v16M46 18v16" fill="none" />
    <path d="M24 28c4 4 12 4 16 0" fill="none" stroke={P} strokeWidth={3} />
  </g>
);
export const Training = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M10 6h44v36H10z" fill={P} />
    <path d="M16 12h10M30 12h6" fill="none" strokeWidth={1.500} />
    <path d="M14 36l10-8 8 4 14-14" fill="none" stroke={G} strokeWidth={3} />
    <path d="M46 18h6v6" fill="none" stroke={G} strokeWidth={3} />
    <path d="M18 42 12 60M46 42l6 18M32 42v18" fill="none" strokeWidth={3} stroke={DG} />
    <rect x="22" y="2" width="20" height="4" fill={c} />
  </g>
);
export const Report = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M12 4h30l10 10v46H12z" fill={P} />
    <path d="M42 4v10h10" fill="none" />
    <path d="M18 24h28M18 32h28M18 40h28M18 48h28M30 20v32" fill="none" strokeWidth={1.200} stroke={GR} />
    <rect x="18" y="20" width="12" height="4" fill={c} stroke="none" />
    <circle cx="44" cy="46" r="11" fill={G} />
    <path d="m38 46 4 4 8-9" fill="none" stroke={W} strokeWidth={3} />
  </g>
);
export const Reminder = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="6" y="14" width="52" height="38" rx="3" fill={P} />
    <path d="M6 16l26 20 26-20" fill="none" />
    <circle cx="48" cy="14" r="11" fill={R} />
    <path d="M48 8v8M48 19.500v.5" fill="none" stroke={W} strokeWidth={3} />
    <path d="M12 44h16" fill="none" strokeWidth={3} stroke={c} />
  </g>
);
export const Petty = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M12 26a6 6 0 0 1 6-6h28a6 6 0 0 1 6 6v6H12z" fill={c} />
    <rect x="8" y="32" width="48" height="24" rx="3" fill={DG} />
    <path d="M24 20v-4a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v4" fill="none" strokeWidth={3} />
    <rect x="28" y="30" width="8" height="9" rx="1.500" fill={Y} />
    <circle cx="32" cy="34" r="1.500" fill={I} />
    <path d="M36 44h14" fill="none" stroke={GR} strokeWidth={2} />
    <path d="M14 36h6" fill="none" stroke={GR} strokeWidth={2} />
    <path d="M52 18l8-4M52 12l6-6" fill="none" stroke={Y} strokeWidth={3} />
  </g>
);
export const Party = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M2 8c14 10 46 10 60 0" fill="none" strokeWidth={1.800} />
    <path d="M10 11l-3 12 8-5zM24 14l-2 12 8-6zM38 14l1 12 7-8zM52 11l3 12 5-8z" fill={c} />
    <path d="M18 10 14 22 22 14M32 14l-2 11M46 11l2 12" fill="none" stroke="none" />
    <rect x="8" y="40" width="48" height="18" rx="2" fill={P} />
    <path d="M8 46c6 4 8-2 12 2s6-2 12 2 8-2 12 2 8-2 12 0" fill={PK} />
    <path d="M32 40v-8M26 40v-6M38 40v-6" fill="none" strokeWidth={3} stroke={B} />
    <path d="M32 30c-3-3 0-5 0-5s3 2 0 5z" fill={Y} />
  </g>
);
export const Invoice = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="10" y="8" width="44" height="52" rx="3" fill={BR} />
    <rect x="14" y="14" width="36" height="42" fill={P} />
    <rect x="22" y="4" width="20" height="9" rx="3" fill={GR} />
    <path d="M18 22h28M18 28h22M18 34h26" fill="none" strokeWidth={1.500} />
    <circle cx="40" cy="46" r="9" fill="none" stroke={R} strokeWidth={3} />
    <path d="M34 46h12" fill="none" stroke={R} strokeWidth={2.500} />
    <circle cx="20" cy="46" r="3" fill={c} />
  </g>
);
export const Deadline = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <circle cx="28" cy="36" r="22" fill={P} />
    <path d="M28 20v16l10 6" fill="none" strokeWidth={3} />
    <path d="M28 16v2M28 54v2M12 36h2M42 36h2" fill="none" />
    <path d="M44 20c6-6 10-6 16-8" fill="none" strokeWidth={2.500} stroke={DG} />
    <path d="M60 6c3 3 3 7 0 9-3-2-3-6 0-9z" fill={Y} />
    <path d="M60 9c1 2 1 3 0 4" fill="none" stroke={R} strokeWidth={2} />
    <circle cx="28" cy="36" r="2.500" fill={c} />
  </g>
);
export const Dundie = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="16" y="50" width="32" height="10" rx="2" fill={BR} />
    <rect x="22" y="44" width="20" height="6" rx="1" fill={Y} />
    <path d="M32 44V32M26 26c0-6 12-6 12 0v6H26z" fill={Y} />
    <path d="M18 24 32 34 46 24 42 14H22z" fill={Y} />
    <path d="M26 20l12 0" fill="none" strokeWidth={1.500} />
    <circle cx="32" cy="8" r="5" fill={Y} />
    <path d="M24 54h16" fill="none" stroke={P} strokeWidth={2} />
    <circle cx="52" cy="14" r="2" fill={c} stroke="none" />
  </g>
);
export const Confroom = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="8" y="26" width="48" height="16" rx="8" fill={c} />
    <path d="M22 42v14M42 42v14" fill="none" strokeWidth={3} />
    <rect x="8" y="10" width="10" height="12" rx="3" fill={DG} /><rect x="27" y="8" width="10" height="12" rx="3" fill={DG} /><rect x="46" y="10" width="10" height="12" rx="3" fill={DG} />
    <rect x="6" y="48" width="10" height="10" rx="3" fill={DG} /><rect x="48" y="48" width="10" height="10" rx="3" fill={DG} />
  </g>
);
export const Sicknote = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M12 4h32l8 8v48H12z" fill={P} />
    <path d="M44 4v8h8" fill="none" />
    <path d="M30 18v14M23 25h14" fill="none" stroke={R} strokeWidth={5} />
    <path d="M18 42h22M18 48h16" fill="none" strokeWidth={1.500} />
    <circle cx="44" cy="48" r="9" fill="none" stroke={c} strokeWidth={3} />
    <path d="M39 48h10M44 43v10" fill="none" stroke={c} strokeWidth={1.500} />
  </g>
);
export const Complaint = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <path d="M8 34h48l-5 24H13z" fill={BR} />
    <path d="M8 34l10 8h28l10-8" fill="none" />
    <path d="M20 8h24v30H20z" fill={P} transform="rotate(-8 32 24)" />
    <path d="M25 16h14M25 22h14M25 28h8" fill="none" strokeWidth={1.500} transform="rotate(-8 32 24)" />
    <path d="M40 30l8 8" fill="none" stroke={c} strokeWidth={0} />
    <path d="M28 48h8" fill="none" stroke={P} strokeWidth={3} />
    <circle cx="48" cy="12" r="8" fill={R} />
    <path d="M48 8v5M48 15.500v.5" fill="none" stroke={W} strokeWidth={2.500} />
  </g>
);
export const Firedrill = (): ReactElement => (
  <g {...INK}>
    <path d="M14 46c0-14 6-24 18-24s18 10 18 24z" fill={R} />
    <rect x="10" y="46" width="44" height="8" rx="2" fill={DG} />
    <rect x="28" y="14" width="8" height="8" rx="2" fill={GR} />
    <path d="M22 34c0-5 3-9 7-10" fill="none" stroke={W} strokeWidth={2.500} />
    <path d="M6 24 2 20M6 34H1M58 24l4-4M58 34h5M20 8l-3-4M44 8l3-4" fill="none" stroke={Y} strokeWidth={3} />
  </g>
);
export const Wuphf = ({ c }: IconProps): ReactElement => (
  <g {...INK}>
    <rect x="4" y="28" width="22" height="30" rx="3" fill={DG} />
    <rect x="7" y="32" width="16" height="9" fill="#dff1fa" />
    <path d="M8 46h4M14 46h4M8 51h4M14 51h4" fill="none" stroke={P} strokeWidth={2} />
    <rect x="30" y="38" width="30" height="20" rx="3" fill={c} />
    <rect x="34" y="32" width="22" height="6" fill={P} />
    <path d="M36 48h18" fill="none" stroke={P} strokeWidth={3} />
    <rect x="8" y="8" width="16" height="14" rx="3" fill={GR} />
    <path d="M12 12h8" fill="none" strokeWidth={3} />
    <path d="M30 20c0-8 8-14 18-14s14 4 14 10-6 10-14 10l-6 5 1-6c-8-1-13-3-13-5z" fill={W} />
    <path d="M40 14h12M40 19h8" fill="none" strokeWidth={1.800} />
    <path d="M28 4l-3-3M36 2l1-2M2 22l-2-1" fill="none" stroke={R} strokeWidth={2.500} />
  </g>
);
