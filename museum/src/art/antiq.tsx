// The exhibits of Старовина.
import type { ReactNode } from 'react';
import { PALETTE } from '../content/look.ts';
import type { ExState } from './types.ts';
import { blush, box, brow, c, e, eye, f, g, INK, puff, s, spark, WHITE, yawn } from './kit.tsx';

const STEEL = '#C3C9D0', STEEL_D = '#8D95A0', STEEL_DD = '#646C78';
export function armor(st: ExState): ReactNode {
  const lid = st === 'back' ? 1 : st === 'fresh' ? 0.6 : 0.12;
  const tilt = st === 'act' ? 'rotate(34 52 68)' : st === 'awake' ? 'rotate(13 52 68)' : st === 'back' ? 'rotate(4 52 68)' : '';
  return (
    <>
      {/* legs stand straight while the rest bows */}
      {f('M37 66H48L47 86H36Z', STEEL)}{f('M55 66H66L68 86H57Z', STEEL_D)}
      {f('M30 90Q30 82 40 83H47V90Z', STEEL_D)}{f('M57 90V83H66Q76 82 76 90Z', STEEL_DD)}
      {c(42, 76, 5, STEEL_D)}{c(61, 76, 5, STEEL_DD)}
      {f('M35 62H68L71 72L52 76L32 72Z', STEEL_DD)}
      <g transform={tilt}>
        {/* the arm swept out behind, a lace handkerchief in it */}
        {s(st === 'fresh' ? 'M66 48Q86 40 84 20' : 'M66 47Q80 52 86 62', STEEL_DD, 8)}
        {st === 'fresh' ? c(84, 19, 5.5, STEEL_D) : <>{f('M86 60L98 66L93 70L96 78L87 74L82 80L81 66Z', WHITE)}{c(86, 63, 5.5, STEEL_D)}</>}
        {f('M34 44Q52 38 70 44Q71 60 64 67Q52 71 40 67Q33 60 34 44Z', STEEL)}
        {f('M60 42L70 44Q71 60 64 67L54 70Q66 58 60 42Z', STEEL_D)}
        {f('M57 52Q65 50 65 58Q61 54 57 52Z', STEEL_DD)}{s('M52 43V68', STEEL_D, 1.4)}
        {c(39, 45, 8.5, STEEL_D)}{c(66, 45, 8.5, STEEL_DD)}{c(37, 43, 2, WHITE)}
        {/* the plume */}
        {f('M52 9Q46 -2 30 2Q14 6 10 24Q18 14 24 17Q18 23 20 33Q28 17 40 14Q48 13 52 15Z', '#D9452F')}
        {s('M46 8Q30 6 18 18', '#F07A5C', 2.2)}
        {/* the helmet */}
        {f('M31 27C31 12 40 8 52 8C64 8 73 12 73 27V38Q70 46 52 47Q34 46 31 38Z', STEEL)}
        {f('M62 10C70 14 73 20 73 27V38Q70 46 52 47Q68 42 68 32C68 22 66 14 62 10Z', STEEL_D)}
        {box(50, 6, 4, 9, 2, PALETTE.gold)}
        {st === 'act' ? (
          <>
            {f('M33 25Q52 21 71 25L69 36Q52 40 35 36Z', STEEL_D)}{s('M36 30.5H68', INK, 2.6)}
            {s('M40 24V35M46 23V36M52 23V36M58 23V36M64 24V35', STEEL_DD, 1.2)}
          </>
        ) : st === 'back' ? (
          <>
            {box(33, 20.5, 38, 18, 8, '#1F1712')}
            {s('M37 29Q43 36 49 29M55 29Q61 36 67 29', WHITE, 2.8)}
          </>
        ) : (
          <>
            {box(33, 20.5, 38, 18, 8, '#1F1712')}
            {eye(43, 29.5, 7.6, { dx: st === 'awake' ? 2 : 0, dy: st === 'awake' ? 1 : 0, lid, skin: STEEL_D })}
            {eye(61, 29.5, 7.6, { dx: st === 'awake' ? 2 : 0, dy: st === 'awake' ? 1 : 0, lid, skin: STEEL_D })}
          </>
        )}
        {/* brows outside the visor: sorry, sorry */}
        {st === 'fresh' ? <>{brow('M35 18Q43 16 49 18', 2.6)}{brow('M55 18Q61 16 69 18', 2.6)}</> : <>{brow('M34 19Q42 19 50 13', 3.2)}{brow('M54 13Q62 19 70 19', 3.2)}</>}
        {st === 'fresh' ? yawn(52, 45, 6, 5) : s('M43 42H61', STEEL_DD, 1.6)}
        {st === 'back' && <>{blush(37, 40, 3.4)}{blush(67, 40, 3.4)}</>}
        {/* a hand on the heart */}
        {s('M36 47Q24 68 46 60', STEEL, 8)}{e(49, 58, 7.5, 6, STEEL, -20)}
        {s('M48 55L55 54M49 59L56 59M48 63L54 63', STEEL_D, 2)}
      </g>
      {st === 'act' && <>{s('M93 28L99 24M95 38H100M90 18L93 13', PALETTE.lamp, 2.6)}{s('M10 34Q4 46 8 58', WHITE, 2, 0.8)}</>}
    </>
  );
}

const STONE = '#B5B0A6', STONE_D = '#8F8A80', STONE_DD = '#6C675E';
const vase = (x: number, y: number, rot: number): ReactNode => g(`rotate(${rot} ${x} ${y})`,
  f(`M${x - 5} ${y - 14}H${x + 5}L${x + 4} ${y - 9}Q${x + 12} ${y - 2} ${x + 6} ${y + 9}H${x - 6}Q${x - 12} ${y - 2} ${x - 4} ${y - 9}Z`, '#4F86C6'),
  s(`M${x - 8} ${y - 1}Q${x} ${y + 4} ${x + 8} ${y - 1}`, WHITE, 2));

export function baba(st: ExState): ReactNode {
  const lid = st === 'back' ? 1 : st === 'fresh' ? 0.6 : 0.3;
  const act = st === 'act';
  const fig = (
    <>
      {/* arms akimbo */}
      {s(act ? 'M32 46L14 54L32 70' : 'M32 46L11 62L31 70', STONE_D, 9.5)}
      {s(act ? 'M68 46L90 58L70 68' : 'M68 46L89 62L69 70', STONE_DD, 9.5)}
      {f('M30 90L32 64Q24 44 37 38Q29 30 32 20Q35 6 50 5Q65 6 68 20Q71 30 63 38Q76 44 68 64L70 90Z', STONE)}
      {f('M57 6Q68 9 68 20Q71 30 63 38Q76 44 68 64L70 90H58L60 62Q68 46 56 38Q66 30 62 20Q62 10 57 6Z', STONE_D)}
      {/* a flat cap and earrings */}
      {f('M30 17Q50 8 70 17L68 10Q50 -2 32 10Z', STONE_DD)}{s('M31 15Q50 7 69 15', STONE_D, 2)}
      {c(31, 36, 4, STONE_DD)}{c(69, 36, 4, STONE_DD)}
      {/* the necklace of grooves */}
      {s('M37 46Q50 54 63 46M35 51Q50 62 65 51', STONE_DD, 2.2)}
      {c(50, 60, 3, STONE_DD)}{c(42, 57.6, 2.2, STONE_DD)}{c(58, 57.6, 2.2, STONE_DD)}
      {e(32, 70, 6, 5, STONE, 20)}{e(68, 70, 6, 5, STONE_D, -20)}
      {s('M34 79H66', STONE_DD, 2)}{s('M50 80V90', STONE_DD, 2)}
      {e(38, 84, 4.5, 3, '#A9A866', 20)}{e(62, 12, 3.4, 2.4, '#A9A866', 30)}
      {eye(41, 23, 8.4, { dx: act ? 3.5 : 0.8, dy: 1.2, lid, skin: STONE_D })}{eye(59, 23, 8.4, { dx: act ? 3.5 : -0.8, dy: 1.2, lid, skin: STONE_D })}
      {s('M50 27L47.5 36H52.5', STONE_DD, 2.4)}
      {st === 'awake' && <>{brow('M31 12L48 19', 4.6)}{brow('M69 12L52 19', 4.6)}{s('M42 42.5Q50 38.5 58 42.5', INK, 3)}</>}
      {st === 'fresh' && <>{brow('M33 13Q41 11 47 14', 3.4)}{brow('M53 14Q59 11 67 13', 3.4)}{yawn(50, 41.5, 5.5, 5)}</>}
      {st === 'back' && <>{brow('M33 14Q41 10 47 14', 3.4)}{brow('M53 14Q59 10 67 14', 3.4)}{s('M43 40Q50 45 57 40', INK, 2.8)}{blush(34, 32, 3.4)}{blush(66, 32, 3.4)}</>}
      {act && <>{brow('M31 14L48 18', 4.4)}{brow('M52 13Q60 6 69 12', 4)}{s('M43 41Q52 44 58 39', INK, 3)}</>}
    </>
  );
  if (!act) return fig;
  return (
    <>
      <g transform="translate(-4 0) rotate(-6 50 88)">{fig}</g>
      {e(84, 90, 11, 3, PALETTE.night, 0, 0.3)}{vase(87, 76, 34)}
      {s('M74 72L79 68M73 82H78M96 58L99 63M78 56L80 61', WHITE, 2.2)}
    </>
  );
}

const SKIN = '#EFC6A2', SKIN_D = '#D9A782', HAIR = '#4A2C20', GILT = PALETTE.gold;
export function portrait(st: ExState): ReactNode {
  const act = st === 'act';
  const lid = st === 'back' ? 1 : st === 'fresh' ? 0.62 : act ? 0.2 : 0.42;
  const look = act ? { dx: 3.8, dy: -1.5 } : st === 'awake' ? { dx: 0.5, dy: 4 } : {};
  return (
    <>
      {/* the gilded frame */}
      {e(50, 46, 40, 45, GILT)}{f('M50 91C72 91 90 71 90 46Q90 34 86 26Q89 70 50 85Q24 82 14 62Q20 91 50 91Z', PALETTE.brass)}
      {e(50, 46, 32, 37, '#3D5468')}
      {c(50, 3.5, 4.5, GILT)}{c(41, 4.5, 3, GILT)}{c(59, 4.5, 3, GILT)}{c(10, 46, 4.5, GILT)}{c(90, 46, 4.5, PALETTE.brass)}
      {c(20, 16, 2.6, PALETTE.lamp)}{c(80, 16, 2.6, PALETTE.brassLo)}
      {/* the bun, with a comb */}
      {c(50, 13, 11, HAIR)}{s('M43 12Q50 6 57 12', '#6E4432', 2)}
      {s('M58 8L66 3M60 11L68 7', PALETTE.lamp, 1.6)}
      {f('M27 44Q24 17 50 17Q76 17 73 44Q74 55 66 56L34 56Q26 55 27 44Z', HAIR)}
      {f('M32 41C32 24 40 23 50 23C60 23 68 24 68 41C68 56 60 64 50 64C40 64 32 56 32 41Z', SKIN)}
      {f('M50 22Q66 21 69 40Q60 34 56 26Q48 36 31 40Q34 22 50 22Z', HAIR)}
      {c(31, 52, 3, WHITE)}{c(69, 52, 3, WHITE)}
      {/* the collar, leaning out over the frame */}
      {f('M13 76Q9 66 20 68Q20 58 32 62Q36 54 43 62L50 66L57 62Q64 54 68 62Q80 58 80 68Q91 66 87 76Q93 84 82 85Q80 94 69 89Q61 97 50 91Q39 97 31 89Q20 94 18 85Q7 84 13 76Z', WHITE)}
      {s('M50 68L32 87M50 68L50 89M50 68L68 87M50 68L18 79M50 68L82 79', '#D8CBB0', 1.8)}
      {f('M36 61Q50 73 64 61L60 71Q50 76 40 71Z', '#8E3B55')}{c(50, 71, 4, GILT)}{c(50, 71, 2, '#4F86C6')}
      {eye(41.5, 41, 7.6, { ...look, lid, skin: SKIN_D })}{eye(58.5, 41, 7.6, { ...look, lid, skin: SKIN_D })}
      {s('M50 45Q47 51 51 51', SKIN_D, 1.8)}
      {st === 'awake' && <>{brow('M33 31Q40 30 47 33', 2.8)}{brow('M53 29Q60 22 68 29', 2.8)}{f('M45 57Q50 53 55 57Q50 59 45 57Z', '#B43A4A')}{s('M45 58Q50 55.5 55 58', '#8E2435', 1.6)}</>}
      {st === 'fresh' && <>{brow('M34 31Q41 29 47 31', 2.4)}{brow('M53 31Q59 29 66 31', 2.4)}{yawn(50, 57, 5, 5)}</>}
      {st === 'back' && <>{brow('M34 33Q41 29 47 33', 2.4)}{brow('M53 33Q59 29 66 33', 2.4)}{s('M44 55Q50 60 56 55', '#B43A4A', 2.8)}{blush(36, 50, 3.4)}{blush(64, 50, 3.4)}</>}
      {act && <>{brow('M33 29L47 33', 3)}{brow('M53 28Q61 24 68 30', 3)}{e(50, 57, 3, 3.6, '#8E2435')}</>}
      {act ? (
        <>
          {s('M76 74Q96 56 86 27', '#8E3B55', 10)}{c(85, 25, 6, SKIN)}{s('M83 22L77 13', SKIN, 4.6)}
          {puff(73, 9, 4.6, '#B9A9C4')}{c(66, 4, 1.6, '#B9A9C4')}{c(72, 18, 1.3, '#B9A9C4')}
          {s('M90 36Q94 24 88 14', WHITE, 2, 0.8)}
          {e(24, 88, 7, 5, SKIN, -15)}
        </>
      ) : (
        <>
          {e(23, 87, 8, 5.5, SKIN, -18)}{e(77, 87, 8, 5.5, SKIN, 18)}
          {s('M19 87V92M23.5 88V93M28 87V91M72 87V91M76.5 88V93M81 87V92', SKIN, 3.4)}
        </>
      )}
    </>
  );
}

const BRONZE = '#D9A441', BRONZE_D = '#A87625', BRONZE_DD = '#7A5418';
const wheel = (x: number, y: number, r: number): ReactNode => (
  <>
    {c(x, y, r, PALETTE.woodHi)}{c(x, y, r - 4, '#3A2418')}
    {s(`M${x} ${y - r + 3}V${y + r - 3}M${x - r + 3} ${y}H${x + r - 3}M${x - r * 0.6} ${y - r * 0.6}L${x + r * 0.6} ${y + r * 0.6}M${x + r * 0.6} ${y - r * 0.6}L${x - r * 0.6} ${y + r * 0.6}`, '#B9825A', 2.6)}
    {c(x, y, 4.4, PALETTE.gold)}{c(x - 1.2, y - 1.2, 1.4, WHITE)}
  </>
);

export function cannon(st: ExState): ReactNode {
  const act = st === 'act';
  const lid = st === 'back' ? 1 : st === 'fresh' ? 0.6 : 0.24;
  // a long barrel, thick at the breech, its flared mouth is the nose
  const barrel = (
    <g transform="rotate(-10 40 58)">
      {c(6, 58, 6.5, BRONZE_D)}
      {f('M9 46Q11 40 20 40L82 49V67L20 76Q11 76 9 70Z', BRONZE)}
      {f('M9 62V70Q11 76 20 76L82 67V60L20 67Z', BRONZE_D)}
      {s('M34 43V73M66 48V68', BRONZE_DD, 3)}
      {f('M78 48L94 37V79L78 68Z', BRONZE)}{f('M78 62L94 71V79L78 68Z', BRONZE_D)}
      {e(94, 58, 5.4, 21, '#E2785C')}{e(94.6, 59, 2.8, 13, '#3A1C12')}{s('M81 49L89 43', '#F5D58A', 2.6)}
      {st !== 'back' && f('M86 77Q81 86 86 87Q91 86 86 77Z', '#A6D5E4')}
      {/* the scarf */}
      {f('M17 39L29 40Q33 57 29 76L17 77Q13 58 17 39Z', '#3F7F8C')}
      {s('M17 49Q23 52 30 50M17 63Q23 66 30 63', WHITE, 2.8)}
      {f('M18 73L6 92L19 96L29 75Z', '#3F7F8C')}{s('M13 83L24 87', WHITE, 2.6)}{s('M7 93L6 97M12 95L11 99M17 96V100', '#3F7F8C', 2)}
      {/* eyes on top */}
      {c(45, 39, 11, BRONZE)}{c(66, 40, 10, BRONZE)}
      {act ? (
        <>{s('M39 33L49 39L39 44', INK, 3.4)}{s('M72 35L62 41L72 46', INK, 3.4)}</>
      ) : (
        <>
          {eye(45, 38, 9.6, { dx: 2.6, lid, skin: BRONZE_D, p: 0.56 })}{eye(66, 39, 8.8, { dx: 2.2, lid, skin: BRONZE_D, p: 0.56 })}
          {st === 'awake' && <>{c(49, 42, 1.7, '#fff')}{c(69.5, 42.5, 1.5, '#fff')}{f('M34 42Q30 50 34.5 51Q39 50 35 42Z', '#A6D5E4')}</>}
        </>
      )}
      {st === 'awake' && <>{brow('M34 28Q44 25 52 18', 3.6)}{brow('M60 20Q67 28 77 30', 3.6)}{s('M46 59Q51 55 56 59Q61 63 67 57', INK, 2.8)}</>}
      {st === 'fresh' && <>{brow('M36 27Q44 23 53 25', 3)}{brow('M59 25Q66 23 75 28', 3)}{yawn(55, 61, 8, 7)}</>}
      {st === 'back' && <>{brow('M37 28Q45 23 54 27', 3)}{brow('M59 28Q66 24 75 29', 3)}{s('M47 58Q56 66 65 57', INK, 2.8)}{blush(43, 54)}{blush(70, 54)}</>}
      {act && <>{brow('M35 24L53 29', 3.6)}{brow('M60 30L76 25', 3.6)}{yawn(55, 60, 8, 6)}</>}
    </g>
  );
  return (
    <>
      {f('M34 70L6 87L10 91L46 78Z', PALETTE.wood)}
      {act ? <g transform="translate(-8 1) rotate(-6 40 70)">{barrel}</g> : barrel}
      {wheel(52, 74, 17)}
      {act && (
        <>
          {puff(86, 46, 10, '#4A3F48')}{puff(91, 26, 7, '#7A6A80')}{puff(89, 66, 6, '#7A6A80')}{c(97, 13, 2.6, '#4A3F48')}{c(75, 80, 2.4, '#4A3F48')}
          {s('M73 16L76 8M84 11L89 5M93 80L98 87', WHITE, 2.6)}
          {s('M2 34H10M1 44H8', WHITE, 2.4, 0.8)}
        </>
      )}
    </>
  );
}

const CLAY = '#E8C27E', CLAY_D = '#C59A55', PAINT = '#8E2F22';
export function jug(st: ExState): ReactNode {
  const act = st === 'act';
  const lid = st === 'back' ? 1 : st === 'fresh' ? 0.6 : 0.18;
  const pot = (
    <>
      {s('M66 24Q92 24 80 48', CLAY_D, 7)}
      {f('M36 14H64L60 30Q82 37 81 54Q80 66 72 74L65 68L59 77L50 69L42 77L35 68L28 74Q20 66 19 54Q18 37 40 30Z', CLAY)}
      {f('M58 30Q82 37 81 54Q80 66 72 74L65 68Q73 62 72 52Q72 39 56 30L60 16L64 14Z', CLAY_D)}
      {/* painted band */}
      {e(50, 71.5, 13, 3, '#4A2418')}
      {s('M20 58Q50 68 80 58', PAINT, 3)}
      {s('M24 63L30 68L36 64L42 69L49 65L55 69L61 64L67 67L74 61', '#3F7F8C', 2.2)}
      {s('M61 17L57 25L62 29L57 37', '#7A5A30', 1.8)}
      {/* the neck is the mouth */}
      {e(50, 14, 16, st === 'fresh' || act ? 10 : 8.5, CLAY)}
      {e(50, 14.5, st === 'back' ? 8 : 10, st === 'back' ? 2.2 : st === 'fresh' || act ? 7.4 : 5.6, '#2A120E')}
      {s('M37 11Q42 5 52 5.5', '#FAE2AE', 2.4)}
      {eye(39, 44, 9, { dy: st === 'awake' ? 2.6 : 0, lid, skin: CLAY_D })}{eye(61, 44, 9, { dy: st === 'awake' ? 2.6 : 0, lid, skin: CLAY_D })}
      {st === 'awake' && <>{brow('M28 37Q37 35 46 29', 3.4)}{brow('M54 29Q63 35 72 37', 3.4)}{f('M33 54Q30 60 33.5 61Q37 60 33 54Z', '#A6D5E4')}</>}
      {st === 'fresh' && <>{brow('M31 33Q39 31 46 33', 3)}{brow('M54 33Q61 31 69 33', 3)}</>}
      {st === 'back' && <>{brow('M31 34Q39 30 46 34', 3)}{brow('M54 34Q61 30 69 34', 3)}{blush(29, 53)}{blush(71, 53)}</>}
      {act && <>{brow('M30 31L47 35', 3.4)}{brow('M53 35L70 31', 3.4)}</>}
    </>
  );
  return (
    <>
      {e(50, 89, 17, 3, PALETTE.night, 0, 0.35)}
      {f('M20 90L27 82L33 90Z', CLAY_D)}{f('M66 90L74 85L79 90Z', CLAY)}
      {/* the hum that holds it up */}
      {st !== 'back' && s('M36 80Q50 87 64 80M41 85Q50 90 59 85', PALETTE.messHi, 2.4)}
      {act ? <g transform="translate(-9 -5)">{pot}</g> : <g transform={st === 'back' ? 'translate(0 9)' : 'translate(0 -2)'}>{pot}</g>}
      {st === 'fresh' && <>{spark(78, 8, 4, PALETTE.messHi)}</>}
      {act && (
        <>
          {s('M7 36Q1 48 7 60M13 41Q9 48 13 55M22 78Q18 84 24 89', PALETTE.messHi, 2.8)}
          {s('M20 8Q15 14 18 21M26 3Q33 -1 39 0', PALETTE.messHi, 2.4)}
          {/* the jar next door rattles */}
          {f('M76 72H96L98 90H74Z', '#4F86C6')}{s('M76 80H96', WHITE, 2.4)}
          <g transform="rotate(16 86 62)">{box(74, 61, 24, 6, 3, '#6FA3DD')}{c(86, 59, 3.4, PALETTE.gold)}</g>
          {s('M72 58L68 54M99 72L100 66M78 52V47', WHITE, 2)}
        </>
      )}
    </>
  );
}
