// The night events (docs/PLAN.md 9.6): a scene in a round window.
import { useId, type ReactElement, type ReactNode } from 'react';
import { HALL_LOOK, PALETTE } from '../content/look.ts';
import type { EventId } from '../shared/types.ts';
import { box, c, e, eye, f, g, INK, s, spark, WHITE, yawn } from './kit.tsx';

const WOOD = PALETTE.woodHi, WOOD_D = PALETTE.wood, GOLD = PALETTE.gold, BRASS = PALETTE.brass;
const DARK = '#1B1420', RED = '#C9442F';
const N = HALL_LOOK.nature, A = HALL_LOOK.antiq, H = HALL_LOOK.home;

const wall = (colour: string, floor: string = WOOD_D): ReactNode => <>{box(0, 0, 100, 100, 0, colour)}{box(0, 74, 100, 26, 0, floor)}{box(0, 72, 100, 4, 0, WOOD)}</>;
const feather = (x: number, y: number, r: number, k = 1): ReactNode => g(`translate(${x} ${y}) rotate(${r}) scale(${k})`,
  f('M-10 0Q-4 -7 9 -2Q11 0 9 2Q-4 6 -10 0Z', WHITE), s('M-13 1Q-3 -1 7 0', '#B9AC94', 1.1));
const note = (x: number, y: number, col: string): ReactNode => <>{s(`M${x + 3} ${y}V${y - 14}l8 -2`, col, 2.4)}{e(x, y, 4.2, 3.2, col, -18)}</>;
const capNote = (x: number, y: number, r: number): ReactNode => g(`rotate(${r} ${x} ${y})`,
  note(x, y, PALETTE.lamp), f(`M${x + 1} ${y - 14}Q${x + 5} ${y - 25} ${x + 14} ${y - 20}L${x + 17} ${y - 11}L${x + 10} ${y - 16}Z`, '#C75B7A'), c(x + 17, y - 10, 2.4, WHITE));
const bucket = (x: number): ReactNode => <>{s(`M${x - 9} 70q9 -10 18 0`, '#7E8793', 1.4)}{f(`M${x - 10} 70H${x + 10}L${x + 7} 86H${x - 7}Z`, '#8FA3B8')}{e(x, 70, 10, 3, '#4F86C6')}{s(`M${x - 8} 76H${x + 8}`, '#C9D6E2', 1.4)}</>;
const drop = (x: number, y: number): ReactNode => f(`M${x} ${y - 6}Q${x - 4} ${y + 2} ${x} ${y + 2}Q${x + 4} ${y + 2} ${x} ${y - 6}Z`, '#8FD0EE');

const DRAW: Record<string, () => ReactNode> = {
  hush: () => (<>
    {wall('#1F2A44', '#16101A')}
    {box(48, 14, 30, 38, 15, '#6D87B8')}{c(67, 27, 8, '#FFF1C4')}{c(63.500, 24.500, 7, '#6D87B8')}{s('M63 14V52M48 36H78', '#1F2A44', 2.4)}
    {f('M48 52H78L66 100H16Z', '#9FB8E8', 0.16)}
    {f('M14 74V54Q14 36 28 36T42 54V74Z', DARK)}{box(10, 72, 36, 8, 2, '#3A2418')}
    {eye(23, 53, 6.5, { dx: 2.4, lid: 0.1, skin: DARK })}{s('M30 54Q35 58 40 54', '#4A3D55', 2.4)}
    {spark(34, 18, 3, '#9FB8E8')}{spark(48, 30, 2, '#9FB8E8')}{spark(18, 26, 2, '#9FB8E8')}
  </>),
  tip: () => (<>
    {wall(H.deep)}
    {box(6, 66, 62, 34, 2, WOOD)}{box(4, 63, 66, 7, 2, '#A9744A')}{box(12, 76, 22, 18, 2, WOOD_D)}{box(40, 76, 22, 18, 2, WOOD_D)}
    {f('M14 63V44Q14 40 18 40H50L58 63Z', BRASS)}{box(20, 26, 26, 14, 2, PALETTE.brassLo)}{box(23, 29, 20, 8, 1, PALETTE.lamp)}
    {c(22, 48, 2.6, WHITE)}{c(31, 48, 2.6, WHITE)}{c(40, 48, 2.6, WHITE)}{c(25, 56, 2.6, WHITE)}{c(34, 56, 2.6, WHITE)}{c(43, 56, 2.6, WHITE)}
    {s('M56 52L62 46', PALETTE.brassLo, 2.4)}{c(63, 45, 3.4, RED)}
    {c(76, 73, 12, PALETTE.brassLo)}{c(74.500, 72, 10.500, GOLD)}{spark(74.500, 72, 6, PALETTE.brassLo)}
    {s('M57 68Q61 63 65 66M54 76H61M57 84Q62 86 65 83', WHITE, 2.4, 0.8)}{spark(85, 54, 5)}
  </>),
  draft: () => (<>
    {wall(N.deep)}
    {box(12, 8, 40, 56, 3, '#22304A')}{s('M32 8V64M12 36H52', WOOD, 3)}{s('M10 8H56', BRASS, 4)}
    {f('M12 10Q30 14 34 30Q46 46 78 40Q68 50 82 56Q58 58 40 50Q26 46 24 66L12 66Z', '#E2703A')}{f('M12 10Q22 24 20 40L24 66H12Z', '#A8391F')}
    {s('M26 28Q34 42 52 46M22 20Q30 26 32 34', '#F6A879', 2)}
    {feather(66, 24, -24, 1.2)}{feather(82, 64, 30)}{feather(46, 76, 12, 1.1)}{feather(74, 82, -40, 0.8)}
    {s('M54 16Q70 10 78 18Q82 24 75 25M60 32Q76 28 94 34M56 68Q70 62 92 74', WHITE, 1.8, 0.6)}
  </>),
  floor: () => (<>
    {box(0, 0, 100, 40, 0, A.deep)}{box(0, 38, 100, 62, 0, WOOD)}{box(0, 36, 100, 5, 0, WOOD_D)}
    {s('M22 41L6 100M44 41L38 100M66 41L72 100M86 41L104 92M14 66H40M42 84H70M68 58H92', WOOD_D, 2)}
    {f('M40 62L66 58L74 86L42 92Z', '#2A120E')}
    {f('M40 56L66 46L75 72L43 86Z', '#A9744A')}{f('M43 86L75 72V76L43 90Z', '#5B3A29')}
    {s('M50 56L54 76M60 54L63 70', WOOD, 1.6)}
    {s('M62 54L64 42', '#C3C9D0', 3)}{e(64, 41, 5, 2.4, '#E1E5EA')}
    {note(22, 46, PALETTE.lamp)}{note(78, 30, PALETTE.lamp)}{note(40, 26, GOLD)}
    {s('M56 36L52 30M72 46L80 42M58 32L60 25', WHITE, 2)}
  </>),
  shelf: () => (<>
    {wall(H.deep)}
    {box(8, 14, 44, 66, 3, WOOD)}{box(12, 18, 36, 58, 1, '#2A1C14')}{s('M12 37H48M12 57H48', WOOD, 3)}
    {e(20, 29, 3, 8, WHITE)}{e(27, 29, 3, 8, WHITE)}{e(34, 29, 3, 8, WHITE)}{f('M18 47H30L28 55H20Z', '#93C6CE')}{e(38, 68, 8, 7, '#C9442F')}
    {f('M48 18L68 10V84L48 76Z', '#A9744A')}{f('M52 22L64 17V47L52 46Z', '#9FD0D8', 0.7)}{c(64, 54, 2.2, GOLD)}
    {g('translate(-5 0) rotate(24 80 40)', e(80, 40, 15, 9, WHITE), e(80, 40, 9.5, 5.4, '#D9CDB8'), e(80, 40, 6, 3, WHITE), s('M68 40Q80 50 92 40', '#4F86C6', 1.6))}
    {s('M70 24Q80 20 88 24M72 58Q80 62 90 56M94 34V46', WHITE, 2.2, 0.85)}
    {f('M70 86L76 80L80 88Z', WHITE)}{f('M82 90L90 84L92 91Z', WHITE)}
  </>),
  lights: () => (<>
    {wall('#3A2C22')}
    {f('M50 34L12 100H88Z', PALETTE.lamp, 0.22)}
    {f('M10 72Q8 44 22 40Q16 30 23 27L27 34L33 27Q38 33 31 40Q44 46 40 72Z', DARK)}
    {f('M90 72Q94 50 82 46Q86 32 76 30Q66 32 70 46Q58 52 62 72Z', DARK)}
    {eye(22, 49, 4, { dx: 1.6 })}{eye(32, 49, 4, { dx: 1.6 })}{eye(72, 52, 4, { dx: -1.6 })}{eye(82, 52, 4, { dx: -1.6 })}
    {s('M36 62Q50 56 62 62M58 57L63 62L56 65', WHITE, 2, 0.8)}{s('M64 82Q50 90 38 82M42 87L37 81L45 80', WHITE, 2, 0.8)}
    {s('M50 0V16', INK, 2)}{f('M34 32Q36 15 50 15Q64 15 66 32Z', '#5E8C4A')}{c(50, 35, 6, PALETTE.lamp)}
    {s('M34 38L26 42M66 38L74 42M40 44L36 50M60 44L64 50', GOLD, 2.6)}{f('M76 8L68 22H74L70 34L84 17H77L83 8Z', GOLD)}
  </>),
  rain: () => (<>
    {wall('#33424F')}
    {f('M0 0H100V18Q76 24 66 16Q52 26 36 17Q20 24 0 18Z', '#D9CDB8')}
    {f('M22 0L30 8L27 12L36 17L38 12L34 8L40 0ZM60 0L66 10L62 12L68 17L74 9L70 0Z', '#8A7A66')}{e(50, 9, 16, 5, '#B9AC94')}
    {bucket(24)}{bucket(46)}{bucket(68)}
    {drop(24, 46)}{drop(46, 60)}{drop(68, 36)}{drop(36, 30)}{drop(84, 58)}
    {e(83, 80, 9, 3.400, '#8FD0EE')}{s('M76 73L73 69M91 73L94 69M83 71V66', '#C9EAF7', 2)}
  </>),
  mouse: () => (<>
    {wall('#B5856A')}
    {/* one big ear, a long nose, a tail: the shadow of a mouse that means business */}
    {f('M6 56Q22 44 34 34Q40 30 46 32Q70 30 84 46Q92 58 86 76H38Q34 66 28 62Q16 62 6 56Z', '#5E3A30', 0.85)}
    {c(52, 24, 17, '#5E3A30', 0.85)}{c(52, 25, 9, '#B5856A', 0.3)}
    {s('M84 70Q98 60 92 44Q86 34 96 24', '#5E3A30', 4, 0.85)}{e(30, 45, 3, 2.200, '#FFE3A3')}{c(7, 56, 3.400, '#3A2018')}
    {s('M14 54L6 44M18 56L4 66M16 58L14 70', '#5E3A30', 1.800, 0.85)}
    {e(64, 82, 17, 11, '#A9A6AE')}{c(52, 74, 10, '#A9A6AE')}{c(47, 64, 6.5, '#A9A6AE')}{c(47, 64, 3.4, '#E8A38E')}{c(61, 66, 5.5, '#A9A6AE')}{c(61, 66, 2.8, '#E8A38E')}
    {s('M79 84Q94 84 90 72Q88 66 94 62', '#8E8A94', 2.4)}
    {eye(49, 73, 3.6, { dx: -1 })}{eye(57, 74, 3.2, { dx: -1 })}{c(42.500, 79, 2.4, '#C8605A')}{s('M44 81L36 80M45 83L38 87', INK, 0.9)}
    {f('M36 86L46 83L48 92L38 93Z', '#E2A04C')}{c(42, 88, 1.200, '#9C5A22')}{c(32, 93, 1.500, '#E2A04C')}
    {e(58, 92, 4, 2.4, '#E8A38E')}{e(73, 92, 4, 2.4, '#E8A38E')}
  </>),
  call: () => (<>
    {wall(A.base)}
    {box(8, 76, 84, 8, 2, '#A9744A')}
    {f('M12 76L18 54Q20 50 26 50H44Q50 50 52 54L58 76Z', '#2B1D14')}{c(35, 64, 9, PALETTE.cream)}{c(35, 58.500, 1.800, INK)}{c(40.500, 62, 1.800, INK)}{c(39, 69, 1.800, INK)}{c(31, 69, 1.800, INK)}{c(29.500, 62, 1.800, INK)}
    {s('M24 46Q35 38 46 46', '#2B1D14', 7)}{c(23, 47, 6, '#2B1D14')}{c(47, 47, 6, '#2B1D14')}
    {s('M50 45C62 50 60 60 52 62M50 45C44 30 48 8 70 8C92 8 96 34 88 48C82 60 66 62 58 76', '#2B1D14', 2.8)}
    {f('M58 46Q59 40 66 39Q61 35 62 28Q64 20 72 19Q70 13 76 12Q82 13 80 20Q86 24 84 32Q84 37 80 39Q86 41 87 46Q74 52 58 46Z', '#4A1F1A')}
    <circle cx="68" cy="29" r="3.800" fill="none" stroke={GOLD} strokeWidth="1.400" /><circle cx="77" cy="29" r="3.800" fill="none" stroke={GOLD} strokeWidth="1.400" />
    {s('M71.800 29H73.200', GOLD, 1.400)}{e(72.500, 36, 3, 2, '#E8806A')}
    {s('M16 34L10 30M20 26L17 19M12 44H5', PALETTE.lamp, 2.600)}
  </>),
  echo: () => (<>
    {wall('#46355A', '#2E2140')}
    {[[84, 56, 0.4, 0.3], [66, 50, 0.55, 0.5], [48, 46, 0.72, 0.75]].map(([x, y, k, o]) => (
      <g key={x} opacity={o} transform={`translate(${x} ${y}) scale(${k})`}>{f('M-22 -6Q-12 -18 0 -10Q12 -18 22 -6Q16 22 0 22Q-16 22 -22 -6Z', '#C8605A')}{f('M-15 -4Q0 -9 15 -4Q10 15 0 15Q-10 15 -15 -4Z', DARK)}</g>
    ))}
    {c(22, 46, 19, '#E5A67F')}{eye(16, 37, 4.800, { dx: 1.4 })}{eye(29, 37, 4.800, { dx: 1.4 })}
    {f('M12 49Q23 45 34 49Q31 62 23 62Q15 62 12 49Z', DARK)}{e(23, 58, 6, 3, '#C8605A')}{f('M14 49.500H32L31 52H15Z', WHITE)}
    {s('M44 16Q54 24 54 34M58 10Q72 20 72 34M72 6Q90 18 90 36', PALETTE.lamp, 2.400, 0.8)}
  </>),
  yawn: () => (<>
    {wall(A.deep)}
    {f('M8 18Q26 8 42 18Q44 44 26 58Q8 46 8 18Z', '#E8D9B8')}{f('M30 13Q38 14 42 18Q44 44 26 58Q38 42 30 13Z', '#C9B48C')}
    {s('M13 26Q18 22 23 26M29 26Q34 22 38 26', INK, 2.600)}{yawn(26, 42, 7, 9)}
    {box(54, 82, 36, 7, 2, '#A9744A')}
    {f('M62 46H82L80 52Q92 62 86 74Q82 82 72 82Q62 82 58 74Q52 62 64 52Z', '#4F86C6')}{e(72, 46, 10, 3, '#A9CBEB')}{s('M56 70Q72 76 88 70', PALETTE.lamp, 2)}
    {s('M62 60Q65 57 68 60M76 60Q79 57 82 60', INK, 2.200)}{yawn(72, 68, 4.400, 5)}
    <path d="M38 14Q62 2 72 36" fill="none" stroke={PALETTE.lamp} strokeWidth="2.400" strokeDasharray="4 5" strokeLinecap="round" />
    {f('M66 32L73 40L76 29Z', PALETTE.lamp)}
  </>),
  lullaby: () => (<>
    {wall('#2E3560', '#1D2140')}
    {s('M50 56L68 30', '#C3C9D0', 2.400)}{c(68, 30, 2.400, '#C3C9D0')}
    {box(16, 52, 56, 36, 8, WOOD)}{box(20, 56, 48, 28, 5, '#A9744A')}{c(35, 70, 11, '#2B1D14')}{s('M27 66H43M26 70H44M27 74H43', BRASS, 1.800)}
    {box(50, 61, 15, 8, 2, PALETTE.lamp)}{s('M59 61V69', RED, 1.600)}{c(53, 76, 3, GOLD)}{c(62, 76, 3, GOLD)}{box(22, 87, 8, 5, 1, WOOD_D)}{box(58, 87, 8, 5, 1, WOOD_D)}
    {capNote(22, 42, -12)}{capNote(46, 30, 4)}{capNote(76, 56, 16)}
    {c(80, 20, 9, '#FFF1C4')}{c(76, 17, 8, '#2E3560')}{spark(18, 18, 3)}{spark(38, 12, 2)}
  </>),
  party: () => (<>
    {wall('#8E3B55', '#3A1C28')}
    {f('M6 76Q2 50 12 46Q6 34 14 32L17 40L22 30L25 40L32 36Q34 44 28 48Q40 54 34 76L27 76L26 66L16 76Z', '#4A1830')}
    {f('M66 76Q62 60 70 52Q62 44 68 36Q66 26 74 28Q80 26 84 30Q92 28 92 38Q90 46 86 50Q100 46 98 32L94 30Q102 30 100 42Q100 56 88 60L92 76H82L80 68L76 76Z', '#4A1830')}
    {f('M42 34Q42 22 46 20L36 16L52 10L68 16L58 20Q62 22 62 34Q62 44 52 44Q42 44 42 34Z', '#4A1830')}
    {box(32, 76, 36, 16, 3, WOOD)}{e(50, 76, 16, 3.400, '#1F1712')}{e(50, 76, 4.500, 1.200, GOLD)}{c(40, 85, 2.400, GOLD)}
    {s('M63 74Q70 56 52 62', PALETTE.brassLo, 4)}
    {f('M54 65Q43 65 42 52Q47 54 50 49Q56 54 62 46Q65 52 74 48Q72 56 78 60Q72 64 76 70Q66 68 63 73Q60 65 54 65Z', GOLD)}{e(60, 58, 7, 5.500, PALETTE.brassLo, -30)}
    {note(24, 22, PALETTE.lamp)}{note(80, 18, GOLD)}{spark(36, 56, 4)}{spark(92, 66, 3)}
  </>),
};

export function EventArt({ id, size }: { id: EventId; size: number }): ReactElement {
  const clip = `ev${useId().replace(/:/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false" data-art={id} style={{ display: 'block', flex: 'none' }}>
      <clipPath id={clip}><circle cx="50" cy="50" r="47" /></clipPath>
      <g clipPath={`url(#${clip})`}>{(DRAW[id] ?? DRAW.hush!)()}</g>
      <circle cx="50" cy="50" r="46.500" fill="none" stroke={PALETTE.wood} strokeWidth="6" />
      <circle cx="50" cy="50" r="48.500" fill="none" stroke={PALETTE.brass} strokeWidth="2.400" />
    </svg>
  );
}
