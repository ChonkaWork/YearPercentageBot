// The four caretakers (docs/PLAN.md 9.5): a bust on a round ground of their own coat colour.
import type { ReactElement, ReactNode } from 'react';
import { KEEPER_LOOK, PALETTE } from '../content/look.ts';
import type { Keeper as KeeperId } from '../shared/types.ts';
import { box, brow, c, e, eye, f, g, INK, s, spark, WHITE } from './kit.tsx';
import type { Mood } from './types.ts';

const BADGE = (x: number, y: number): ReactNode => <>{c(x, y, 4.6, PALETTE.brassLo)}{c(x - 0.4, y - 0.4, 3.8, PALETTE.gold)}{s(`M${x - 2} ${y}H${x + 2}`, PALETTE.brassLo, 1.3)}</>;

/** Eyes for a mood: open and lively, arcs when glad, shut when dozing. */
function eyes(mood: Mood, xs: readonly [number, number], y: number, r: number, skin: string, lid = 0): ReactNode {
  if (mood === 'glad') return <>{xs.map((x) => <g key={x}>{s(`M${x - r} ${y + 1}Q${x} ${y - r} ${x + r} ${y + 1}`, INK, 2.8)}</g>)}</>;
  if (mood === 'doze') return <>{xs.map((x) => <g key={x}>{eye(x, y, r, { lid: 1 })}</g>)}</>;
  return <>{xs.map((x) => <g key={x}>{eye(x, y, r, { lid, skin, dx: 0.6 })}</g>)}</>;
}

const bubble = (x: number, y: number): ReactNode => (
  <>
    {c(x, y, 8, '#CFEAF0', 0.85)}{c(x - 2.6, y - 2.8, 2.2, '#fff')}{c(x - 8, y + 7, 2.6, '#CFEAF0', 0.85)}
    {spark(x + 9, y - 14, 4, WHITE)}
  </>
);

const ground = (k: KeeperId): ReactNode => (
  <>
    {c(50, 50, 48, KEEPER_LOOK[k].deep)}
    {c(40, 38, 31, PALETTE.lamp, 0.12)}
  </>
);
const ring = (k: KeeperId): ReactNode => <circle cx="50" cy="50" r="48" fill="none" stroke={KEEPER_LOOK[k].coat} strokeWidth="3" />;
/** The coat follows the lower edge of the round ground. */
const coat = (k: KeeperId, top: string, shade: string): ReactNode => <>{f(`${top}A48 48 0 0 1 14 81.7Z`, KEEPER_LOOK[k].coat)}{f(shade, '#000', 0.18)}</>;

function stefa(mood: Mood): ReactNode {
  const skin = '#EDC3A1', dark = '#D3A07F';
  const head = (
    <>
      {/* grey bun with a pencil through it */}
      <g transform="rotate(-24 50 20)">{box(30, 18, 40, 4.4, 1, PALETTE.gold)}{f('M30 18L23 20.2L30 22.4Z', '#EBD39B')}{c(71, 20.2, 2.6, '#E8806A')}</g>
      {c(50, 22, 11.5, '#C9C4BC')}{s('M43 20Q50 13 57 20M45 26Q50 29 55 26', '#A39D94', 1.8)}
      {c(31, 50, 5, dark)}{c(69, 50, 5, dark)}{c(31, 56, 2, PALETTE.gold)}{c(69, 56, 2, PALETTE.gold)}
      {f('M30 45C30 30 39 27 50 27C61 27 70 30 70 45C70 62 61 70 50 70C39 70 30 62 30 45Z', skin)}
      {f('M29 46Q27 28 50 26Q73 28 71 46Q66 35 56 34Q46 41 31 40Z', '#C9C4BC')}{s('M36 34Q46 34 54 30', '#A39D94', 1.6)}
      {eyes(mood, [41, 59], 48, 5.4, dark, 0.1)}
      {/* round glasses */}
      <circle cx="41" cy="48" r="8.6" fill="none" stroke={PALETTE.brass} strokeWidth="1.9" /><circle cx="59" cy="48" r="8.6" fill="none" stroke={PALETTE.brass} strokeWidth="1.9" />
      {s('M49.4 46Q50 44.6 50.6 46M32.6 46L30 44M67.4 46L70 44', PALETTE.brass, 1.9)}
      {s('M50 50Q47.5 55 51 56', dark, 1.8)}
      {mood === 'calm' && <>{brow('M34 38L46 37', 2.6)}{brow('M54 36Q61 34 67 39', 2.6)}{s('M44 62.5H55', INK, 2.4)}</>}
      {mood === 'glad' && <>{brow('M34 38Q40 34 46 37', 2.6)}{brow('M54 37Q60 34 66 38', 2.6)}{f('M42 60Q50 63 58 60Q55 68 50 68Q45 68 42 60Z', INK)}</>}
      {mood === 'doze' && <>{brow('M34 39Q40 37 46 39', 2.6)}{brow('M54 39Q60 37 66 39', 2.6)}{e(50, 62, 3.4, 2.8, INK)}</>}
      {s('M33 55L36 57M67 55L64 57M45 59Q43 61 43 64M55 59Q57 61 57 64', dark, 1.3)}
    </>
  );
  return (
    <>
      {coat('stefa', 'M14 81.7Q18 70 34 67L50 72L66 67Q82 70 86 81.7', 'M66 67Q82 70 86 81.7A48 48 0 0 1 66 95Z')}
      {/* the headscarf, knotted at the neck */}
      {f('M35 64Q50 74 65 64L62 74L53 76L58 88L50 82L42 89L47 76L38 74Z', '#C9442F')}{c(50, 75, 4, '#A8321F')}
      {c(42, 70, 1.4, WHITE)}{c(58, 70, 1.4, WHITE)}{c(46, 84, 1.2, WHITE)}{c(54, 83, 1.2, WHITE)}
      {/* the cloth over her shoulder */}
      {f('M64 68L80 72L84 92L75 89L68 94Z', PALETTE.cream)}{s('M67 76L82 80M69 84L83 87M73 71L76 90', '#C75B7A', 1.6)}
      {BADGE(36, 82)}
      {mood === 'doze' ? <g transform="rotate(14 50 70)">{head}</g> : head}
      {/* a yellow rubber glove, raised */}
      {mood !== 'doze' && g(mood === 'glad' ? 'translate(1 -9) rotate(8 18 66)' : 'rotate(-4 18 66)',
        f('M14 78L13 68Q8 64 8 58Q8 54 11 55L15 60L14 45Q14 41 17 41Q19.5 41 19.5 45L20 54L21 42Q21.5 39 24 39.5Q26.5 40 26 43L25.5 55L28 46Q29 43 31 44Q33.5 45 32.5 48L29 62Q29 68 26 70L27 78Z', PALETTE.gold),
        box(12.5, 74, 16, 5, 2, '#D9A63C'))}
      {mood === 'doze' && bubble(76, 56)}
    </>
  );
}

function hnat(mood: Mood): ReactNode {
  const skin = '#E3AD88', dark = '#C78C68';
  const k = KEEPER_LOOK.hnat;
  const head = (
    <>
      {c(27, 47, 6, dark)}{c(73, 47, 6, dark)}
      {f('M27 34H73V52Q73 70 50 72Q27 70 27 52Z', skin)}
      {f('M27 34Q26 42 27 50L32 40ZM73 34Q74 42 73 50L68 40Z', '#A9A49C')}
      {/* one eye open, one shut */}
      {mood === 'calm' ? <>{eye(39.5, 42, 5.6, { dx: 1 })}{eye(60.5, 42, 5.6, { lid: 1 })}</> : eyes(mood, [39.5, 60.5], 42, 5.6, dark)}
      {mood === 'calm' && <>{brow('M31 34Q39 29 47 34', 4.4)}{brow('M54 37L68 36', 4.4)}</>}
      {mood === 'glad' && <>{brow('M31 34Q39 29 47 34', 4.4)}{brow('M53 34Q61 29 69 34', 4.4)}</>}
      {mood === 'doze' && <>{brow('M32 35Q39 33 46 36', 4.4)}{brow('M54 36Q61 33 68 35', 4.4)}</>}
      {e(50, 51, 7, 6, '#D4856A')}
      {/* the walrus moustache */}
      {mood === 'glad' && f('M40 62Q50 74 60 62Z', INK)}
      {mood === 'doze' && e(50, 66, 4, 3, INK)}
      {f('M50 53Q58 50 66 57Q73 64 75 72Q66 68 62 69Q55 66 50 60Q45 66 38 69Q34 68 25 72Q27 64 34 57Q42 50 50 53Z', '#D5D0C7')}
      {s('M36 60L32 66M43 57L40 63M57 57L60 63M64 60L68 66', '#A9A49C', 1.6)}
      {/* the peaked cap */}
      {f('M24 28Q22 10 50 9Q78 10 76 28Q62 24 50 24Q38 24 24 28Z', k.coat)}
      {f('M58 10Q78 12 76 28Q70 26 64 25Q68 14 58 10Z', k.deep)}
      {f('M26 28Q50 21 74 28V34Q50 27 26 34Z', k.deep)}
      {f('M26 33Q50 25 74 33Q70 40 66 37Q50 32 34 37Q30 40 26 33Z', '#1F1712')}
      {BADGE(50, 18)}
    </>
  );
  return (
    <>
      {coat('hnat', 'M14 81.7Q4 66 24 62L40 62L50 70L60 62L76 62Q96 66 86 81.7', 'M76 62Q96 66 86 81.7A48 48 0 0 1 66 95Z')}
      {f('M40 62L50 82L60 62L55 72L50 70L45 72Z', KEEPER_LOOK.hnat.deep)}
      {/* the whistle on its cord */}
      {s('M36 66Q36 84 46 86M58 70Q60 82 50 85', '#E8CFA0', 1.8)}
      {box(43, 83, 12, 8, 3.5, PALETTE.gold)}{box(53, 84, 7, 4, 1, PALETTE.gold)}{c(47, 87, 1.6, PALETTE.brassLo)}
      {BADGE(29, 76)}
      {/* a thermos under the arm */}
      <g transform="rotate(16 75 76)">
        {box(68, 62, 15, 29, 3, '#C9442F')}{box(78, 62, 5, 29, 2, '#A8321F')}{box(69, 55, 13, 8, 2.5, '#C3C9D0')}{box(68, 72, 15, 5, 0, PALETTE.cream)}
      </g>
      {s('M90 68Q94 90 64 88', k.coat, 10)}{c(64, 88, 6, skin)}
      {mood === 'doze' ? <g transform="rotate(13 50 68)">{head}</g> : head}
      {mood === 'doze' && bubble(78, 52)}
    </>
  );
}

function maryana(mood: Mood): ReactNode {
  const skin = '#D9A173', dark = '#BC8055', hair = '#33201A', hi = '#5A3A2C';
  const curls: [number, number, number][] = [[29, 30, 10], [24, 41, 9], [23, 52, 8.5], [27, 62, 7.5], [71, 30, 10], [76, 41, 9], [77, 52, 8.5], [73, 62, 7.5], [38, 23, 9], [62, 23, 9], [50, 22, 9]];
  const head = (
    <>
      {curls.map(([x, y, r]) => <g key={`${x} ${y}`}>{c(x, y, r, hair)}</g>)}
      {s('M22 40Q20 36 25 34M74 36Q80 38 79 44M24 58Q20 56 22 51', hi, 1.8)}
      {f('M31 40C31 28 40 25 50 25C60 25 69 28 69 40C69 57 60 68 50 68C40 68 31 57 31 40Z', skin)}
      {c(33, 31, 6, hair)}{c(41, 28, 6, hair)}{c(66, 33, 5, hair)}
      {/* the white cap */}
      {f('M28 24Q24 10 38 11Q44 2 54 7Q68 3 68 13Q78 16 72 26Q50 18 28 24Z', WHITE)}
      {f('M62 6Q70 8 68 13Q78 16 72 26L62 23Q70 16 62 6Z', '#D9CDB8')}
      {s('M28 24Q50 18 72 26', '#C75B7A', 3)}
      {/* a pencil behind the ear */}
      <g transform="rotate(-52 72 40)">{box(62, 38, 24, 4.4, 1, PALETTE.gold)}{f('M86 38L93 40.2L86 42.4Z', '#EBD39B')}{f('M90.5 39.2L93 40.2L90.5 41.2Z', INK)}</g>
      {/* big hoops */}
      <circle cx="30" cy="57" r="6.4" fill="none" stroke={PALETTE.gold} strokeWidth="2.6" /><circle cx="70" cy="57" r="6.4" fill="none" stroke={PALETTE.gold} strokeWidth="2.6" />
      {eyes(mood, [41, 59], 43, 5.8, dark, 0.3)}
      {mood === 'calm' && s('M35 41L32 38M65 41L68 38', INK, 2)}
      {s('M50 44Q47 51 51 52', dark, 1.8)}
      {mood === 'calm' && <>{brow('M34 35Q40 34 47 36', 2.6)}{brow('M53 33Q60 27 67 32', 2.6)}{f('M42 58Q50 62 61 55Q58 64 50 63Q44 63 42 58Z', '#A8324A')}{s('M60 56L63 53', INK, 1.6)}</>}
      {mood === 'glad' && <>{brow('M34 35Q40 30 47 34', 2.6)}{brow('M53 34Q60 30 66 35', 2.6)}{f('M40 56Q50 60 60 56Q57 66 50 66Q43 66 40 56Z', '#8E2435')}{f('M43 57.6Q50 59.6 57 57.6L56 60H44Z', WHITE)}</>}
      {mood === 'doze' && <>{brow('M34 36Q40 33 47 36', 2.6)}{brow('M53 36Q60 33 66 36', 2.6)}{e(50, 59, 3.6, 3, '#8E2435')}</>}
    </>
  );
  return (
    <>
      {coat('maryana', 'M14 81.7Q16 68 34 64L50 72L66 64Q84 68 86 81.7', 'M66 64Q84 68 86 81.7A48 48 0 0 1 66 95Z')}
      {/* apron with a pocket full of receipts */}
      {s('M36 66L40 78M64 66L60 78', WHITE, 2.6)}
      {f('M36 77H64L70 93Q50 101 30 93Z', WHITE)}
      {f('M41 74L47 76L45 86L39 84Z', PALETTE.creamLo)}{f('M48 72L56 73L55 86H47Z', PALETTE.lamp)}{f('M56 76L62 74L64 85L58 86Z', PALETTE.creamLo)}
      {s('M50 76H53M50 79H53M41 77L45 78', PALETTE.inkLo, 1.1)}
      {f('M39 84H61V93Q50 96 39 93Z', '#E9DCC0')}{s('M39 84H61', '#C75B7A', 1.8)}
      {BADGE(27, 77)}
      {mood === 'doze' ? <g transform="rotate(-13 50 66)">{head}</g> : head}
      {mood === 'doze' && bubble(19, 68)}
    </>
  );
}

function tymko(mood: Mood): ReactNode {
  const skin = '#F1C8A4', dark = '#DAA682', hair = '#B8651F', hi = '#DD8A36';
  const head = (
    <>
      {/* ears that stick out */}
      {e(28, 41, 8.5, 10, skin, -14)}{e(28.6, 41, 4, 5.4, '#E79C86', -14)}{e(72, 41, 8.5, 10, dark, 14)}{e(71.4, 41, 4, 5.4, '#D9866F', 14)}
      {f('M33 32C33 20 40 16 50 16C60 16 67 20 67 32V46Q67 63 50 64Q33 63 33 46Z', skin)}
      {/* hair in all directions */}
      {f('M31 33L23 22L32 22L27 9L39 15L40 3L49 12L58 1L60 13L73 7L68 19L78 20L68 27L69 34Q64 22 56 24L52 29L48 22L41 28L39 22Q34 25 31 33Z', hair)}
      {s('M38 16L43 20M53 10L54 18M66 14L60 20', hi, 2)}
      {eyes(mood, [42, 58], 38, 7, dark)}
      {s('M50 40Q48 47 52 48', dark, 1.8)}
      {[[37, 47], [41, 49], [36, 51], [63, 47], [59, 49], [64, 51]].map(([x, y]) => <g key={`${x} ${y}`}>{c(x as number, y as number, 1.1, '#C5764E')}</g>)}
      {mood === 'calm' && <>{brow('M35 28Q41 24 47 27', 2.6)}{brow('M53 27Q59 24 65 28', 2.6)}{e(50, 56, 4.2, 3.6, INK)}{box(47, 52.6, 6, 2.4, 0.6, WHITE)}</>}
      {mood === 'glad' && <>{brow('M35 29Q41 25 47 28', 2.6)}{brow('M53 28Q59 25 65 29', 2.6)}{f('M40 52Q50 55 60 52Q58 62 50 62Q42 62 40 52Z', INK)}{f('M43 53.4Q50 55 57 53.4L56.4 56H43.6Z', WHITE)}</>}
      {mood === 'doze' && <>{brow('M35 29Q41 27 47 30', 2.6)}{brow('M53 30Q59 27 65 29', 2.6)}{e(52, 55, 3.6, 3, INK)}</>}
    </>
  );
  return (
    <>
      {box(44, 56, 12, 16, 4, dark)}
      {coat('tymko', 'M14 81.7Q22 72 36 70L44 68L50 76L56 68L64 70Q78 72 86 81.7', 'M64 70Q78 72 86 81.7A48 48 0 0 1 66 95Z')}
      {f('M44 68L50 84L56 68L50 74Z', KEEPER_LOOK.tymko.deep)}
      {f('M44 66L36 70L44 79L50 75ZM56 66L64 70L56 79L50 75Z', PALETTE.cream)}
      {/* a badge far too big for him */}
      <g transform="rotate(-7 36 86)">
        {box(21, 78, 32, 16, 2, WHITE)}{box(21, 78, 32, 5, 2, PALETTE.risk)}{s('M25 86.5H49M27 90.5H45', INK, 1.8)}{c(37, 77, 2.4, PALETTE.brass)}
      </g>
      {mood === 'doze' ? <g transform="rotate(15 50 62)">{head}</g> : head}
      {/* the torch */}
      <g transform={mood === 'doze' ? 'rotate(68 72 80)' : 'rotate(12 72 74)'}>
        {mood !== 'doze' && f('M68 56L62 34H90L80 56Z', PALETTE.lamp, 0.35)}
        {f('M66 56H82L78 65H70Z', '#C3C9D0')}{box(70, 64, 8, 22, 2.5, '#3F7F8C')}{box(72.5, 70, 3, 6, 1, PALETTE.gold)}
      </g>
      {c(mood === 'doze' ? 70 : 72, 79, 6, skin)}
      {mood === 'doze' && bubble(78, 48)}
    </>
  );
}

const DRAW: Record<KeeperId, (m: Mood) => ReactNode> = { stefa, hnat, maryana, tymko };

export function Keeper({ id, mood, size }: { id: KeeperId; mood: Mood; size: number }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false" data-art={id} data-mood={mood} style={{ display: 'block', flex: 'none' }}>
      {ground(id)}
      {ring(id)}
      {DRAW[id](mood)}
    </svg>
  );
}
