// One of the five cells of my fire: the craft's icon, my count, and how many I may call now on its ornament.
import type { ReactElement } from 'react';
import type { Role } from '../../shared/types.ts';
import { useSvgId } from './CardShell.tsx';
import { HIDE, PINE, ROLE_LOOK } from './colors.ts';
import { CraftMark } from './Icons.tsx';
import { Band } from './Ornament.tsx';

export interface CraftCellProps {
  role: Role;
  count: number;
  upTo: number;
  width: number;
  height: number;
  /** A person of this craft is on the path. */
  bright?: boolean;
}

export function CraftCell({ role, count, upTo, width, height, bright }: CraftCellProps): ReactElement {
  const clip = useSvgId();
  const k = ROLE_LOOK[role];
  const bandH = Math.round(Math.max(15, height * .32));
  const top = height - bandH;
  const icon = Math.round(Math.min(width * .34, top * .62, 24));
  const number = Math.round(Math.min(width * .38, top * .66, 26));
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} overflow="visible" aria-hidden="true" data-bright={bright || undefined} style={{ display: 'block', flex: 'none', overflow: 'visible' }}>
      <clipPath id={clip}><rect width={width} height={height} rx="8" /></clipPath>
      <g clipPath={`url(#${clip})`} opacity={count ? 1 : .55}>
        <rect width={width} height={height} fill={k.color} />
        <CraftMark role={role} x={width * .1} y={(top - icon) / 2 + 1} size={icon} color={k.on} />
        <text x={width * .76} y={top / 2 + number * .36 + 1} fontFamily="Rubik, sans-serif" fontWeight="900" fontSize={number} textAnchor="middle" fill={k.on}>{count}</text>
        <Band role={role} y={top} width={width} height={bandH} />
        <rect y={top} width={width} height={bandH} fill={PINE} opacity=".55" />
        <text x={width / 2} y={top + bandH / 2 + 3.9} fontFamily="Rubik, sans-serif" fontWeight="700" fontSize="11" textAnchor="middle" fill="#F6EBD3">{`до ${upTo}`}</text>
      </g>
      {role === 'r4' && !bright && <rect x=".75" y=".75" width={width - 1.5} height={height - 1.5} rx="7.4" fill="none" stroke={HIDE} strokeWidth="1.5" opacity={count ? .55 : .3} />}
      {bright && <rect x=".2" y=".2" width={width - .4} height={height - .4} rx="8" fill="none" stroke={HIDE} strokeWidth="2.4" />}
    </svg>
  );
}
