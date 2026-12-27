// The end of a night (docs/PLAN.md 9.7): 344x140. Won: morning. Lost: the hall that fell.
import type { ReactElement, ReactNode } from 'react';
import { HALL_LOOK, KEEPER_LOOK, PALETTE } from '../content/look.ts';
import type { Hall } from '../shared/types.ts';
import { armor, baba } from './antiq.tsx';
import { pattern } from './HallArt.tsx';
import { phone } from './home.tsx';
import { box, brow, c, e, eye, f, g, INK, puff, s, spark, WHITE } from './kit.tsx';
import { boar, owl } from './nature.tsx';

const WOOD = PALETTE.woodHi, WOOD_D = PALETTE.wood, GOLD = PALETTE.gold;

const tallWindow = (x: number): ReactNode => (
  <>
    {f(`M${x - 24} 86V26Q${x - 24} 6 ${x} 6Q${x + 24} 6 ${x + 24} 26V86Z`, WOOD)}
    {f(`M${x - 19} 82V27Q${x - 19} 11 ${x} 11Q${x + 19} 11 ${x + 19} 27V82Z`, '#FFD9A0')}
    {f(`M${x - 19} 58Q${x - 6} 46 ${x + 4} 54Q${x + 12} 48 ${x + 19} 52V82H${x - 19}Z`, '#F2B377')}
    {f(`M${x - 19} 70Q${x} 58 ${x + 19} 68V82H${x - 19}Z`, '#A9C98A')}
    {s(`M${x} 11V82M${x - 19} 36H${x + 19}`, WOOD, 3)}
  </>
);

const domed = (x: number, fig: ReactNode): ReactNode => (
  <g transform={`translate(${x - 26} 66) scale(.52)`}>
    <g transform="translate(50 89) scale(.82) translate(-50 -90)">{fig}</g>
    {f('M7 91V46C7 17 25 3 50 3S93 17 93 46V91Z', '#CFEAF0', 0.16)}
    {s('M7 91V46C7 17 25 3 50 3S93 17 93 46V91', WHITE, 2.6, 0.75)}
    {s('M15 56V46C15 27 25 15 40 10', WHITE, 5, 0.85)}
    {c(50, 4, 5, GOLD)}{box(2, 89, 96, 11, 3, WOOD)}
  </g>
);

const mug = (x: number, y: number, fill: string): ReactNode => (
  <>
    {s(`M${x + 7} ${y + 4}q7 0 5 5q-2 3 -5 2`, fill, 2.600)}
    {box(x - 8, y, 16, 15, 3, fill)}{e(x, y, 8, 2.400, '#6B3A22')}
    {s(`M${x - 3} ${y - 4}q-4 -4 0 -8q3 -4 0 -7M${x + 4} ${y - 4}q3 -3 0 -7`, WHITE, 1.800, 0.7)}
  </>
);

function morning(): ReactNode {
  return (
    <>
      {box(0, 0, 344, 140, 0, '#C98A62')}
      {s('M20 0V100M112 0V100M232 0V100M324 0V100', '#B5764F', 14, 0.5)}
      {tallWindow(66)}{tallWindow(172)}{tallWindow(278)}
      {box(0, 98, 344, 6, 0, WOOD_D)}{box(0, 104, 344, 36, 0, '#7A5138')}
      {s('M0 116H344M0 129H344M40 104V116M130 116V129M210 104V116M296 116V129M86 129V140M250 129V140', WOOD_D, 1.400)}
      {/* long beams on the parquet */}
      {f('M47 82H85L150 140H78Z', PALETTE.lamp, 0.3)}{f('M153 82H191L262 140H190Z', PALETTE.lamp, 0.3)}{f('M259 82H297L344 118V140H300Z', PALETTE.lamp, 0.3)}
      {domed(34, boar('back'))}{domed(84, owl('back'))}{domed(134, armor('back'))}{domed(184, baba('back'))}{domed(234, phone('back'))}
      {/* the coats on a chair */}
      {s('M286 80V134M320 80V134M286 82H320M286 92H320', WOOD_D, 4)}{box(282, 108, 42, 6, 2, WOOD)}
      {f('M284 80Q296 74 304 82L310 120L300 116L294 126L282 118Z', KEEPER_LOOK.stefa.coat)}{f('M300 80Q314 74 324 84L330 122L318 118L310 124L304 100Z', KEEPER_LOOK.hnat.coat)}
      {c(292, 96, 3, GOLD)}{c(319, 98, 3, GOLD)}{s('M290 82L296 92L300 82M308 82L314 92L320 84', PALETTE.cream, 2.400)}
      {mug(258, 122, KEEPER_LOOK.maryana.coat)}{mug(19, 122, KEEPER_LOOK.tymko.coat)}
      {/* the cat, asleep in the warm */}
      {e(196, 130, 17, 8, '#8D95A0')}{c(212, 128, 7, '#9BA3AE')}{f('M207 123L208 117L213 122ZM214 122L219 118L218 125Z', '#9BA3AE')}{s('M209 128q2 2 4 0M215 128q1.500 1.500 3 0', INK, 1.200)}{s('M181 132Q178 138 196 138', '#7E8793', 4)}
      {spark(120, 24, 5, WHITE)}{spark(226, 40, 4, WHITE)}{spark(330, 20, 3, WHITE)}
    </>
  );
}

const hardhat = (x: number, y: number): ReactNode => <>{f(`M${x - 15} ${y}Q${x - 14} ${y - 16} ${x} ${y - 16}Q${x + 14} ${y - 16} ${x + 15} ${y}L${x + 20} ${y + 1}V${y + 4}H${x - 20}V${y + 1}Z`, '#120A06')}</>;

/** Two of the repair crew, as shadows on the wall, one with a ladder. */
const crew = (
  <g opacity="0.55">
    {hardhat(284, 58)}{c(284, 68, 11, '#120A06')}{f('M262 140Q260 82 284 80Q310 82 308 140Z', '#120A06')}
    {hardhat(320, 74)}{c(320, 83, 10, '#120A06')}{f('M300 140Q300 94 320 94Q344 96 344 140Z', '#120A06')}
    {s('M250 140L262 40M268 140L276 40M252 122H270M254 104H272M256 86H273M259 68H274M261 52H275', '#120A06', 3.400)}
  </g>
);

const cone = (
  <>
    {e(206, 133, 26, 4, PALETTE.night, 0, 0.45)}
    {box(184, 126, 44, 8, 2, '#C9442F')}{f('M192 126L202 80Q206 76 210 80L220 126Z', '#E8682F')}
    {f('M198 99H214L216.500 110H195.500Z', PALETTE.cream)}{f('M206 78Q208 78 210 80L220 126H212Z', '#B2491F')}
    {eye(201, 92, 4.500, { dx: 1.400, dy: 1 })}{eye(211, 92, 4.500, { dx: 1.400, dy: 1 })}
    {brow('M196 85L204 82', 2)}{brow('M208 82L216 85', 2)}
  </>
);

const RUIN: Record<Hall, () => ReactNode> = {
  nature: () => (<>
    {/* the painted lake has run down the wall */}
    {f('M62 48Q110 38 170 50L168 66Q160 68 158 84Q157 96 152 96Q147 95 148 82Q146 68 134 70Q126 74 126 108Q125 122 119 121Q113 120 115 104Q116 68 102 68Q92 70 92 86Q91 94 86 93Q81 92 82 80Q80 66 62 66Z', '#4F86C6', 0.85)}
    {e(120, 128, 34, 7, '#4F86C6', 0, 0.85)}
    {s('M8 128L64 98L96 104M40 112L36 92M66 98L74 80M20 122L8 108', '#6B4430', 6)}{e(36, 88, 9, 5, '#A9C98A', -60)}{e(76, 76, 9, 5, '#8FB56A', -30)}{e(8, 104, 9, 5, '#A9C98A', 50)}{e(52, 100, 8, 4.500, '#8FB56A', 20)}
    {[[34, 30, -30], [96, 22, 24], [150, 34, -50], [188, 62, 30], [56, 130, 10], [164, 116, -16], [232, 26, 40], [20, 62, 60]].map(([x, y, r]) => <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}>{f('M-10 0Q-4 -7 9 -2Q11 0 9 2Q-4 6 -10 0Z', WHITE)}{s('M-13 1Q-3 -1 7 0', '#B9AC94', 1.1)}</g>)}
    {puff(158, 126, 9, '#A878C8', 0.8)}
  </>),
  antiq: () => (<>
    {/* the frieze hangs by one nail */}
    <g transform="rotate(17 30 20)">
      {box(24, 14, 190, 22, 2, '#E5A67F')}{s('M34 31H46V20H38V26H42M54 31H66V20H58V26H62M74 31H86V20H78V26H82M94 31H106V20H98V26H102M114 31H126V20H118V26H122M134 31H146V20H138V26H142M154 31H166V20H158V26H162M174 31H186V20H178V26H182', '#5E2E1C', 2.400)}
      {f('M214 14L206 20L214 26L208 36H214Z', HALL_LOOK.antiq.deep)}
    </g>
    {c(32, 22, 3.600, '#C3C9D0')}
    {f('M46 134L40 112L58 106L60 118L72 114L76 134Z', '#4F86C6')}{s('M46 124H72', WHITE, 2)}{f('M84 134L90 122L104 128L100 135Z', '#4F86C6')}
    {f('M112 134Q108 108 130 106L128 118L140 116L134 134Z', '#E8C27E')}{f('M148 134L152 124L164 130Z', '#E8C27E')}{f('M10 134L16 120L30 130L28 135Z', '#E8C27E')}
    {e(164, 108, 15, 11, '#B5B0A6', 30)}{f('M152 104Q160 90 176 102Z', '#8F8A80')}{s('M158 106l5 2M170 108l4 -2', INK, 2)}
    {s('M70 102L76 94M92 112L94 100M26 108L20 100M126 96L132 90', WHITE, 2, 0.7)}
    {puff(100, 130, 7, '#D9C0B0', 0.8)}
  </>),
  home: () => (<>
    {/* wallpaper off, a chandelier on the table */}
    {f('M40 0H92L86 60Q98 74 88 86Q76 92 78 80Q84 74 74 70L44 64Z', '#D9CDB8')}{f('M44 64L74 70Q84 74 78 80Q76 92 88 86Q72 106 56 92Z', HALL_LOOK.home.light)}
    {f('M150 0H178L180 34Q188 46 178 52Q170 54 172 46Q176 42 168 40L152 36Z', '#D9CDB8')}
    {box(70, 108, 104, 8, 3, '#A9744A')}{s('M82 116L74 138M162 116L170 138', WOOD, 6)}
    <g transform="rotate(-11 122 92)">
      {s('M122 66Q126 52 116 44Q122 36 132 40', PALETTE.brassLo, 2.400)}
      {s('M122 66V98M122 88Q100 108 92 86M122 88Q144 108 152 86M122 92Q112 104 108 90M122 92Q132 104 136 90', PALETTE.brass, 4)}
      {[92, 108, 136, 152].map((x, i) => <g key={x}>{box(x - 3, i % 3 ? 76 : 72, 6, 14, 1.500, PALETTE.cream)}{e(x, i % 3 ? 71 : 67, 2.400, 4.500, '#FFB347')}</g>)}
      {c(122, 98, 7, GOLD)}{c(122, 66, 4.500, GOLD)}
    </g>
    {[[98, 104], [114, 110], [134, 106], [148, 103], [62, 132], [190, 134]].map(([x, y]) => <g key={x}>{f(`M${x} ${y! - 6}L${x! + 3.500} ${y}L${x} ${y! + 4}L${x! - 3.500} ${y}Z`, '#BFE3EE')}</g>)}
    {e(34, 130, 18, 5, WHITE)}{f('M18 130L28 118L36 126L46 120L50 130Z', WHITE)}{s('M26 128H42', '#4F86C6', 2)}
  </>),
};

function ruin(hall: Hall): ReactNode {
  return (
    <>
      {box(0, 0, 344, 140, 0, HALL_LOOK[hall].deep)}
      {pattern(hall, 344, 128)}
      {box(0, 119, 344, 6, 0, WOOD)}{box(0, 125, 344, 15, 0, WOOD_D)}{s('M0 133H344', '#3A2418', 1.400)}
      {crew}
      {RUIN[hall]()}
      {cone}
      {/* the tape across */}
      {g('rotate(-5 172 20)', box(228, 12, 130, 11, 0, GOLD), s('M234 23L244 12M254 23L264 12M274 23L284 12M294 23L304 12M314 23L324 12M334 23L344 12', INK, 5))}
      {spark(246, 48, 3, WHITE)}
    </>
  );
}

export function ResultArt({ won, hall, w }: { won: boolean; hall: Hall | null; w: number }): ReactElement {
  return (
    <svg width={w} height={(w * 140) / 344} viewBox="0 0 344 140" aria-hidden="true" focusable="false" data-art={won ? 'won' : `lost-${hall ?? 'antiq'}`} style={{ display: 'block', flex: 'none' }}>
      {won ? morning() : ruin(hall ?? 'antiq')}
    </svg>
  );
}
