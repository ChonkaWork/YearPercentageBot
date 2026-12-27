// The five band ornaments, one tile 12 x 10. Drawn tile by tile (no SVG patterns, so no ids and no seams).
import type { ReactElement } from 'react';
import type { Role } from '../../shared/types.ts';
import { ROLE_LOOK, ornamentInk } from './colors.ts';

const dot = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const n2 = (v: number): number => Math.round(v * 100) / 100;

/** The shape of one tile, its left edge at x. */
const TILE: Record<Role, (x: number) => string> = {
  r1: (x) => `M${x} 6Q${x + 3} 1.5 ${x + 6} 6T${x + 12} 6`,
  r2: (x) => `M${x + 6} 1L${x + 11} 5L${x + 6} 9L${x + 1} 5ZM${x + 6} 3.6L${x + 4.2} 5L${x + 6} 6.4L${x + 7.8} 5Z`,
  r3: (x) => [[2, 3], [6, 3], [10, 3], [4, 7], [8, 7]].map(([a, b]) => dot(x + a!, b!, 1.4)).join(''),
  r4: (x) => `M${x + 6} 1L${x + 7.1} 3.9L${x + 10} 5L${x + 7.1} 6.1L${x + 6} 9L${x + 4.9} 6.1L${x + 2} 5L${x + 4.9} 3.9Z${dot(x + 12, 5, 0.9)}`,
  r5: (x) => `M${x} 9V6.5H${x + 3}V4H${x + 5}V1.5H${x + 7}V4H${x + 9}V6.5H${x + 12}V9Z`,
};

/** A band of the craft's ornament at (x, y) inside an SVG; the tile is scaled to the height and centred. */
export function Band({ role, x = 0, y = 0, width, height }: { role: Role; x?: number; y?: number; width: number; height: number }): ReactElement {
  const s = height / 10, w = width / s;
  const count = Math.ceil(w / 12) + 2;
  const start = n2(w / 2 - 6 - Math.ceil(count / 2) * 12);
  let d = '';
  for (let i = 0; i <= count; i++) d += TILE[role](n2(start + i * 12));
  const ink = ornamentInk(role);
  return (
    <svg x={x} y={y} width={width} height={height} viewBox={`0 0 ${n2(w)} 10`} preserveAspectRatio="none" overflow="hidden">
      <rect width={n2(w)} height="10" fill={ROLE_LOOK[role].dark} />
      {role === 'r1'
        ? <path d={d} fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
        : <path d={d} fill={ink} fillRule={role === 'r2' ? 'evenodd' : 'nonzero'} />}
    </svg>
  );
}

export function Ornament({ role, width, height }: { role: Role; width: number; height: number }): ReactElement {
  return <svg width={width} height={height} aria-hidden="true" style={{ display: 'block' }}><Band role={role} width={width} height={height} /></svg>;
}

/** The top edge of the screen, the sheets and the title: a pine line and three ornaments in miniature, 14 px high. */
export function BlanketBorder({ width }: { width: number }): ReactElement {
  return (
    <svg width={width} height={14} aria-hidden="true" style={{ display: 'block' }}>
      <rect width={width} height="2" fill="#0B1418" />
      <Band role="r1" y={2} width={width} height={4} />
      <Band role="r3" y={6} width={width} height={4} />
      <Band role="r5" y={10} width={width} height={4} />
    </svg>
  );
}
