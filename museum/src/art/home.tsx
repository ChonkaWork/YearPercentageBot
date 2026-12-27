// The exhibits of Побут, and the mammoth who belongs to no hall.
import type { ReactNode } from 'react';
import { HALL_LOOK, PALETTE } from '../content/look.ts';
import type { ExState } from './types.ts';
import { blush, box, brow, c, e, eye, f, g, INK, puff, s, spark, WHITE, yawn } from './kit.tsx';

const BRASS = '#EDB84A', BRASS_D = '#B9822A', BRASS_DD = '#8A6224';
export function samovar(st: ExState): ReactNode {
  const act = st === 'act';
  const lid = st === 'back' ? 1 : st === 'fresh' ? 0.6 : 0.28;
  const look = st === 'awake' ? { dx: 4.2 } : act ? { dx: 4.2, dy: 1 } : {};
  const lean = st === 'awake' ? 'rotate(9 50 86)' : act ? 'rotate(15 50 86)' : '';
  return (
    <g transform={act ? 'translate(-6 0)' : st === 'awake' ? 'translate(-4 0)' : undefined}>
      {f('M32 90L36 82H64L68 90Z', BRASS_D)}{box(40, 76, 20, 8, 2, BRASS_DD)}
      <g transform={lean}>
        {s('M25 47Q6 46 14 62', BRASS_DD, 5)}{c(13, 62, 4.5, PALETTE.woodHi)}
        {f('M27 33H73Q86 46 82 61Q78 76 62 79H38Q22 76 18 61Q14 46 27 33Z', BRASS)}
        {f('M66 33H73Q86 46 82 61Q78 76 62 79H50Q70 74 74 58Q76 44 66 33Z', BRASS_D)}
        {e(30, 48, 3.4, 9, '#FFDF8C', 22)}
        {box(25, 29, 50, 7, 3, BRASS_D)}{box(36, 24, 28, 6, 2, BRASS)}
        {/* a teapot for a hat */}
        <g transform="rotate(-10 50 18)">
          {s('M62 12Q72 14 62 22', WHITE, 3)}{f('M37 14Q28 14 25 5L31 7Q33 11 39 11Z', WHITE)}
          {f('M36 14Q36 7 50 7Q64 7 64 14Q64 26 50 26Q36 26 36 14Z', WHITE)}
          {c(44, 16, 2.2, '#D9452F')}{c(53, 20, 2.2, '#D9452F')}{c(58, 13, 2.2, '#D9452F')}
          {box(42, 5, 16, 4, 2, '#D9452F')}{c(50, 4, 2.6, PALETTE.gold)}
        </g>
        {eye(39, 46, 8.8, { ...look, lid, skin: BRASS_D })}{eye(61, 46, 8.8, { ...look, lid, skin: BRASS_D })}
        {/* the tap is the nose */}
        {f('M46 53H55V62Q55 68 50 68L49 63H46Z', BRASS_DD)}{f('M42 52Q46 47 50 52Q54 47 59 52Q54 57 50 53Q46 57 42 52Z', PALETTE.woodHi)}
        {st === 'awake' && <>{brow('M29 40Q38 37 47 39', 3.2)}{brow('M53 36Q62 28 72 34', 3.2)}{f('M52 72Q60 76 66 68Q62 80 52 72Z', INK)}{blush(29, 60)}</>}
        {st === 'fresh' && <>{brow('M31 36Q39 33 46 36', 2.8)}{brow('M54 36Q61 33 69 36', 2.8)}{yawn(50, 73, 7, 5)}</>}
        {st === 'back' && <>{brow('M31 37Q39 33 46 37', 2.8)}{brow('M54 37Q61 33 69 37', 2.8)}{s('M42 71Q50 77 58 71', INK, 2.8)}{blush(29, 60)}{blush(71, 60)}</>}
        {act && <>{brow('M29 35Q38 30 47 37', 3.2)}{brow('M53 34Q63 25 73 33', 3.2)}{e(62, 72, 4.6, 4, INK)}{blush(29, 60)}</>}
        {/* a hand beside the mouth, so that the other two halls do not hear */}
        {st === 'awake' || act ? (
          <>
            {s('M79 62Q92 76 76 80', BRASS_DD, 6)}
            {f('M70 80Q66 68 72 60Q76 58 76 63L77 68Q80 58 83 62L81 72Q84 68 86 70Q84 82 76 84Z', '#FFD37A')}
            {s('M72 63L73 73M78 67L77 74', BRASS_DD, 1.4)}
          </>
        ) : (
          <>{s('M75 47Q94 46 86 62', BRASS_DD, 5)}{c(87, 62, 4.5, PALETTE.woodHi)}</>
        )}
      </g>
      {act && (
        <>
          {puff(84, 46, 6.5, WHITE)}{puff(96, 30, 5, WHITE, 0.9)}{puff(91, 13, 3.6, WHITE, 0.8)}
          {s('M80 46H88M93 30H99', PALETTE.inkLo, 1.6)}
          {s('M14 22Q8 16 14 10Q20 4 14 0', WHITE, 2.6, 0.75)}
        </>
      )}
    </g>
  );
}

const RED = '#E04E37', RED_D = '#A8321F';
const handset = (transform: string): ReactNode => g(transform,
  s('M-1 -16Q9 0 -1 16', RED, 9),
  f('M-14 -22Q-6 -30 2 -22L6 -14Q-2 -8 -10 -12Z', RED), f('M-14 22Q-6 30 2 22L6 14Q-2 8 -10 12Z', RED),
  e(-9, -19, 7, 4.4, '#3A1C14', 48), e(-9, 19, 7, 4.4, '#3A1C14', -48), s('M2 -12Q8 0 4 8', '#F4917C', 2.2));

export function phone(st: ExState): ReactNode {
  const act = st === 'act';
  const lidL = st === 'back' ? 1 : st === 'fresh' ? 0.6 : st === 'awake' ? 0.34 : 0;
  const lidR = st === 'back' ? 1 : st === 'fresh' ? 0.6 : 0;
  const holes: ReactNode[] = [];
  for (let i = 0; i < 8; i++) {
    const a = ((62 + i * 36) * Math.PI) / 180;
    holes.push(<circle key={i} cx={(45 + Math.cos(a) * 21).toFixed(1)} cy={(64 + Math.sin(a) * 21).toFixed(1)} r="3.4" fill="#5A463A" />);
  }
  const cord = (d: string): ReactNode => s(d, '#3A1C14', 2.6);
  return (
    <>
      {f('M9 90L18 50Q21 38 33 38H57Q69 38 72 50L81 90Z', RED)}
      {f('M57 38Q69 38 72 50L81 90H68Q76 62 57 38Z', RED_D)}
      {box(7, 85, 76, 6, 3, RED_D)}
      {/* the cradle */}
      {f('M22 41V29Q22 24 28 26Q33 28 33 34V39ZM57 39V34Q57 28 62 26Q68 24 68 29V41Z', PALETTE.gold)}
      {/* the dial is the face */}
      {c(45, 64, 26, '#D5CCBC')}
      {holes}
      {s('M62 80L68 84', PALETTE.gold, 3.4)}
      {c(45, 64, 16.5, PALETTE.cream)}
      {eye(36.5, 57, 8.6, { dx: st === 'awake' ? 3.2 : 0, dy: st === 'awake' ? -2 : 0, lid: lidL, skin: '#D9BE93' })}
      {eye(54, 57, 8.6, { dx: st === 'awake' ? 3.2 : 0, dy: st === 'awake' ? -2 : 0, lid: lidR, skin: '#D9BE93' })}
      {st === 'awake' && <>{brow('M27 47L44 48', 3.4)}{brow('M49 44Q56 36 65 42', 3.4)}{s('M38 73Q41 69 45 72Q49 75 53 70', INK, 2.6)}</>}
      {st === 'fresh' && <>{brow('M29 45Q36 42 44 45', 2.8)}{brow('M48 45Q55 42 62 45', 2.8)}{yawn(45, 73, 6, 5.5)}</>}
      {st === 'back' && <>{brow('M29 46Q36 42 44 46', 2.8)}{brow('M48 46Q55 42 62 46', 2.8)}{s('M38 70Q45 76 52 70', INK, 2.8)}{blush(31, 68, 3)}{blush(60, 68, 3)}</>}
      {act && <>{brow('M27 44Q35 37 44 43', 3.4)}{brow('M47 43Q56 37 65 44', 3.4)}{yawn(45, 73, 5, 6)}</>}
      {st === 'awake' && (
        <>
          {cord('M80 63q10 3 2 7q-8 3 1 6q9 3 0 7q-6 3 -10 2')}
          {handset('translate(80 40) rotate(12)')}
          {s('M91 11Q91 6 95.5 7Q99 11 94 13.5L93 17', PALETTE.lamp, 2.8)}{c(93, 22, 1.8, PALETTE.lamp)}
        </>
      )}
      {(st === 'fresh' || st === 'back') && <>{cord('M74 32q10 3 6 9q-8 3 0 8q8 4 0 9q-6 4 -3 10')}{handset('translate(45 28) rotate(-90) scale(1 1.3)')}</>}
      {act && (
        <>
          {cord('M70 18q12 4 8 11q-8 4 2 9q10 4 1 10q-8 5 1 9q6 4 -4 9')}
          {handset('translate(45 14) rotate(-74)')}
          {s('M12 26L4 20M11 36H2M80 8L88 2M84 20H94M22 8L28 13', PALETTE.lamp, 3)}
        </>
      )}
    </>
  );
}

const DEER = '#B86F35', DEER_D = '#8A4E22';
function deer(st: ExState): ReactNode {
  const lid = st === 'back' ? 1 : st === 'fresh' ? 0.6 : 0;
  const leap = st === 'act';
  return (
    <>
      {/* antlers, one above the carpet */}
      {s('M46 22Q34 18 34 4M35 13L27 8M38 18L29 19M60 22Q72 18 72 4M71 13L79 8M68 18L77 19', '#F0DDB4', 3.8)}
      {s(leap ? 'M30 66L12 78M38 68L26 84' : 'M30 68L27 80M40 70L40 80', DEER_D, 6)}
      {f(leap ? 'M22 56Q34 46 56 52L66 40L76 48L66 62Q52 76 30 70Q20 66 22 56Z' : 'M20 58Q32 48 52 54L58 40L70 46L66 66Q52 76 30 72Q18 68 20 58Z', DEER)}
      {e(22, 57, 5, 7, WHITE, -30)}
      {c(32, 62, 2, '#F0DDB4')}{c(40, 59, 2, '#F0DDB4')}{c(37, 67, 1.8, '#F0DDB4')}
      {/* the leg that is already out */}
      {s(leap ? 'M62 62L80 68L96 58' : 'M58 66Q72 66 80 74L90 87', DEER, 6.5)}
      {s(leap ? 'M54 66L70 78L86 76' : 'M50 68L52 80', DEER, 6)}
      {leap ? <>{s('M95 59L97 57M86 76L89 75', INK, 7)}</> : s('M89 86L92 90', INK, 7.5)}
      {/* the head, looking back over the shoulder */}
      {e(36, 30, 10, 5, DEER, 28)}{e(70, 30, 10, 5, DEER_D, -28)}{e(36, 30, 5, 2.4, '#E5A67F', 28)}{e(70, 30, 5, 2.4, '#E5A67F', -28)}
      {f('M39 32Q39 19 53 19Q67 19 67 32Q67 44 61 52Q58 58 53 58Q48 58 45 52Q39 44 39 32Z', DEER)}
      {e(53, 50, 8, 7, '#F0DDB4')}{e(53, 47, 4, 3, INK)}
      {eye(45.5, 33, 7.6, { dx: st === 'awake' ? -3.6 : leap ? 2 : 0, dy: st === 'awake' ? 0.5 : 0, lid, skin: DEER_D })}
      {eye(61, 33, 7.6, { dx: st === 'awake' ? -3.6 : leap ? 2 : 0, dy: st === 'awake' ? 0.5 : 0, lid, skin: DEER_D })}
      {st === 'awake' && <>{brow('M37 26Q44 25 50 20', 2.8)}{brow('M55 21Q62 24 70 24', 2.8)}{s('M50 54.5Q53 53 57 55', INK, 2)}</>}
      {st === 'fresh' && <>{brow('M39 23Q45 21 50 23', 2.4)}{brow('M56 23Q62 21 68 23', 2.4)}{yawn(53, 55, 4, 4)}</>}
      {st === 'back' && <>{brow('M39 24Q45 20 50 24', 2.4)}{brow('M56 24Q62 20 68 24', 2.4)}{s('M48 53Q53 57 58 53', INK, 2)}{blush(42, 42, 3)}{blush(65, 42, 3)}</>}
      {leap && <>{brow('M37 24Q44 18 50 22', 2.8)}{brow('M56 22Q62 18 70 24', 2.8)}{f('M47 54Q53 62 59 54Z', INK)}</>}
    </>
  );
}

export function carpet(st: ExState): ReactNode {
  const fringe: string[] = [];
  for (let x = 13; x <= 85; x += 6) fringe.push(`M${x} 80L${x - 1} 89`);
  return (
    <>
      {s('M4 9H96', PALETTE.brass, 3.6)}{c(4, 9, 3.4, PALETTE.gold)}{c(96, 9, 3.4, PALETTE.gold)}
      {s(fringe.join(''), PALETTE.creamLo, 2.4)}
      {box(10, 11, 80, 70, 2, '#B9372A')}
      {s('M16 15L20 19L24 15L28 19L32 15L36 19L40 15L44 19L48 15L52 19L56 15L60 19L64 15L68 19L72 15L76 19L80 15L84 19M16 73L20 77L24 73L28 77L32 73L36 77L40 73L44 77L48 73L52 77L56 73L60 77L64 73L68 77L72 73L76 77L80 73L84 77', PALETTE.gold, 1.7)}
      {box(17, 22, 66, 48, 1, '#EBD39B')}
      {c(75, 30, 5, '#E2703A')}
      {f('M17 62L25 40L33 62ZM25 66L32 50L39 66ZM66 66L75 42L83 66ZM60 66L66 52L72 66Z', HALL_LOOK.nature.deep)}
      {f('M17 62Q35 56 50 63Q66 69 83 61V70H17Z', '#5E8C4A')}
      {st === 'act' ? (
        <>
          {/* the hole it left, and the threads that follow */}
          {f('M24 52Q36 42 46 46L40 32L48 36L52 30L52 46Q58 56 46 66L36 62L32 68L28 60Z', PALETTE.wood, 0.75)}
          <g transform="translate(11 -3) rotate(-9 52 50)">{deer(st)}</g>
          {s('M38 62Q32 66 34 74M44 56Q34 54 26 62Q20 66 22 74M36 46Q28 42 22 46', '#B9372A', 1.6)}
          {s('M42 60Q34 62 30 70', PALETTE.gold, 1.6)}
        </>
      ) : deer(st)}
    </>
  );
}

const WOOD = '#B9764A', WOOD_D = '#8A5230';
export function clock(st: ExState): ReactNode {
  const act = st === 'act';
  const run = st === 'awake' || act;
  const lid = st === 'back' ? 1 : st === 'fresh' ? 0.6 : 0;
  const look = st === 'awake' ? { dy: 3.8, dx: 0.6 } : {};
  const shoe = (x: number, y: number, r: number): ReactNode => e(x, y, 8, 4.5, '#3A1C14', r);
  return (
    <>
      {st === 'awake' && <>{s('M38 72L26 80L14 76', WOOD_D, 6)}{shoe(12, 74, 48)}{s('M60 72L70 80L69 87', WOOD_D, 6)}{shoe(73, 88, 0)}</>}
      {act && <>{s('M40 72L32 80L35 87', WOOD_D, 6)}{shoe(33, 88, 0)}{s('M58 72L72 76L84 70', WOOD_D, 6)}{shoe(87, 69, -35)}</>}
      {!run && <>{s('M38 74V86M62 74V86', WOOD_D, 6)}{shoe(35, 88, 0)}{shoe(65, 88, 0)}</>}
      <g transform={act ? 'translate(0 -2) rotate(9 50 45)' : st === 'awake' ? 'translate(0 -2) rotate(5 50 45)' : undefined}>
        {s('M50 8V3', PALETTE.brass, 3)}{c(50, 4, 3.6, PALETTE.gold)}
        {f('M20 76V40Q20 9 50 9Q80 9 80 40V76Z', WOOD)}
        {f('M64 13Q80 20 80 40V76H68V42Q68 22 58 11Z', WOOD_D)}
        {box(15, 70, 70, 8, 3, WOOD_D)}{box(15, 70, 70, 3, 1.5, '#D99A68')}
        {c(48.5, 41, 27.5, PALETTE.gold)}{c(48.5, 41, 24.5, PALETTE.cream)}
        {s('M48.5 19V22M70.5 41H67.5M48.5 63V60M26.5 41H29.5M59.5 22L58 24.5M37.5 22L39 24.5', PALETTE.inkLo, 1.8)}
        {eye(39, 34, 9, { ...look, lid, skin: '#D9BE93' })}{eye(58.5, 34, 9, { ...look, lid, skin: '#D9BE93' })}
        {st === 'awake' && <>{brow('M29 25Q37 24 44 19', 3)}{brow('M53 19Q60 24 68 25', 3)}</>}
        {st === 'fresh' && <>{brow('M31 23Q38 21 45 23', 2.6)}{brow('M52 23Q59 21 66 23', 2.6)}</>}
        {st === 'back' && <>{brow('M31 24Q38 20 45 24', 2.6)}{brow('M52 24Q59 20 66 24', 2.6)}{blush(32, 46, 3.4)}{blush(65, 46, 3.4)}</>}
        {act && <>{brow('M28 20L45 27', 3)}{brow('M52 27L69 20', 3)}</>}
        {/* the hands: a moustache that tells the time */}
        {s(act ? 'M48.5 49L66 57M48.5 49L40 62' : st === 'back' ? 'M48.5 49L32 51M48.5 49L65 51' : st === 'fresh' ? 'M48.5 49L33 56M48.5 49L60 55' : 'M48.5 49L67 47M48.5 49L36 57', INK, 3)}
        {c(48.5, 49, 2.8, PALETTE.str)}
        {st === 'fresh' ? yawn(48.5, 59, 4.5, 4) : st === 'back' ? s('M43 57Q48.5 61 54 57', INK, 2.2) : st === 'awake' ? e(52, 58.5, 3, 2.4, INK) : yawn(50, 59, 4, 3.6)}
        {act && <>{s('M30 30Q38 16 56 19', PALETTE.str, 2.4)}{f('M54 14L62 21L53 24Z', PALETTE.str)}{s('M67 52Q60 66 42 63', PALETTE.str, 2.4)}{f('M44 68L36 61L45 58Z', PALETTE.str)}</>}
      </g>
      {run && (
        <>
          {/* sweat */}
          {f('M16 24Q10 33 16 34Q22 33 16 24Z', '#A6D5E4')}{f('M9 40Q5 47 9 48Q14 47 9 40Z', '#A6D5E4')}
          {f('M82 14Q77 22 82 23Q87 22 82 14Z', '#A6D5E4')}
          {/* the little case */}
          {s('M76 50Q86 52 87 62', WOOD_D, 5)}
          <g transform={`rotate(${act ? -30 : -10} 87 62)`}>
            {s('M83 66V62H91V66', '#3A1C14', 2.4)}{box(76, 65, 22, 17, 3, '#4F86C6')}{s('M81 65V82M93 65V82', '#23405F', 2.4)}
          </g>
        </>
      )}
      {act && s('M3 58H14M1 66H11M5 74H16', WHITE, 2.4, 0.8)}
    </>
  );
}

const TICK = '#BFDCEB', STRIPE = '#5E97BE', LINEN = '#FFFBF0';
const pillow = (d: string, seam: string): ReactNode => <>{f(d, LINEN)}{s(seam, '#D9CDB8', 2.2)}</>;
export function featherbed(st: ExState): ReactNode {
  const act = st === 'act';
  const lid = st === 'back' ? 1 : st === 'fresh' ? 0.76 : act ? 0.5 : 0.56;
  const armL = st === 'back' ? 'rotate(-28 24 62)' : act ? 'rotate(9 24 62)' : '';
  const armR = st === 'back' ? 'rotate(28 76 62)' : act ? 'rotate(-9 76 62)' : '';
  return (
    <g transform={act ? 'translate(50 90) scale(1.05 1.04) translate(-50 -90)' : undefined}>
      {/* a square mattress with pinched corners, in striped ticking */}
      {f('M16 24Q34 33 50 31Q66 33 84 24Q78 44 82 60Q84 76 92 90Q70 84 50 88Q30 84 8 90Q16 76 18 60Q22 44 16 24Z', TICK)}
      {s('M27 33Q28 58 22 84M39 33V47M61 33V47M73 33Q72 58 78 84M37 78V84M50 80V85M63 78V84', STRIPE, 4.6)}
      {f('M84 24Q78 44 82 60Q84 76 92 90Q80 87 70 87Q80 62 72 34Q80 30 84 24Z', '#4A7FA5', 0.35)}
      {s('M24 79Q50 74 76 79', '#4A7FA5', 1.8)}
      {/* two pillows for arms, held wide */}
      <g transform={armL}><g transform="translate(16 62) rotate(32)">{pillow('M-14 -14Q0 -9 14 -14Q10 0 14 14Q0 9 -14 14Q-10 0 -14 -14Z', 'M-6 -3Q0 2 6 -1')}</g></g>
      <g transform={armR}><g transform="translate(84 62) rotate(-32)">{pillow('M-14 -14Q0 -9 14 -14Q10 0 14 14Q0 9 -14 14Q-10 0 -14 -14Z', 'M6 -3Q0 2 -6 -1')}</g></g>
      {/* the night cap */}
      {f('M26 34Q30 12 52 11Q74 9 86 20Q96 30 92 44L85 42Q86 28 72 26Q78 30 76 36Q50 26 26 34Z', '#C75B7A')}
      {s('M27 35Q50 26 75 36', LINEN, 6)}{c(89, 47, 6.5, LINEN)}{s('M40 19L44 26M57 13L57 23M71 17L68 24', '#E89AB0', 3)}
      {eye(39, 50, 9.4, { dy: 2, lid, skin: '#8FBBD6' })}{eye(61, 50, 9.4, { dy: 2, lid, skin: '#8FBBD6' })}
      {st === 'awake' && <>{brow('M29 41Q37 35 46 39', 3)}{brow('M54 39Q63 35 71 41', 3)}{f('M39 65Q50 70 61 63Q57 76 49 76Q41 75 39 65Z', INK)}{e(50, 72.5, 5.5, 3, '#E8806A')}{blush(29, 63, 4.6)}{blush(71, 63, 4.6)}</>}
      {st === 'fresh' && <>{brow('M30 40Q38 39 46 41', 2.6)}{brow('M54 41Q62 39 70 40', 2.6)}{yawn(50, 69, 8, 8)}{blush(29, 63)}{blush(71, 63)}</>}
      {st === 'back' && <>{brow('M30 41Q38 37 46 41', 2.6)}{brow('M54 41Q62 37 70 41', 2.6)}{s('M41 66Q50 73 59 66', INK, 2.8)}{blush(29, 62, 4.6)}{blush(71, 62, 4.6)}</>}
      {act && <>{brow('M29 38Q37 31 46 37', 3)}{brow('M54 37Q63 31 71 38', 3)}{s('M40 66Q50 76 60 66', INK, 3)}{blush(29, 63, 4.6)}{blush(71, 63, 4.6)}</>}
      {act && (
        <>
          {[[10, 22, -40], [20, 7, 20], [46, 2, -70], [93, 10, 40], [95, 90, -20], [5, 94, 60]].map(([x, y, r]) => (
            <g key={x} transform={`rotate(${r} ${x} ${y})`}>{e(x as number, y as number, 6, 2.6, WHITE)}{s(`M${(x as number) - 7} ${y}H${(x as number) + 4}`, '#B9AC94', 0.9)}</g>
          ))}
        </>
      )}
    </g>
  );
}

const WOOL = '#9A6038', WOOL_D = '#734428', WOOL_L = '#B87C4C';
export function mammoth(st: ExState): ReactNode {
  const act = st === 'act';
  const lid = st === 'back' ? 1 : st === 'fresh' ? 0.6 : 0;
  const look = st === 'awake' ? { dx: 2.4, dy: -1 } : {};
  const tusk = (d: string): ReactNode => f(d, '#FFF1CF');
  const body = (
    <>
      {box(20, 72, 20, 19, 5, WOOL_D)}{box(60, 72, 20, 19, 5, WOOL_D)}
      {s('M23 90H27M31 90H35M65 90H69M73 90H77', '#F0DDB4', 3)}
      {f('M10 76Q6 38 28 18Q36 6 50 8Q64 6 72 18Q94 38 90 76L84 72L81 82L74 74L68 84L62 74L50 82L38 74L32 84L26 74L19 82L16 72Z', WOOL)}
      {f('M66 12Q94 34 90 76L84 72L81 82L74 74Q84 50 66 12Z', WOOL_D)}
      {/* a shaggy forelock and ears */}
      {f('M10 36Q-2 38 2 56Q8 68 18 60L18 40Z', WOOL_D)}{f('M90 36Q102 38 98 56Q92 68 82 60L82 40Z', WOOL_D)}
      {f('M30 20Q34 4 46 9Q48 0 57 6Q68 3 70 18L62 16L60 23L52 16L47 24L42 17L35 23Z', WOOL_L)}
      {s('M20 48L16 58M24 60L22 68M80 48L84 58', WOOL_L, 2.4)}
      {eye(37, 38, 9.4, { ...look, lid, skin: WOOL_D })}{eye(63, 38, 9.4, { ...look, lid, skin: WOOL_D })}
      {st === 'back'
        ? <>{brow('M28 28Q37 24 46 28', 3.4)}{brow('M54 28Q63 24 72 28', 3.4)}{blush(28, 49)}{blush(72, 49)}</>
        : st === 'fresh'
          ? <>{brow('M28 27Q37 25 45 27', 3.4)}{brow('M55 27Q63 25 72 27', 3.4)}</>
          : <>{brow('M25 31Q37 28 46 21', 4)}{brow('M54 21Q63 28 75 31', 4)}</>}
      {tusk('M38 56Q34 72 20 72Q8 70 10 56Q14 66 22 64Q29 62 30 52Z')}
      {tusk('M62 56Q66 72 80 72Q92 70 90 56Q86 66 78 64Q71 62 70 52Z')}
      {/* the trunk */}
      {s(st === 'fresh' ? 'M50 50Q50 64 40 64Q32 62 34 56' : 'M50 50Q50 72 60 76Q68 79 70 72', WOOL_L, 13)}
      {s(st === 'fresh' ? 'M44 56H56M43 62L53 66' : 'M44 56H56M45 63L56 61M50 72L58 68', WOOL_D, 1.8)}
      {st === 'fresh' && yawn(58, 62, 6, 6)}
      {st !== 'fresh' && (
        // the visitor's plan of the museum
        <g transform={`rotate(${st === 'back' ? 0 : -10} 68 68)`}>
          {f('M56 60L65 57L73 60L84 57V76L73 79L65 76L56 79Z', PALETTE.cream)}{s('M65 57V76M73 60V79', PALETTE.creamLo, 1.4)}
          {box(58.5, 63, 4.5, 6, 0.5, HALL_LOOK.nature.base)}{box(67, 65, 4.5, 6, 0.5, HALL_LOOK.antiq.base)}{box(76, 63, 5, 6, 0.5, HALL_LOOK.home.base)}
          {s('M60 73Q68 70 72 74Q77 75 80 71', PALETTE.risk, 1.4)}{c(80, 71, 2, PALETTE.risk)}
        </g>
      )}
      {st !== 'fresh' && s('M66 74Q70 78 72 71', WOOL_L, 8)}
    </>
  );
  if (act) {
    return (
      <>
        <g transform="translate(50 90) scale(.9 1) translate(-50 -90)">{body}</g>
        {/* a door too narrow for it */}
        {f('M4 92V8Q4 3 10 3H90Q96 3 96 8V92H84V15H16V92Z', PALETTE.woodHi)}
        {f('M84 15H16V92H12V11H90V92H84Z', PALETTE.wood)}
        {f('M16 30L8 36L12 44L5 50', PALETTE.wood)}
        {s('M10 14L15 24L9 30M86 40L93 48L88 55', '#3A2418', 2)}
        {f('M6 60L14 57L15 66L8 68Z', PALETTE.creamLo)}{f('M86 72L96 70L94 80Z', PALETTE.creamLo)}{f('M22 6L32 4L29 12Z', PALETTE.creamLo)}
        {puff(12, 88, 6, PALETTE.creamLo, 0.9)}{puff(90, 90, 5, PALETTE.creamLo, 0.9)}{spark(96, 26, 4, WHITE)}{spark(3, 22, 4, WHITE)}
      </>
    );
  }
  return (
    <>
      {body}
      {/* the rope barrier he took with him */}
      {s('M6 72V92M42 74V92', PALETTE.brass, 3.6)}{c(6, 70, 4, PALETTE.gold)}{c(42, 72, 4, PALETTE.gold)}
      {s('M6 74Q24 90 42 76', '#D9452F', 4.6)}
    </>
  );
}
