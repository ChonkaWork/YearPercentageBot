// The title picture (docs/PLAN.md 9.7): 344x150. A door ajar with two eyes in the gap, the boar, the armour, a crooked sign.
import type { ReactElement, ReactNode } from 'react';
import { PALETTE } from '../content/look.ts';
import { armor } from './antiq.tsx';
import { box, c, e, eye, f, g, INK, s, spark, WHITE } from './kit.tsx';
import { boar } from './nature.tsx';

const WOOD = PALETTE.woodHi, WOOD_D = PALETTE.wood, GOLD = PALETTE.gold, BRASS = PALETTE.brass;

const pedestal = (x: number): ReactNode => (
  <>
    {box(x - 36, 118, 72, 7, 2, '#A9744A')}
    {box(x - 29, 125, 58, 20, 1, WOOD)}{f(`M${x + 8} 125H${x + 29}V145H${x - 4}Z`, WOOD_D)}
    {box(x - 34, 143, 68, 6, 2, WOOD)}
    {box(x - 13, 131, 26, 8, 1.500, BRASS)}{s(`M${x - 8} 135H${x + 8}`, PALETTE.brassLo, 1.600)}
  </>
);

/** The sign says «do not touch» in strokes, and hangs by one nail less than it should. */
const sign = (
  <g transform="rotate(-6 172 19)">
    {s('M134 14L172 2L210 14', PALETTE.brassLo, 1.400)}
    {box(122, 11, 100, 24, 4, PALETTE.risk)}{box(125, 14, 94, 18, 2.500, PALETTE.cream)}
    {/* words as plain strokes: no letters inside drawings */}
    {s('M149 20H160M165 20H171M176 20H192M197 20H212', INK, 3.200)}{s('M149 26.500H156M161 26.500H178M183 26.500H190M195 26.500H207', PALETTE.inkLo, 2.200)}
    {/* a hand, crossed out */}
    {f('M132 28V22Q133 20 134 22V19Q135.500 17 137 19V18Q138.500 16 140 18V20Q141.500 18 143 20V26Q141 30 136 30Z', PALETTE.strHi)}
    {s('M130 17L145 30', PALETTE.risk, 2.200)}
    {c(172, 3, 2.200, GOLD)}
  </g>
);

export function TitleArt({ w }: { w: number }): ReactElement {
  const planks: string[] = [];
  for (let x = -20; x < 364; x += 26) planks.push(`M${x} 150L${x + 12} 134M${x + 13} 134L${x + 25} 150`);
  return (
    <svg width={w} height={(w * 150) / 344} viewBox="0 0 344 150" aria-hidden="true" focusable="false" data-art="title" style={{ display: 'block', flex: 'none' }}>
      {box(0, 0, 344, 150, 0, '#3A281C')}
      {s('M16 8V128M52 8V128M88 8V128M256 8V128M292 8V128M328 8V128', PALETTE.wood, 10, 0.25)}
      {box(0, 128, 344, 6, 0, WOOD_D)}
      {box(0, 134, 344, 16, 0, '#2A1C14')}{s(planks.join(''), '#4A3424', 2)}
      {/* the doorway and the double door */}
      {f('M112 134V52Q112 34 172 34Q232 34 232 52V134Z', WOOD_D)}
      {f('M119 134V55Q119 41 172 41Q225 41 225 55V134Z', '#140C08')}
      {f('M119 134V55Q121 43 157 41.500V134L152 138Z', WOOD)}{f('M225 134V55Q223 43 189 41.500V134L193 138Z', '#6A452F')}
      {s('M126 58H148V86H126ZM126 96H148V124H126ZM196 58H218V86H196ZM196 96H218V124H196Z', WOOD_D, 3)}
      {c(150, 93, 3.400, GOLD)}{c(196, 93, 3.400, GOLD)}
      {/* somebody is looking out */}
      {eye(166, 76, 7.500, { dx: -2.200 })}{eye(181.500, 75, 8.500, { dx: -2.400 })}
      {s('M158 65Q165 61 172 66M175 63Q182 58 190 62', WHITE, 2.200, 0.55)}
      {/* fingers round the edge of the door */}
      {s('M160 98H150M160 105H148M160 112H151', '#C58B6A', 5.500)}
      {/* the lamp over it all */}
      {f('M96 0L38 134H150Z', PALETTE.lamp, 0.07)}{f('M248 0L194 134H306Z', PALETTE.lamp, 0.07)}
      {[96, 248].map((x) => <g key={x}>{s(`M${x} 0V8`, INK, 2)}{f(`M${x - 13} 18Q${x - 11} 6 ${x} 6Q${x + 11} 6 ${x + 13} 18Z`, BRASS)}{c(x, 20, 4.500, PALETTE.lamp)}{c(x, 20, 11, PALETTE.lamp, 0.2)}</g>)}
      {sign}
      {pedestal(62)}
      <g transform="translate(20 36) scale(.92)">{boar('awake')}</g>
      {pedestal(282)}
      <g transform="translate(231 28) scale(1.04)">{armor('awake')}</g>
      {/* a trail of straw and a moth */}
      {s('M104 140l9 -3M112 144l7 2M98 146l8 -1', '#F2D36B', 2)}
      {g('translate(238 46) rotate(-20)', e(-4, 0, 4.500, 3, '#CDB798'), e(4, 0, 4.500, 3, '#CDB798'), e(0, 1, 1.500, 4, INK))}
      {s('M234 56q-6 6 0 10', '#CDB798', 1, 0.6)}
      {spark(306, 30, 4)}{spark(28, 24, 3)}
    </svg>
  );
}
