// The small icons (docs/PLAN.md 9.6): 16 grid, two tones.
import type { ReactElement, ReactNode } from 'react';
import { PALETTE } from '../content/look.ts';
import { box, c, f, s, WHITE } from './kit.tsx';

export type IconName = 'str' | 'coin' | 'mess' | 'card' | 'bulb' | 'bulbOff' | 'asleep' | 'dome' | 'star' | 'starOff' | 'lock' | 'arrow' | 'log' | 'help';

const STAR = 'M8 0.600L10.100 5.200L15.200 5.800L11.400 9.200L12.500 14.200L8 11.700L3.500 14.200L4.600 9.200L0.800 5.800L5.900 5.200Z';

const DRAW: Record<IconName, () => ReactNode> = {
  // the rubber glove
  str: () => (<>
    {f('M4 12.500L3.800 9.500Q1.200 8.200 1.200 6.200Q2 5 3.200 6L4.400 7.400L4 2.600Q4.800 1.200 6 2.600L6.400 6.200L6.600 1.400Q7.600 0 8.600 1.400L8.900 6.200L9.800 2Q10.900 0.900 11.700 2.200L11.300 7L12.600 4.600Q13.800 3.800 14.200 5.200L12.600 10Q12.600 11.500 12 12.500Z', PALETTE.strHi)}
    {box(3.200, 12.200, 9.800, 3.400, 1, PALETTE.str)}
  </>),
  coin: () => (<>{c(8, 8, 7.500, PALETTE.brassLo)}{c(7.700, 7.700, 6, PALETTE.gold)}{[0, 72, 144, 216, 288].map((a) => <g key={a} transform={`rotate(${a} 7.700 7.700)`}>{c(7.700, 5.300, 1.700, PALETTE.brassLo)}</g>)}{c(7.700, 7.700, 1.300, PALETTE.lamp)}</>),
  mess: () => (<>
    {f('M3.500 13.500Q0.500 13.200 0.800 10.500Q1 8.300 3.400 8.200Q2.600 4.600 6 4.200Q7.200 2.200 9.600 3Q12.400 3.600 11.900 6.600Q15.400 6.400 15.300 10Q15.200 13.400 12 13.500Z', PALETTE.messHi)}
    {f('M3.500 13.500Q1 13.200 0.900 11.400Q4 12.600 7 11.400Q11 13 15.200 10.600Q15 13.400 12 13.500Z', PALETTE.mess)}
    {s('M9.500 1.500Q12 0.200 13.800 1.200Q13 3.800 10.200 3.400M10.200 3.200L12.600 1.800', PALETTE.mess, 1)}{c(5.600, 7.600, 1.100, WHITE, 0.7)}
  </>),
  card: () => (<>{box(5.200, 1.200, 9, 12.500, 1.500, PALETTE.brass)}{box(2, 2.800, 9.200, 12.600, 1.500, PALETTE.cream)}{s('M4 6H9.200M4 9H9.200M4 12H7.500', PALETTE.inkLo, 1.1)}</>),
  bulb: () => (<>{c(8, 6.400, 6.200, PALETTE.lamp, 0.4)}{f('M8 1.600Q12.800 1.800 12.800 6.200Q12.800 8.400 11 10.200L10.500 11.600H5.500L5 10.200Q3.200 8.400 3.200 6.200Q3.200 1.800 8 1.600Z', PALETTE.gold)}{c(6.200, 4.800, 1.500, WHITE)}{box(5.500, 11.800, 5, 3.600, 1.2, PALETTE.brass)}</>),
  bulbOff: () => (<>{f('M8 1.600Q12.800 1.800 12.800 6.200Q12.800 8.400 11 10.200L10.500 11.600H5.500L5 10.200Q3.200 8.400 3.200 6.200Q3.200 1.800 8 1.600Z', '#6B5443')}{s('M5 5.500Q5.200 3.800 7 3.400', '#9A836C', 1.2)}{box(5.500, 11.800, 5, 3.600, 1.2, '#4A382A')}</>),
  asleep: () => (<>{s('M1.500 6Q8 13.500 14.500 6', PALETTE.textLo, 2)}{s('M3 9L1.500 11.500M8 10.500V13.500M13 9L14.500 11.500', PALETTE.textLo, 1.6)}</>),
  dome: () => (<>{f('M2.500 13V8Q2.500 1.800 8 1.800T13.500 8V13Z', '#9FD0D8', 0.45)}{s('M2.500 13V8Q2.500 1.800 8 1.800T13.500 8V13', WHITE, 1.2)}{s('M4.800 9Q4.600 5 7 4', WHITE, 1.3)}{c(8, 1.400, 1.300, PALETTE.gold)}{box(0.800, 12.500, 14.400, 3, 1, PALETTE.woodHi)}</>),
  star: () => (<>{f(STAR, PALETTE.gold)}{f('M8 0.600L10.100 5.200L15.200 5.800L11.400 9.200L12.500 14.200L8 11.700L9 7Z', PALETTE.brass)}</>),
  starOff: () => (<>{f(STAR, '#4A382A')}<path d={STAR} fill="none" stroke="#8A6224" strokeWidth="1" strokeLinejoin="round" /></>),
  lock: () => (<>{s('M5 8V5Q5 2 8 2T11 5V8', PALETTE.textLo, 2)}{box(2.800, 7, 10.400, 8.200, 1.800, PALETTE.brass)}{c(8, 10.400, 1.400, PALETTE.ink)}{s('M8 11V13', PALETTE.ink, 1.3)}</>),
  arrow: () => f('M1.500 6H8V2L15 8L8 14V10H1.500Z', PALETTE.gold),
  log: () => (<>{box(2.500, 2.500, 11, 13, 1.500, PALETTE.woodHi)}{box(4, 4, 8, 10, 0.500, PALETTE.cream)}{box(5.500, 1, 5, 3, 1, PALETTE.brass)}{s('M5.500 7H10.500M5.500 9.500H10.500M5.500 12H8.500', PALETTE.inkLo, 1)}</>),
  help: () => (<><circle cx="8" cy="8" r="6.800" fill="none" stroke={PALETTE.brass} strokeWidth="1.8" />{s('M5.800 6.200Q5.800 4.200 8 4.200T10.200 6Q10.200 7.200 8 8.400V9.200', PALETTE.lamp, 1.7)}{c(8, 11.700, 1.100, PALETTE.lamp)}</>),
};

export function Icon({ name, size }: { name: IconName; size: number }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false" data-art={name} style={{ display: 'block', flex: 'none' }}>
      {DRAW[name]()}
    </svg>
  );
}
