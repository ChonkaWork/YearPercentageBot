// The object of a card (docs/PLAN.md 9.6), 60x42, no ground of its own: the card is the cream under it.
import type { ReactElement, ReactNode } from 'react';
import { HALL_LOOK, PALETTE } from '../content/look.ts';
import type { CardId } from '../shared/types.ts';
import { box, c, e, f, g, INK, s, spark, WHITE } from './kit.tsx';

const WOOD = PALETTE.woodHi, WOOD_D = PALETTE.wood, GOLD = PALETTE.gold, BRASS = PALETTE.brass, BRASS_D = PALETTE.brassLo;
const RED = '#C9442F', BLUE = '#4F86C6', TEAL = HALL_LOOK.home.base, GREEN = HALL_LOOK.nature.base;
const STEEL = '#B4BCC6', STEEL_D = '#7E8793';

const coin = (x: number, y: number, r: number): ReactNode => (
  <>{c(x, y, r, BRASS_D)}{c(x - 0.5, y - 0.6, r - 1.3, GOLD)}{spark(x - 0.5, y - 0.6, r * 0.5, BRASS_D)}</>
);
const button = (x: number, y: number, fill: string): ReactNode => <>{c(x, y, 4, fill)}{c(x - 1.3, y, 0.8, INK)}{c(x + 1.3, y, 0.8, INK)}</>;
const glove = (fill: string, shade: string): ReactNode => (
  <>
    {f('M-7 10L-8 0Q-13 -3 -13 -7Q-12 -10 -9 -8L-6 -5L-7 -15Q-6 -18 -3.5 -15L-2 -7L-1.6 -18Q0 -21 2 -18L2.6 -7L4 -16Q6 -19 7.6 -16L7 -5L9 -11Q11 -13 12 -10L9 2Q9 7 7 10Z', fill)}
    {box(-9, 9, 18, 6, 2, shade)}
  </>
);
const cup = (x: number, y: number, fill: string): ReactNode => (
  <>
    {s(`M${x + 8} ${y + 3}q7 0 5 6q-2 4 -7 3`, fill, 2.8)}
    {f(`M${x - 10} ${y}H${x + 10}L${x + 7} ${y + 16}Q${x} ${y + 19} ${x - 7} ${y + 16}Z`, fill)}
    {e(x, y, 10, 2.8, '#6B3A22')}
  </>
);

const DRAW: Record<string, () => ReactNode> = {
  change: () => (<>
    {e(42, 24, 16, 14, '#B86F2F')}{e(41, 22, 15, 12.500, '#E2A04C')}
    {s('M41 22q3 0 2 3q-3 3 -6 0q-2 -5 3 -7q7 -2 8 4q0 8 -9 8q-9 -1 -9 -9q2 -8 11 -8', '#9C5A22', 2.4)}
    {s('M31 16Q34 12 39 11', '#F6D08A', 2)}{c(50, 20, 1.100, WHITE)}{c(46, 31, 1.100, WHITE)}{c(33, 27, 1.100, WHITE)}
    {coin(13, 29, 9)}{coin(26, 33, 7.500)}{coin(17, 15, 7)}
  </>),
  mop: () => (<>
    {s('M50 3L25 27', WOOD, 4)}
    {box(17, 23, 14, 7, 2, RED)}
    {f('M16 27Q4 26 4 36L9 35L8 40L14 37L15 41L20 37L24 40L26 35L32 37Q34 28 29 28Z', '#B8B3AA')}
    {s('M14 30L8 35M19 31L15 38M24 31L21 38M28 31L28 35', '#8E897F', 1.4)}
  </>),
  rag: () => (<>
    {f('M8 8L22 11L38 6L53 12L49 24L54 34L38 32L27 37L18 30L5 33L11 20Z', '#D9603F')}
    {s('M19 10L16 31M33 8L31 34M46 9L44 33M9 16L51 18M8 27L51 28', '#F6B79E', 2)}
    {f('M38 6L53 12L49 24L42 14Z', '#A8321F')}
    {f('M27 37Q23 42 27 42Q31 42 27 37Z', BLUE)}{f('M15 34Q12 39 15 39Q18 39 15 34Z', BLUE)}
  </>),
  bucket: () => (<>
    {s('M15 17Q30 -5 45 17', STEEL_D, 2.4)}
    {f('M14 16H46L41 40H19Z', BLUE)}{f('M36 16H46L41 40H33Z', '#3A68A0')}{s('M16 25H44M18 33H42', '#A9CBEB', 1.6)}
    {c(19, 15, 5.5, WHITE)}{c(28, 12, 7, WHITE)}{c(38, 14, 5.6, WHITE)}{c(33, 7, 3.6, WHITE)}
    {s('M25 10Q27 8 30 9M36 12Q38 11 40 12M17 13L19 12', STEEL, 1.4)}
    {g('rotate(22 46 13)', box(40, 8, 13, 9, 2.4, GOLD), box(40, 8, 13, 3.4, 1.6, GREEN))}
    {c(10, 9, 2.6, '#CFEAF0')}{c(53, 27, 2, '#CFEAF0')}
  </>),
  whistle: () => (<>
    {s('M17 14Q4 6 8 24Q10 36 22 39', RED, 2)}
    <circle cx="22" cy="24" r="11.5" fill={GOLD} />
    {f('M22 12.5H48V23H31Z', GOLD)}{box(46, 12.5, 6, 10.5, 1.5, BRASS)}{f('M28 33Q34 28 33.4 23H30Q30 30 22 35.5Q26 36 28 33Z', BRASS)}
    {c(21, 25, 4.6, BRASS_D)}{box(28, 12.5, 7, 3, 0.5, INK)}{s('M15 19Q17 15 22 15', WHITE, 2)}
    {s('M32 7L31 2M39 8L43 3M44 27L50 30M55 12L59 9M55 23L59 25M40 33L43 38', PALETTE.str, 2.2)}
  </>),
  list: () => (<>
    {g('rotate(-6 30 21)', box(15, 2, 30, 38, 2, PALETTE.creamLo), box(15, 2, 30, 6, 2, RED),
      s('M25 14H40', INK, 2), s('M25 21H40M25 27.5H37M25 34H40', PALETTE.inkLo, 2),
      <circle cx="20" cy="14" r="2.6" fill="none" stroke={INK} strokeWidth="1.3" />,
      s('M18 21L20 23L23.5 18.5M18 27.5L20 29.5L23.5 25M18 34L20 36L23.5 31.5', GREEN, 2.2))}
    {g('rotate(38 49 26)', box(46.5, 9, 5, 26, 1, GOLD), f('M46.5 35H51.500L49 41Z', PALETTE.creamLo), box(46.5, 7, 5, 4, 1, '#E8806A'), f('M48 38.6H50L49 41Z', INK))}
  </>),
  torch: () => (<>
    {f('M32 15L58 2V38L32 27Z', '#FFD866', 0.65)}{f('M32 18L58 12V28L32 24Z', '#FFF3B0', 0.8)}
    {g('rotate(0 20 21)', box(3, 16, 20, 11, 3, TEAL), box(3, 22, 20, 5, 2, HALL_LOOK.home.deep), f('M21 14L32 10V32L21 29Z', STEEL), e(32, 21, 2.8, 11, GOLD), box(9, 13.5, 6, 3.5, 1, RED), box(1, 17, 3, 9, 1, STEEL_D))}
  </>),
  gloves: () => (<>
    {g('translate(19 23) rotate(-12)', glove(GOLD, '#C8963E'), s('M-4 -2Q-3 4 -4 7', WHITE, 1.8))}
    {g('translate(41 24) rotate(10) scale(-1 1)', glove('#F9D263', '#C8963E'), s('M-4 -2Q-3 4 -4 7', WHITE, 1.8))}
  </>),
  broom: () => (<>
    {s('M52 3L29 24', WOOD, 4.2)}
    {f('M25 18L36 30L28 40L22 36L20 42L15 34L8 37L11 29L4 28L13 23Z', '#D9A441')}
    {s('M25 26L12 33M28 29L21 38M22 24L9 27M30 31L26 38', '#8A6224', 1.4)}
    {s('M22 19L35 32', RED, 4.6)}{f('M30 24L40 20L38 28ZM30 24L27 13L36 17Z', RED)}
    {s('M38 17Q44 20 43 25', INK, 0.9)}{g('rotate(14 46 30)', box(40, 24, 13, 10, 1.5, PALETTE.lamp), c(43, 27, 1.2, BRASS_D), s('M43 31H50', INK, 1.4))}
  </>),
  tickets: () => (<>
    {box(30, 10, 28, 30, 2, WOOD)}{box(34, 14, 20, 17, 1, '#FFD866')}{box(27, 30, 33, 6, 2, WOOD_D)}
    {f('M28 3H59V11Q56 15 52.800 11Q49.600 15 46.600 11Q43.500 15 40.400 11Q37.200 15 34 11Q31 15 28 11Z', RED)}{s('M36 4V11M48.800 4V11', WHITE, 4)}
    {c(46, 20, 4.500, '#EFC6A2')}{f('M40 31Q40 24 46 24Q52 24 52 31Z', BLUE)}{f('M44 27Q36 24 33 29Q34 33 40 31Z', '#EFC6A2')}
    {f('M16 19L40 24L38.500 33L13 30Z', '#F6C9B8')}{s('M25 21L23.500 31M33 22.500L31.500 32', RED, 1.4)}
    {c(14, 27, 12.500, RED)}{c(14, 27, 8.500, '#F6C9B8')}{c(14, 27, 3, WOOD_D)}
  </>),
  dustpan: () => (<>
    {s('M40 24L54 6', RED, 6)}{c(54.500, 5.500, 1.500, WHITE)}
    {f('M8 26L44 22L56 39L3 39Z', TEAL)}{f('M8 26L44 22L46 26L9 30Z', HALL_LOOK.home.deep)}{box(1, 37, 57, 4, 2, STEEL)}
    {f('M14 12H33L29 17L34 21L29 26L33 32Q28 36 23 35Q14 33 14 20Z', WHITE)}
    {s('M14 16q-8 -1 -7 6q1 6 9 5', WHITE, 3)}{s('M15 19H30M16 24H28', BLUE, 2.200)}{f('M14 12H33L29 17H16Z', '#D9CDB8')}
    {f('M40 35L44 28L49 33Z', WHITE)}{s('M38 14L40 10M42 17L46 15', INK, 1.200)}
  </>),
  lamp: () => (<>
    {f('M14 18L12 40H48L46 18Z', '#FFD866', 0.45)}
    {e(30, 38.500, 13, 3, BRASS_D)}{s('M30 38V22', BRASS, 3.4)}
    {f('M11 18Q12 4 30 4Q48 4 49 18Q30 23 11 18Z', GREEN)}{f('M36 5Q48 7 49 18L40 20Q43 10 36 5Z', HALL_LOOK.nature.deep)}
    {s('M17 14Q19 8 27 7', '#C7E3AA', 2.4)}{e(30, 19.500, 19, 2.600, BRASS)}{s('M40 20V28', BRASS_D, 1.2)}{c(40, 29.500, 1.8, BRASS_D)}
  </>),
  keys: () => (<>
    <circle cx="30" cy="12" r="9.5" fill="none" stroke={STEEL_D} strokeWidth="3" />
    {[[62, GOLD], [47, STEEL], [33, BRASS], [19, GOLD], [5, STEEL], [-9, BRASS], [-23, GOLD], [-37, STEEL], [-52, BRASS]].map(([a, col], i) => (
      <g key={a} transform={`rotate(${a} 30 12)`}>{s(`M30 21V${i % 2 ? 34 : 38}`, col as string, 2.4)}{s(`M30 ${i % 2 ? 33 : 37}h3.400M30 ${i % 2 ? 30 : 33}h2.400`, col as string, 1.8)}</g>
    ))}
    {/* and one that opens a tin */}
    {g('rotate(-74 30 12)', s('M30 21V30', STEEL_D, 2.4), box(25, 29, 10, 9, 2, STEEL), f('M27 31H33V34H30Z', INK))}
  </>),
  vacuum: () => (<>
    {s('M42 22Q58 18 52 6Q48 -1 38 6', '#3A2418', 4)}{f('M37 3L42 9L33 13L30 9Z', STEEL_D)}
    {f('M6 30Q6 12 26 12Q46 12 46 30Q46 36 40 36H12Q6 36 6 30Z', RED)}{f('M32 13Q46 17 46 30Q46 36 40 36H32Q40 26 32 13Z', '#A8321F')}
    {s('M11 22Q14 15 24 15', '#F4917C', 2.4)}
    {c(18, 24, 4.6, WHITE)}{c(31, 24, 4.6, WHITE)}{c(19, 25, 2.200, INK)}{c(32, 25, 2.200, INK)}
    {s('M20 32H30', INK, 2)}{c(14, 37.500, 4, '#3A2418')}{c(38, 37.500, 4, '#3A2418')}
  </>),
  ladder: () => (<>
    {s('M17 40L26 8M43 40L34 8', WOOD, 3.6)}
    {s('M19.500 33H40.500M22 24H38M24.500 16H35.500', BRASS, 3)}
    {box(22, 6, 16, 4, 1, WOOD_D)}
    {box(24.500, -0.500, 8, 7, 1, BLUE)}{s('M32.500 1.500q4 0 3 2.500q-1 2 -3 1.500', BLUE, 1.6)}
    {s('M40 4q3 -2 1 -4', STEEL, 1.4)}{s('M6 40H54', PALETTE.creamLo, 2)}
  </>),
  donation: () => (<>
    {box(12, 12, 36, 28, 3, '#9FD0D8', 0.55)}{box(10, 8, 40, 7, 2, WOOD)}{box(23, 10, 14, 2.6, 1.300, INK)}{box(10, 36, 40, 5, 2, WOOD_D)}
    {coin(20, 30, 6)}{coin(30, 31, 6)}{coin(40, 29, 6)}{coin(35, 23, 5)}
    {button(23, 21, RED)}{button(43, 34, BLUE)}
    {s('M15 18V32', WHITE, 2.4)}{coin(30, 2.800, 4)}
  </>),
  sign: () => (<>
    {s('M16 12L30 2L44 12', BRASS_D, 1.6)}{c(30, 2.500, 2, STEEL_D)}
    {box(7, 11, 46, 28, 4, RED)}{box(10, 14, 40, 22, 2.500, PALETTE.cream)}
    {s('M15 20H23M27 20H36M40 20H45', INK, 3)}{s('M15 29H28M32 29H36', INK, 3)}
    {g('rotate(-24 43 28)', <g fill="none" stroke={PALETTE.mess} strokeWidth="1.200"><ellipse cx="43" cy="28" rx="6" ry="8" /><ellipse cx="43" cy="28.500" rx="3.6" ry="5.200" /><ellipse cx="43" cy="29" rx="1.300" ry="2.400" /></g>)}
  </>),
  radio: () => (<>
    {s('M24 13L23 4L32 0', '#2B1D14', 2.8)}{c(32, 0.800, 2, RED)}
    {box(16, 11, 24, 30, 4, '#4A5240')}{box(32, 11, 8, 30, 4, '#343D24')}
    {box(20, 15, 16, 8, 1.500, '#A9C98A')}{s('M22 19L25 17L27 21L30 17L32 19H34', HALL_LOOK.nature.deep, 1.3)}
    {s('M21 28H35M21 32H35M21 36H35', '#1F1712', 2)}{box(34, 7, 4, 5, 1, STEEL_D)}
    {s('M45 14Q50 20 45 26M50 10Q58 20 50 30', PALETTE.str, 2.2)}
  </>),
  sandwich: () => (<>
    {f('M4 32L18 19L55 25L44 40Z', '#9FC6E0')}{s('M11 31L42 36M20 24L49 28', WHITE, 1.4)}
    {f('M10 27L44 33L45 28L11 22Z', '#D9A45C')}
    {s('M10 21Q14 24 18 21T27 23T36 25T46 27', GREEN, 3.4)}{s('M13 19L43 25', '#E8806A', 3.6)}
    {f('M9 18L40 4Q38 10 42 11Q39 15 44 16Q43 20 48 23L45 25Z', '#D9A45C')}{f('M12 17.500L39 6Q38 11 41 12Q39 16 44 18L44 22Z', '#F6DCA4')}
    {c(52, 33, 1.4, '#D9A45C')}{c(50, 17, 1.100, '#D9A45C')}
  </>),
  note: () => (<>
    {box(11, 1, 38, 41, 1.500, WOOD)}{box(15, 4, 30, 16, 1, WOOD_D)}{box(15, 24, 30, 15, 1, WOOD_D)}{c(43, 22, 2.400, GOLD)}
    {g('rotate(-7 29 21)', box(17, 9, 24, 22, 1, PALETTE.lamp), s('M21 16Q24 14 26 16T32 16T37 15M21 21H36M21 26Q25 24 28 26T33 26', INK, 1.8), box(24, 6, 11, 6, 0.5, '#CFEAF0', 0.85))}
  </>),
  knife: () => (<>
    {g('rotate(-58 24 28)', f('M22 27L48 24Q56 24 58 29L22 32Z', STEEL), s('M28 29L48 27', WHITE, 1.4))}
    {g('rotate(-16 40 28)', s('M36 28H22', STEEL_D, 3), s('M24 28H10M10 24.500V31.500M10 24.500H4M10 28H4M10 31.500H4', STEEL, 2))}
    {box(14, 26, 34, 12, 6, RED)}{box(18, 33, 28, 5, 2.500, '#A8321F')}{c(19, 32, 2, STEEL)}{c(43, 32, 2, STEEL)}{s('M28 32H34M31 29V35', WHITE, 2.2)}
  </>),
  ledger: () => (<>
    {f('M13 6Q13 3 16 3H47V36H16Q13 36 13 39Z', HALL_LOOK.nature.deep)}{f('M13 36Q13 33 17 33H47V39.500H16Q13 40 13 36Z', PALETTE.creamLo)}
    {box(13, 3, 6, 32, 1.500, '#1F2F1C')}{box(24, 9, 18, 11, 1.500, PALETTE.lamp)}{s('M27 13H39M27 16.500H35', INK, 1.5)}
    {f('M36 36H41V42L38.500 39.500L36 42Z', RED)}{s('M47 33H16M22 36.500H45', '#B9A67F', 0.9)}{c(44, 30, 1.600, GOLD)}{c(44, 6, 1.600, GOLD)}
  </>),
  tea: () => (<>
    {box(12, 9, 19, 32, 4, TEAL)}{box(24, 9, 7, 32, 3, HALL_LOOK.home.deep)}{box(14, 3, 15, 8, 2.500, STEEL)}{box(12, 24, 19, 7, 0, PALETTE.cream)}{s('M15 14V20', '#93C6CE', 2.200)}
    {f('M37 26H52L50 40H39Z', STEEL)}{e(44.500, 26, 7.500, 2.200, '#6B3A22')}
    {s('M41 21Q37 16 42 13Q46 9 43 4M49 20Q46 17 49 13', STEEL_D, 2)}
  </>),
  coffee: () => (<>
    {cup(17, 23, RED)}{cup(43, 23, BLUE)}
    {s('M20 19C14 15 20 12 25 13C16 8 21 1 26 3Q29 4 30 7Q31 4 34 3C39 1 44 8 35 13C40 12 46 15 40 19', '#A8939A', 2.4)}
  </>),
  cat: () => (<>
    {f('M10 34H50L54 40H6Z', TEAL)}{s('M46 36L57 28', RED, 3.600)}
    {s('M38 32Q56 34 52 20Q50 14 54 11', '#7E8793', 4.600)}
    {f('M17 35Q14 20 24 18H36Q46 20 43 35Z', '#8D95A0')}
    {f('M17 3L24 8Q30 6 36 8L43 3L42 14Q43 25 30 25Q17 25 18 14Z', '#9BA3AE')}{f('M19 6L22 9L19 11ZM41 6L38 9L41 11Z', '#E8A38E')}
    {e(24.500, 14, 3.200, 3.600, GOLD)}{e(35.500, 14, 3.200, 3.600, GOLD)}{e(24.800, 14, 1.100, 3, INK)}{e(35.200, 14, 1.100, 3, INK)}
    {s('M22.500 11H27M33 11H37.500', INK, 1.5)}{f('M28 18H32L30 20.500Z', '#E8806A')}{s('M30 20.500Q29 22.500 26.500 22M30 20.500Q31 22.500 33.500 22M22 19L13 18M22 21L14 23M38 19L47 18M38 21L46 23', INK, 0.9)}
    {c(30, 29, 4, BRASS_D)}{c(30, 28.600, 3, GOLD)}{e(24, 35, 4, 2.400, WHITE)}{e(36, 35, 4, 2.400, WHITE)}
  </>),
  piggy: () => (<>
    {box(17, 32, 7, 9, 2, '#C9697F')}{box(36, 32, 7, 9, 2, '#C9697F')}
    {e(30, 23, 21, 15, '#EE9BA8')}{f('M42 11Q51 17 51 23Q51 36 32 38Q48 32 42 11Z', '#C9697F')}
    {f('M10 13L9 3L20 9Z', '#C9697F')}{f('M34 9L44 4L42 15Z', '#C9697F')}{s('M51 22q6 -2 4 -6q-4 0 -1 4', '#C9697F', 2)}
    {box(24, 9, 14, 3, 1.500, INK)}{coin(31, 4, 4.500)}
    {s('M13 18Q16 15 19 18M27 18Q30 15 33 18', INK, 2.200)}{e(22, 26, 7.500, 5.500, '#F7BFC6')}{e(19.500, 26, 1.300, 2, '#8E3B55')}{e(24.500, 26, 1.300, 2, '#8E3B55')}
    {f('M13 30Q22 40 32 30Q22 34 13 30Z', INK)}{s('M16 15Q20 11 26 12', WHITE, 1.8)}
  </>),
  record: () => (<>
    {box(8, 30, 38, 11, 2, WOOD)}{box(32, 30, 14, 11, 2, WOOD_D)}{c(17, 35.500, 2, GOLD)}
    {e(24, 29, 17, 3.600, '#1F1712')}{e(24, 29, 5, 1.300, RED)}
    {s('M41 28Q45 14 30 18', BRASS_D, 4)}
    {f('M31 19Q22 17 22 8Q26 9 28 5Q32 9 36 2Q39 7 47 2Q47 8 54 8Q50 13 56 17Q46 16 45 22Q38 16 31 19Z', GOLD)}
    {e(38, 11, 6, 4.500, BRASS_D, -20)}{s('M27 9L33 15M47 6L43 10', '#FFE3A3', 1.8)}
    {s('M7 16V7l6 -2v9', PALETTE.str, 1.800)}{e(5.500, 16, 2.500, 2, PALETTE.str)}{e(11.500, 14, 2.500, 2, PALETTE.str)}
  </>),
};

export function CardArt({ id, w }: { id: CardId; w: number }): ReactElement {
  return (
    <svg width={w} height={w * 0.7} viewBox="0 0 60 42" aria-hidden="true" focusable="false" data-art={id} style={{ display: 'block', flex: 'none' }}>
      {(DRAW[id] ?? DRAW.change!)()}
    </svg>
  );
}
