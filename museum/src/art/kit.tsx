// Shared primitives of the drawings. No ids, no gradients: flat shapes, light from the upper left.
import type { ReactElement, ReactNode } from 'react';
import { PALETTE } from '../content/look.ts';

export const INK = PALETTE.ink;
export const WHITE = '#FFF6E0';

/** A filled path. */
export const f = (d: string, fill: string, opacity?: number): ReactElement => <path d={d} fill={fill} opacity={opacity} />;
/** A stroked path with round ends. */
export const s = (d: string, stroke: string, width: number, opacity?: number): ReactElement => (
  <path d={d} fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" opacity={opacity} />
);
export const c = (x: number, y: number, r: number, fill: string, opacity?: number): ReactElement => <circle cx={x} cy={y} r={r} fill={fill} opacity={opacity} />;
export const e = (x: number, y: number, rx: number, ry: number, fill: string, rot = 0, opacity?: number): ReactElement => (
  <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={fill} opacity={opacity} transform={rot ? `rotate(${rot} ${x} ${y})` : undefined} />
);
export const box = (x: number, y: number, w: number, h: number, rx: number, fill: string, opacity?: number): ReactElement => (
  <rect x={x} y={y} width={w} height={h} rx={rx} fill={fill} opacity={opacity} />
);
export const g = (transform: string, ...kids: ReactNode[]): ReactElement => <g transform={transform}>{kids.map((k, i) => <g key={i}>{k}</g>)}</g>;

export interface EyeOpts {
  /** Where the pupil looks, in units of the drawing. */
  dx?: number; dy?: number;
  /** 0 wide open, 0.5 half shut, 1 closed. */
  lid?: number;
  /** The colour of the lid. */
  skin?: string;
  /** Size of the pupil relative to the eye. */
  p?: number;
}

export function eye(x: number, y: number, r: number, o: EyeOpts = {}): ReactElement {
  const { dx = 0, dy = 0, lid = 0, skin = '#8A5A3C', p = 0.52 } = o;
  if (lid >= 1) return s(`M${x - r} ${y}Q${x} ${y + r * 0.95} ${x + r} ${y}`, INK, Math.max(1.6, r * 0.3));
  const cut = y - r + 2 * r * lid;
  const w = Math.sqrt(Math.max(0, r * r - (cut - y) ** 2));
  // The pupil never hides under the lid.
  const py = lid > 0 ? Math.max(y + dy, cut + r * p * 0.55) : y + dy;
  return (
    <g>
      {c(x, y, r, WHITE)}
      {c(x + dx, py, r * p, INK)}
      {c(x + dx - r * p * 0.34, py - r * p * 0.34, r * p * 0.32, '#fff')}
      {lid > 0 && f(`M${x - w} ${cut}A${r + 0.3} ${r + 0.3} 0 ${lid > 0.5 ? 1 : 0} 1 ${x + w} ${cut}Z`, skin)}
      {lid > 0 && s(`M${x - w} ${cut}L${x + w} ${cut}`, INK, r * 0.17)}
    </g>
  );
}

/** An eyebrow. */
export const brow = (d: string, w = 3.6): ReactElement => s(d, INK, w);

/** A round yawning mouth with a tongue. */
export const yawn = (x: number, y: number, rx: number, ry: number): ReactElement => (
  <g>
    {e(x, y, rx, ry, INK)}
    {e(x, y + ry * 0.45, rx * 0.62, ry * 0.42, '#C8605A')}
  </g>
);

export const blush = (x: number, y: number, r = 4): ReactElement => e(x, y, r * 1.3, r * 0.8, '#E8806A', 0, 0.55);

/** A four-point sparkle. */
export const spark = (x: number, y: number, r: number, fill: string = PALETTE.lamp): ReactElement =>
  f(`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`, fill);

/** A soft puff of steam, smoke or dust made of three circles. */
export const puff = (x: number, y: number, r: number, fill: string, opacity = 1): ReactElement => (
  <g opacity={opacity}>
    {c(x, y, r, fill)}
    {c(x + r * 0.95, y + r * 0.25, r * 0.7, fill)}
    {c(x - r * 0.75, y + r * 0.45, r * 0.6, fill)}
  </g>
);
