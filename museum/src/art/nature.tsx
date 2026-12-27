// The exhibits of Природа. Every figure lives in a 100x100 box and stands at y = 90.
import type { ReactNode } from 'react';
import { PALETTE } from '../content/look.ts';
import type { ExState } from './types.ts';
import { blush, box, brow, c, e, eye, f, g, INK, puff, s, WHITE, yawn } from './kit.tsx';

export function boar(st: ExState): ReactNode {
  const skin = '#94603F', dark = '#3F271A', mid = '#74482F';
  const lidL = st === 'back' ? 1 : st === 'fresh' ? 0.56 : st === 'act' ? 0.45 : 0.4;
  const lidR = st === 'back' ? 1 : st === 'fresh' ? 0.56 : st === 'act' ? 0.45 : 0.05;
  return (
    <>
      {/* ears: one up, one flopped */}
      {f('M27 34L5 13Q24 9 40 22Z', skin)}{f('M25 28L13 18Q23 17 31 23Z', '#C58B6A')}
      {f('M72 28Q92 16 97 24Q99 38 88 48Q86 36 76 38Z', mid)}
      {f('M32 27L29 9L39 17L42 2L51 15L60 3L61 17L73 10L69 30Z', dark)}
      {f('M50 19C76 19 90 38 90 60C90 82 72 90 50 90C28 90 10 82 10 60C10 38 24 19 50 19Z', skin)}
      {f('M62 21C80 27 90 42 90 60C90 82 72 90 50 90C66 84 80 74 80 56C80 40 74 28 62 21Z', mid)}
      {box(24, 85, 14, 7, 3, dark)}{box(62, 85, 14, 7, 3, dark)}
      {/* the moth-eaten patch, sewn with crosses */}
      {f('M12 55L27 51L31 68L17 74Z', '#C49A62')}
      {s('M13 52L18 58M18 52L13 58M25 49L30 54M30 49L25 54M14 70L19 76M19 70L14 76M29 65L34 70M34 65L29 70', dark, 1.7)}
      {e(52, 66, 21, 15, '#D49A78')}{f('M32 70Q52 86 72 68Q68 82 52 81Q36 81 32 70Z', '#B57A5C')}
      {e(45, 64, 3.4, 4.6, dark, -10)}{e(59, 64, 3.4, 4.6, dark, 10)}
      {f('M33 74Q21 73 22 56Q27 66 38 67Z', WHITE)}
      {f('M70 73Q80 71 80 61Q75 66 67 66Z', WHITE)}
      {eye(35, 41, 10, { dx: 3.6, dy: 0.5, lid: lidL, skin })}
      {eye(65, 41, 10, { dx: 3.6, dy: 0.5, lid: lidR, skin })}
      {st === 'awake' && <>{brow('M22 32L46 35', 4.6)}{brow('M54 24Q65 13 79 24', 4.6)}{s('M39 85Q52 86 67 76M65 74L70 79', INK, 2.8)}</>}
      {st === 'fresh' && <>{brow('M24 31Q34 28 45 31')}{brow('M55 31Q66 28 76 31')}{yawn(51, 82, 8, 7)}</>}
      {st === 'back' && <>{brow('M25 31Q34 26 44 30')}{brow('M56 30Q66 26 75 31')}{s('M41 83Q51 89 62 83', INK, 2.8)}{blush(23, 50)}{blush(78, 50)}</>}
      {st === 'act' && <>
        {brow('M22 28L47 37', 4.6)}{brow('M53 37L78 28', 4.6)}{s('M40 85Q52 80 64 85', INK, 2.8)}
        {puff(27, 73, 7, WHITE, 0.92)}{puff(76, 72, 7, WHITE, 0.92)}
        {s('M16 56L2 45M15 62L1 62M18 66L7 76M17 52L12 37', '#F2D36B', 2.6)}
      </>}
    </>
  );
}

const SPIKES = (cx: number, cy: number, rx: number, ry: number, n: number, depth: number, from = 152, to = 388): string => {
  let d = '';
  for (let i = 0; i <= n * 2; i++) {
    const a = ((from + ((to - from) * i) / (n * 2)) * Math.PI) / 180;
    const k = i % 2 ? 1 : 1 - depth;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rx * k).toFixed(1)} ${(cy + Math.sin(a) * ry * k).toFixed(1)}`;
  }
  return `${d}Q${cx} ${cy + ry * 0.95} ${(cx + Math.cos((from * Math.PI) / 180) * rx * (1 - depth)).toFixed(1)} ${(cy + Math.sin((from * Math.PI) / 180) * ry * (1 - depth)).toFixed(1)}Z`;
};

const apple = (x: number, y: number): ReactNode => (
  <>
    {f(`M${x} ${y - 5}C${x + 12} ${y - 11} ${x + 13} ${y + 10} ${x} ${y + 9}C${x - 13} ${y + 10} ${x - 12} ${y - 11} ${x} ${y - 5}Z`, '#D5462F')}
    {e(x - 4, y - 1, 2.4, 3.4, '#F08A6C', 30)}
    {s(`M${x} ${y - 5}Q${x} ${y - 10} ${x + 3} ${y - 12}`, '#5B3A29', 2)}
    {f(`M${x + 1} ${y - 9}Q${x + 8} ${y - 15} ${x + 12} ${y - 9}Q${x + 6} ${y - 5} ${x + 1} ${y - 9}Z`, '#A9C98A')}
  </>
);

export function hedgehog(st: ExState): ReactNode {
  const face = '#E3BD97';
  const lid = st === 'back' || st === 'act' ? 1 : st === 'fresh' ? 0.58 : 0.3;
  const body = (
    <>
      {f(SPIKES(50, 57, 45, 43, 15, 0.19, 148, 392), '#A0785A')}
      {f(SPIKES(52, 61, 36, 34, 12, 0.18), '#6E4C37')}
      {e(34, 89, 9, 4.5, '#8A5A3C')}{e(66, 89, 9, 4.5, '#8A5A3C')}
      {f('M50 40C68 40 80 56 79 68C78 84 64 90 50 90C36 90 22 84 21 68C20 56 32 40 50 40Z', face)}
      {f('M50 41L57 49L64 42L66 52C58 48 42 48 34 52L36 42L43 49Z', '#6E4C37')}
      {e(50, 73, 14, 9, '#F3D9BC')}
      {e(50, 68.5, 6.4, 5, INK)}{c(48, 66.8, 1.6, '#fff')}
    </>
  );
  // the collection on the spines
  const ticket = g('rotate(24 76 24)', box(64, 17, 24, 14, 1.5, PALETTE.lamp), s('M70 18V30', '#B5623C', 1.4), s('M74 22H84M74 26H81', PALETTE.brassLo, 1.6));
  const mitten = g('rotate(38 88 55)', f('M82 48Q82 40 89 40Q96 40 96 48V62H82V55Q76 54 76 49Q79 46 82 50Z', '#4F86C6'), box(81, 60, 16, 6, 2, WHITE), s('M84 49L87 53L90 49L94 53', WHITE, 1.6));
  const label = g('', s('M14 45Q9 50 11 55', WHITE, 1), g('rotate(-14 12 64)', box(2, 55, 20, 17, 2, PALETTE.cream), c(12, 58.5, 1.6, PALETTE.brassLo), s('M6 63H18M6 67H15', INK, 1.5)));
  return (
    <>
      {st === 'act' ? <g transform="rotate(7 50 70)">{body}{ticket}{mitten}{label}</g> : <>{body}{ticket}{mitten}{label}</>}
      {st === 'act' ? (
        <>
          <g transform="rotate(-35 13 14)">{apple(13, 14)}</g>
          {s('M23 22L29 27M26 14L33 17M16 27L19 34M4 34Q0 46 4 58M94 72Q100 66 98 58M93 30Q99 36 99 42', WHITE, 2.2, 0.85)}
        </>
      ) : apple(24, 22)}
      {eye(38, 58, 9, { dx: st === 'awake' ? -2.6 : 0, dy: st === 'awake' ? -3 : 0, lid, skin: face })}
      {eye(62, 58, 9, { dx: st === 'awake' ? -2.6 : 0, dy: st === 'awake' ? -3 : 0, lid, skin: face })}
      {st === 'awake' && <>{brow('M28 48Q36 41 46 46', 3.4)}{brow('M54 46Q64 41 72 48', 3.4)}{s('M40 81Q50 87 62 79', INK, 2.6)}{blush(28, 71, 3.4)}{blush(72, 71, 3.4)}</>}
      {st === 'fresh' && <>{brow('M30 47Q37 45 45 47', 3)}{brow('M55 47Q63 45 70 47', 3)}{yawn(50, 82, 6.5, 6)}</>}
      {st === 'back' && <>{s('M42 80Q50 86 58 80', INK, 2.6)}{blush(28, 70)}{blush(72, 70)}</>}
      {st === 'act' && <>{brow('M28 50L45 46', 3.4)}{brow('M55 46L72 50', 3.4)}{s('M41 83L45 80L50 83L55 80L59 83', INK, 2.4)}</>}
      {/* paws full of treasure */}
      {st !== 'act' && <>{c(71, 83, 8, PALETTE.gold)}{c(71, 83, 5.4, '#D9A63C')}{c(69, 81.5, 1.3, INK)}{c(73, 81.5, 1.3, INK)}{c(69, 85, 1.3, INK)}{c(73, 85, 1.3, INK)}</>}
      {e(st === 'act' ? 22 : 27, 80, 7, 5, '#C9986F', -30)}{e(st === 'act' ? 78 : 66, st === 'act' ? 80 : 89, 7, 5, '#C9986F', 30)}
    </>
  );
}

const CARDI = '#C9542F', CARDI_D = '#9C3C20', FUR = '#A06B43', FUR_D = '#7C4F30', MUZZLE = '#D9AC7C';
const slipper = (x: number, y: number): ReactNode => (
  <>
    {f(`M${x - 14} ${y}Q${x - 15} ${y - 10} ${x - 2} ${y - 10}Q${x + 12} ${y - 10} ${x + 11} ${y}Z`, '#4F86C6')}
    {s(`M${x - 8} ${y - 9}V${y - 1}M${x - 1} ${y - 9}V${y - 1}M${x + 6} ${y - 8}V${y - 1}M${x - 13} ${y - 4}H${x + 10}`, '#A9CBEB', 1.3)}
    {c(x - 2, y - 11, 4.2, WHITE)}
  </>
);
const paw = (x: number, y: number): ReactNode => (
  <>
    {e(x, y - 4, 12, 7, FUR_D)}{e(x, y - 3, 6, 4, MUZZLE)}
    {c(x - 8, y - 9, 2.6, MUZZLE)}{c(x - 2.6, y - 11.4, 2.6, MUZZLE)}{c(x + 3.4, y - 11.4, 2.6, MUZZLE)}{c(x + 8.6, y - 8.6, 2.6, MUZZLE)}
  </>
);
const glasses = (x: number, y: number): ReactNode => (
  <>
    {f(`M${x - 17} ${y}H${x - 3}Q${x - 3} ${y + 8} ${x - 10} ${y + 8}Q${x - 17} ${y + 8} ${x - 17} ${y}Z`, '#CFE6EC', 0.75)}
    {f(`M${x + 3} ${y}H${x + 17}Q${x + 17} ${y + 8} ${x + 10} ${y + 8}Q${x + 3} ${y + 8} ${x + 3} ${y}Z`, '#CFE6EC', 0.75)}
    {s(`M${x - 17} ${y}H${x - 3}Q${x - 3} ${y + 8} ${x - 10} ${y + 8}Q${x - 17} ${y + 8} ${x - 17} ${y}ZM${x + 3} ${y}H${x + 17}Q${x + 17} ${y + 8} ${x + 10} ${y + 8}Q${x + 3} ${y + 8} ${x + 3} ${y}ZM${x - 3} ${y + 1}Q${x} ${y - 2} ${x + 3} ${y + 1}M${x - 17} ${y}L${x - 23} ${y - 5}M${x + 17} ${y}L${x + 23} ${y - 5}`, PALETTE.gold, 1.8)}
  </>
);

function bearHead(st: ExState): ReactNode {
  const lid = st === 'back' ? 1 : st === 'fresh' ? 0.62 : st === 'act' ? 0.15 : 0.45;
  const look = st === 'awake' ? { dx: 2.6, dy: 4 } : st === 'act' ? { dx: -2, dy: 4 } : {};
  return (
    <>
      {c(29, 10, 9.5, FUR)}{c(29, 10, 4.6, MUZZLE)}{c(71, 10, 9.5, FUR_D)}{c(71, 10, 4.6, MUZZLE)}
      {f('M50 3C68 3 77 16 76 28C76 46 66 54 50 54C34 54 24 46 24 28C23 16 32 3 50 3Z', FUR)}
      {f('M62 6C72 12 77 20 76 28C76 46 66 54 50 54C64 49 69 40 69 28C69 18 66 10 62 6Z', FUR_D)}
      {e(50, 40, 14, 11, MUZZLE)}{e(50, 34, 6, 4.6, INK)}{c(48, 32.6, 1.4, '#fff')}
      {eye(39, 22, 8.2, { ...look, lid, skin: FUR_D })}{eye(61, 22, 8.2, { ...look, lid, skin: FUR_D })}
      {st === 'awake' && <>{brow('M29 14Q37 12 46 8', 3.4)}{brow('M54 8Q63 12 71 14', 3.4)}{s('M32 33Q38 36 43 33M57 33Q62 36 68 33', FUR_D, 1.6)}{s('M45 47H56', INK, 2.4)}{glasses(50, 35)}</>}
      {st === 'fresh' && <>{brow('M31 11Q39 9 46 11', 3)}{brow('M54 11Q61 9 69 11', 3)}{yawn(50, 47, 7.5, 6.5)}<g transform="rotate(-9 50 36)">{glasses(50, 33)}</g></>}
      {st === 'back' && <>{brow('M31 12Q39 8 46 12', 3)}{brow('M54 12Q61 8 69 12', 3)}{s('M43 46Q50 51 57 46', INK, 2.4)}{glasses(50, 35)}{blush(31, 32)}{blush(69, 32)}</>}
      {st === 'act' && <>{brow('M29 12Q37 6 46 11', 3.4)}{brow('M54 11Q63 6 71 12', 3.4)}{e(50, 48, 3.5, 3, INK)}{glasses(50, 37)}</>}
    </>
  );
}

export function bear(st: ExState): ReactNode {
  if (st === 'act') {
    // bent over, rump in the air, searching under the plinth
    return (
      <>
        {slipper(78, 91)}
        {f('M62 60L92 64L88 86L66 86Z', FUR_D)}
        {f('M30 66C30 32 66 20 84 36C100 52 92 76 74 76L40 80Z', CARDI)}
        {f('M84 36C100 52 92 76 74 76L60 77C82 70 92 56 84 36Z', CARDI_D)}
        {s('M48 34Q42 52 48 74', WHITE, 3)}{c(48, 46, 2.6, PALETTE.gold)}{c(47, 60, 2.6, PALETTE.gold)}
        {c(92, 40, 6, FUR)}
        {paw(62, 92)}
        <g transform="translate(-9 36) rotate(-20 40 30) scale(.9)">{bearHead(st)}</g>
        {s('M54 70Q66 82 58 96', CARDI, 13)}{e(58, 96, 8, 5.5, FUR_D)}
        {s('M6 40Q2 50 4 58M14 34Q11 37 10 40', WHITE, 2, 0.8)}
      </>
    );
  }
  return (
    <>
      {box(29, 72, 18, 17, 6, FUR)}{box(53, 72, 18, 17, 6, FUR_D)}
      {f('M27 52C32 44 68 44 73 52C81 62 80 76 76 81Q50 87 24 81C20 76 19 62 27 52Z', CARDI)}
      {f('M66 46C76 52 81 68 76 81L62 84C71 72 73 58 66 46Z', CARDI_D)}
      {f('M39 48L50 66L61 48Z', FUR)}
      {s('M38 47L50 68L61 47M50 68V84', WHITE, 3.4)}{s('M25 79Q50 87 75 79', WHITE, 3.4)}
      {c(55, 71, 2.4, PALETTE.gold)}{c(55, 79, 2.4, PALETTE.gold)}{s('M29 72H41M59 72H70', CARDI_D, 2)}
      {/* arms: one paw on the sore back, one hanging */}
      {s('M29 54Q8 60 20 74', CARDI, 12)}{e(22, 74, 6.5, 6, FUR)}
      {s(st === 'fresh' ? 'M72 54Q94 46 90 28' : 'M71 54Q86 62 84 74', CARDI_D, 12)}{st === 'fresh' ? e(90, 27, 7, 7, FUR) : e(84, 76, 6.5, 7, FUR_D)}
      {slipper(34, 92)}{g('translate(68 92) scale(1.15) translate(-68 -92)', paw(68, 92))}
      {st === 'awake' ? <g transform="rotate(7 50 46)">{bearHead(st)}</g> : bearHead(st)}
    </>
  );
}

const OWL = '#B08763', OWL_D = '#85603F';
export function owl(st: ExState): ReactNode {
  const lid = st === 'back' ? 1 : st === 'fresh' ? 0.68 : st === 'act' ? 0.3 : 0.52;
  const look = st === 'act' ? { dx: -3.5, dy: 3.5 } : st === 'awake' ? { dx: 1, dy: 2 } : {};
  const stick = (d: string, tx: number, ty: number): ReactNode => <>{s(d, '#E8CFA0', 3.6)}{c(tx, ty, 3.6, '#E0462F')}</>;
  return (
    <>
      {f('M42 88Q44 96 50 90Q56 96 58 88Z', OWL_D)}
      {f('M25 34L17 12L38 24Z', OWL_D)}{f('M75 34L83 12L62 24Z', OWL_D)}
      {f('M50 18C74 18 82 38 82 56C82 76 68 86 50 86C32 86 18 76 18 56C18 38 26 18 50 18Z', OWL)}
      {f('M66 22C78 30 82 42 82 56C82 76 68 86 50 86C66 80 74 68 74 52C74 40 72 30 66 22Z', OWL_D)}
      {e(50, 70, 19, 15, PALETTE.creamLo)}
      {s('M40 66L43 69L46 66M51 66L54 69L57 66M45 74L48 77L51 74M35 74L38 77L41 74M57 74L60 77L63 74', OWL_D, 1.7)}
      {s('M8 87Q50 84 93 89', '#6B4430', 7)}{s('M14 86L6 79M84 87L90 80', '#6B4430', 3.4)}
      {e(6, 76, 6, 3.4, '#A9C98A', 40)}{e(93, 78, 5, 3, '#A9C98A', -35)}
      {s('M38 83V89M43 83V90M57 83V90M62 83V89', PALETTE.gold, 3.2)}
      {c(36, 44, 17, PALETTE.cream)}{c(64, 44, 17, PALETTE.cream)}
      {eye(36, 43, 11.5, { ...look, lid, skin: '#C9A078', p: 0.5 })}{eye(64, 43, 11.5, { ...look, lid, skin: '#C9A078', p: 0.5 })}
      {st === 'awake' && <>{brow('M24 33Q33 24 46 29', 3.4)}{brow('M54 29Q67 24 76 33', 3.4)}</>}
      {st === 'fresh' && <>{brow('M26 31Q35 29 45 32', 3)}{brow('M55 32Q65 29 74 31', 3)}</>}
      {st === 'back' && <>{brow('M26 32Q35 27 45 31', 3)}{brow('M55 31Q65 27 74 32', 3)}{blush(27, 55)}{blush(73, 55)}</>}
      {st === 'act' && <>{brow('M24 27L46 35', 3.6)}{brow('M54 35L76 27', 3.6)}</>}
      {/* the beak, held high */}
      {st === 'fresh'
        ? <>{f('M42 55L50 46L58 55Z', PALETTE.gold)}{yawn(50, 60, 6, 5)}{f('M45 64L50 69L55 64Z', '#D9962E')}</>
        : <>{f('M43 59Q48 52 55 45Q58 55 57 59Z', PALETTE.gold)}{f('M43 59H57Q52 64 46 62Z', '#D9962E')}</>}
      {/* the cap with its tassel */}
      {f('M32 19Q50 14 68 19V26Q50 22 32 26Z', '#2E3A5C')}
      {f('M19 17L50 5L82 17L50 27Z', '#46578A')}{f('M19 17L50 27L82 17V19.5L50 30L19 19.5Z', '#2E3A5C')}
      {s('M50 16Q70 14 76 20V32', PALETTE.gold, 1.8)}{f('M73 31H79L81 41H71Z', PALETTE.gold)}{c(50, 16, 2.4, PALETTE.gold)}
      {st === 'act' ? (
        <>
          <g transform="rotate(-12 14 68)">
            {box(2, 55, 23, 30, 3, PALETTE.cream)}{s('M7 62L20 78M20 62L7 78', '#E0462F', 4)}
          </g>
          {stick('M66 74L24 64', 24, 64)}
          {f('M76 50Q84 66 70 78Q58 82 56 74Q70 72 68 54Z', OWL_D)}
          {s('M28 54L32 49M32 61L38 59', WHITE, 2)}
        </>
      ) : (
        <>
          {stick('M66 80L95 35', 95, 35)}
          {f('M78 50Q92 68 78 82Q68 86 66 78Q76 68 70 56Z', OWL_D)}
          {s('M77 66Q80 72 74 78', OWL, 2)}
        </>
      )}
      {f('M23 50Q10 66 24 80Q30 72 30 60Z', OWL_D)}
    </>
  );
}

const PIKE = '#9DB552', PIKE_D = '#6F8A36', FIN = '#E07B39', FIN_D = '#B2561F', SPOT = '#E9E6B0';
export function pike(st: ExState): ReactNode {
  const lid = st === 'back' ? 1 : st === 'fresh' ? 0.6 : 0;
  const act = st === 'act';
  const up = st === 'awake' || act;
  // the fins are the arms: «this big»
  const left = act
    ? 'M30 52Q16 42 9 24L1 24L5 16L1 6L11 10L15 1L19 12L27 9L22 20Q28 34 42 44Z'
    : up ? 'M30 54Q18 46 13 30L4 30L9 23L5 14L14 17L18 8L22 19L30 17L25 27Q31 38 43 46Z' : 'M34 60Q20 56 12 62L3 58L8 66L3 74L13 72L18 79L22 70Q32 70 44 66Z';
  const right = act
    ? 'M80 46Q88 34 88 20L81 17L87 12L84 2L92 8L98 2L97 12L100 17L96 21Q98 38 92 54Z'
    : up ? 'M80 46Q87 36 87 25L81 23L87 18L85 9L92 14L98 9L97 19L100 23L96 27Q97 40 92 54Z' : 'M60 66Q70 74 72 84L66 88L75 88L78 96L83 87L92 89L87 80Q84 68 74 60Z';
  const rays = act ? 'M26 40L8 14M26 36L18 9M89 40L94 9M87 34L88 9' : up ? 'M27 42L11 20M29 40L20 14M89 40L94 16M88 34L89 15' : '';
  return (
    <>
      {/* the oval board it is mounted on */}
      {e(48, 62, 46, 30, PALETTE.woodHi)}{e(48, 62, 41, 25, PALETTE.wood)}
      {c(48, 35.5, 2.2, PALETTE.gold)}{c(48, 89, 2.2, PALETTE.gold)}
      {f(left, FIN)}{f(right, FIN)}{rays && s(rays, FIN_D, 1.6)}
      {/* tail */}
      {f('M22 62L2 42Q9 62 2 84L23 68Z', FIN)}{s('M19 62L6 50M19 65L6 76', FIN_D, 1.6)}
      {/* a long body with a long snout */}
      {f('M18 62C28 50 40 42 58 40C74 38 82 46 99 50Q101 53 98 56L96 66Q90 76 72 79C50 82 32 74 18 68Z', PIKE)}
      {f('M18 68C32 74 50 82 72 79Q90 76 96 66L97 62Q86 74 66 73C46 74 30 68 18 64Z', PIKE_D)}
      {e(36, 61, 4, 2.2, SPOT, -18)}{e(31, 67, 2.6, 1.6, SPOT)}{e(46, 56, 4, 2.2, SPOT, -14)}{e(44, 69, 3.6, 2, SPOT, 10)}{e(55, 66, 2.6, 1.6, SPOT)}
      {s('M52 48Q60 60 52 74', PIKE_D, 2.2)}
      {eye(54, 36, 11, { dx: act ? 0 : 2, lid, skin: PIKE_D, p: 0.48 })}{eye(73.5, 39, 9.5, { dx: act ? 0 : 1.7, lid, skin: PIKE_D, p: 0.48 })}
      {st === 'awake' && <>{brow('M41 24Q50 18 61 24', 3.2)}{brow('M68 27Q76 24 84 32', 3.2)}</>}
      {act && <>{brow('M41 21Q50 13 61 20', 3.4)}{brow('M68 24Q76 20 84 28', 3.4)}{s('M34 10L37 16M50 6V12M62 7L59 13', WHITE, 2.4)}</>}
      {st === 'back' && <>{blush(58, 52, 3.4)}</>}
      {c(94, 50.5, 1.2, INK)}
      {up && (
        <>
          {f('M62 56Q80 62 98 56Q94 74 80 74Q66 72 62 56Z', INK)}
          {e(80, 70, 9, 3.4, '#C8605A')}
          {f('M64 57L67 63L71 59L74 65L78 61L82 67L85 61L89 65L92 59L96 62L97 57Q80 63 64 57Z', WHITE)}
          {f('M70 70L73 66L76 72ZM84 72L87 66L90 70Z', WHITE)}
        </>
      )}
      {st === 'fresh' && <>{yawn(82, 65, 11, 9)}{f('M74 58L77 63L80 58L83 63L86 58L89 62L91 59Q82 55 74 58Z', WHITE)}</>}
      {st === 'back' && <>{s('M66 61Q82 72 97 57', INK, 2.8)}{f('M74 66L76 71L79 67Z', WHITE)}{f('M86 66L89 70L90 64Z', WHITE)}</>}
    </>
  );
}
