// The wall behind an exhibit (docs/PLAN.md 9.3): the hall's deep colour, a pale pattern, a skirting board.
import type { ReactElement, ReactNode } from 'react';
import { HALL_LOOK, PALETTE } from '../content/look.ts';
import type { Hall } from '../shared/types.ts';
import { box, c, e, f, s } from './kit.tsx';

const reeds = (x: number, y: number, colour: string): ReactNode => (
  <>
    {s(`M${x} ${y}Q${x - 2} ${y - 22} ${x - 8} ${y - 34}M${x + 3} ${y}V${y - 40}M${x + 6} ${y}Q${x + 8} ${y - 18} ${x + 15} ${y - 27}`, colour, 1.8)}
    {e(x - 7.5, y - 34, 2.6, 7, colour, -20)}{e(x + 3, y - 40, 2.6, 7.5, colour)}
  </>
);

function meander(y: number, w: number): string {
  let d = `M0 ${y + 10}`;
  for (let x = 0; x < w; x += 16) d += `H${x + 3}V${y}H${x + 13}V${y + 7}H${x + 8}V${y + 4}M${x + 3} ${y + 10}H${x + 16}`;
  return d;
}

export function pattern(hall: Hall, w: number, h: number): ReactNode {
  const { light, base } = HALL_LOOK[hall];
  const foot = h - 9;
  if (hall === 'nature') {
    const mid = h * 0.56;
    return (
      <>
        {/* the painted sky, hills and lake */}
        {f(`M0 ${mid}Q${w * 0.2} ${mid - 26} ${w * 0.42} ${mid - 6}Q${w * 0.68} ${mid - 34} ${w} ${mid - 8}V${mid + 12}H0Z`, base, 0.35)}
        {f(`M0 ${mid + 6}Q${w * 0.5} ${mid - 2} ${w} ${mid + 6}V${mid + 28}Q${w * 0.5} ${mid + 36} 0 ${mid + 28}Z`, '#4F86C6', 0.3)}
        {s(`M${w * 0.14} ${mid + 13}h16M${w * 0.55} ${mid + 19}h20M${w * 0.36} ${mid + 26}h12`, light, 1.4, 0.35)}
        {c(w * 0.8, h * 0.16, 9, light, 0.22)}
        {s(`M${w * 0.14} ${h * 0.14}q5 -5 10 0q5 -5 10 0M${w * 0.36} ${h * 0.22}q3 -3 6 0q3 -3 6 0`, light, 1.4, 0.4)}
        <g opacity="0.36">{reeds(11, foot, light)}{reeds(w - 16, foot, light)}</g>
      </>
    );
  }
  if (hall === 'antiq') {
    const columns: ReactNode[] = [];
    for (let x = 14; x < w - 8; x += Math.max(41, (w - 28) / 2)) {
      columns.push(<g key={x} opacity="0.1">{box(x - 8, 28, 16, foot - 28, 0, light)}{box(x - 11, 25, 22, 5, 1, light)}{box(x - 11, foot - 6, 22, 6, 1, light)}</g>);
    }
    return (
      <>
        {columns}
        {box(0, 5, w, 16, 0, base, 0.3)}
        <path d={meander(8, w)} fill="none" stroke={light} strokeWidth="1.6" opacity="0.32" />
        {s(`M0 3H${w}M0 23H${w}`, light, 1.2, 0.35)}
      </>
    );
  }
  const stripes: string[] = [];
  const roses: ReactNode[] = [];
  const step = Math.max(27, w / 14);
  for (let x = step / 2; x < w; x += step) stripes.push(`M${x} 0V${foot}`);
  for (let row = 0, y = 14; y < foot - 8; row++, y += 30) {
    for (let x = row % 2 ? step : 0; x <= w; x += step * 1.0) {
      if ((row + Math.round(x / step)) % 2) continue;
      roses.push(<g key={`${row}-${x}`}>{c(x, y, 3.2, '#E89AB0', 0.3)}{f(`M${x + 2} ${y + 2}q5 0 6 5q-5 1 -6 -5ZM${x - 2} ${y + 2}q-5 0 -6 5q5 1 6 -5Z`, light, 0.22)}</g>);
    }
  }
  return (
    <>
      {s(stripes.join(''), base, 8, 0.2)}
      {roses}
    </>
  );
}

export const skirting = (w: number, h: number): ReactNode => (
  <>
    {box(0, h - 9, w, 9, 0, PALETTE.wood)}{box(0, h - 9, w, 2.2, 0, PALETTE.woodHi)}{box(0, h - 2, w, 2, 0, PALETTE.night, 0.4)}
  </>
);

export function HallArt({ hall, w, h, dark }: { hall: Hall; w: number; h: number; dark?: boolean }): ReactElement {
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" focusable="false" data-art={hall} style={{ display: 'block', flex: 'none' }}>
      {box(0, 0, w, h, 0, HALL_LOOK[hall].deep)}
      {pattern(hall, w, h)}
      {skirting(w, h)}
      {dark && box(0, 0, w, h, 0, PALETTE.night, 0.55)}
    </svg>
  );
}
