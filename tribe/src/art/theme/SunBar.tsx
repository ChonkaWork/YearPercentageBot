// The evening clock: a strip of sky, pines, and the sun going down as the deck runs out. The one gradient of the game.
import type { ReactElement } from 'react';
import { useSvgId } from './CardShell.tsx';
import { EMBER, PALETTE, PINE } from './colors.ts';

export interface SunBarProps {
  /** 0 with a full deck, 1 with an empty one. */
  progress: number;
  left: number;
  width: number;
  /** The last round: no sun, an afterglow. A string is written on it. */
  last?: boolean | string;
}

export const SUN_BAR_HEIGHT = 22;

const pine = (x: number, s: number): ReactElement => (
  <path key={x} transform={`translate(${x} 18) scale(${s})`} d="M0 -16L5 -9H-5ZM0 -12L6 -4H-6ZM0 -8L7 1H-7Z" fill={PINE} />
);

export function SunBar({ progress, left, width, last }: SunBarProps): ReactElement {
  const sky = useSvgId();
  const p = Math.min(1, Math.max(0, progress));
  const x = 12 + (width - 64) * p, y = 7 + 9 * p;
  return (
    <svg width={width} height={SUN_BAR_HEIGHT} viewBox={`0 0 ${width} ${SUN_BAR_HEIGHT}`} aria-hidden="true" style={{ display: 'block', flex: 'none' }}>
      <linearGradient id={sky}><stop stopColor="#2B5566" /><stop offset="1" stopColor="#57405A" /></linearGradient>
      <rect width={width} height={SUN_BAR_HEIGHT} fill={last ? '#4A3440' : `url(#${sky})`} />
      {last ? <ellipse cx={width - 70} cy="19" rx="70" ry="9" fill={EMBER} opacity=".22" /> : (
        <>
          <circle cx={x} cy={y} r="11" fill={EMBER} opacity=".25" />
          <circle cx={x} cy={y} r="7" fill={EMBER} />
        </>
      )}
      <rect y="17" width={width} height="5" fill={PINE} />
      {[pine(12, 1), pine(27, .88), pine(44, .76), pine(width - 98, .8), pine(width - 80, .92), pine(width - 64, 1.04)]}
      {typeof last === 'string' && <text x={width / 2} y="12.6" fontFamily="Rubik, sans-serif" fontWeight="700" fontSize="11.5" textAnchor="middle" fill={PALETTE.text}>{last}</text>}
      <rect x={width - 42} y="2.5" width="34" height="15" rx="7.5" fill={PALETTE.night0} opacity=".75" />
      <text x={width - 25} y="14.2" fontFamily="Rubik, sans-serif" fontWeight="700" fontSize="11.5" textAnchor="middle" fill={PALETTE.text}>{left}</text>
    </svg>
  );
}
