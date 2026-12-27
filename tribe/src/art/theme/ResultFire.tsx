// The fire over a result column: the winner's has a big halo, the loser's a small one.
import type { ReactElement } from 'react';
import { EMBER, RED } from './colors.ts';

export function ResultFire({ big, size }: { big: boolean; size: number }): ReactElement {
  const s = big ? 1 : .68;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" data-big={big} style={{ display: 'block', flex: 'none' }}>
      <circle cx="32" cy="34" r={big ? 30 : 19} fill={EMBER} opacity=".18" />
      {big && <circle cx="32" cy="36" r="22" fill={EMBER} opacity=".18" />}
      <g transform={`translate(32 54) scale(${s}) translate(-32 -54)`}>
        <path fill={RED} d="M32 4C35 16 50 22 50 38A18 18 0 0 1 14 38C14 30 20 27 21 18C26 21 30 16 32 4Z" />
        <path fill={EMBER} d="M32 22C35 31 43 33 43 42A11 11 0 0 1 21 42C21 36 26 34 27 30C30 31 32 28 32 22Z" />
        <path fill="#FFE9A8" d="M32 38C35 42 37 43 37 47A5 5 0 0 1 27 47C27 43 30 42 32 38Z" />
        <path d="M13 53L51 61M51 53L13 61" stroke="#8A5A33" strokeWidth="6" strokeLinecap="round" />
      </g>
    </svg>
  );
}
