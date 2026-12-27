// The worth of a job: an ember sun with the number in it.
import type { ReactElement } from 'react';
import { EMBER, INK, PINE } from './colors.ts';

export const BURST = 'M14 .8L17.6 7.4L24.6 3.6L21 10.6L27.4 14L21 17.4L24.6 24.4L17.6 20.6L14 27.2L10.4 20.6L3.4 24.4L7 17.4L.6 14L7 10.6L3.4 3.6L10.4 7.4Z';

export function Burst({ n }: { n: number }): ReactElement {
  return (
    <>
      <path d={BURST} fill={EMBER} stroke={PINE} strokeWidth="1.4" strokeLinejoin="round" />
      <text x="14" y={n > 9 ? 18 : 18.6} fontFamily="Rubik, sans-serif" fontWeight="900" fontSize={n > 9 ? 11 : 13} textAnchor="middle" fill={INK}>{n}</text>
    </>
  );
}

export function Points({ n, size }: { n: number; size: number }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" role="img" aria-label={String(n)} style={{ display: 'block', flex: 'none' }}>
      <Burst n={n} />
    </svg>
  );
}
