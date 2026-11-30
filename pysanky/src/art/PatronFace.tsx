// The eight visitors as flat medallions (docs/PLAN.md 10.4). Four colours only: linen, ink, thread-red, gold.
import type { ReactNode } from 'react';
import { GOLD, INK, LINEN, LINEN_2, THREAD_RED } from './palette.ts';

const S = { stroke: INK, strokeWidth: 2.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const face = (cx = 50, cy = 46, rx = 17, ry = 19) => <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={LINEN} {...S} />;
const eyes = (y = 45, gap = 7) => <><circle cx={50 - gap} cy={y} r={1.9} fill={INK} /><circle cx={50 + gap} cy={y} r={1.9} fill={INK} /></>;
const shoulders = (fill: string) => <path d="M12 100 C14 74 30 66 50 66 C70 66 86 74 88 100 Z" fill={fill} {...S} />;

const FIGURES: Record<string, () => ReactNode> = {
  panas: () => (
    <>
      {shoulders(GOLD)}
      {face()}
      <path d="M36 52 C38 66 62 66 64 52 C58 58 42 58 36 52 Z" fill={LINEN_2} {...S} strokeWidth={2} />
      {eyes()}
      <path d="M46 52 Q50 54 54 52" fill="none" {...S} strokeWidth={1.8} />
      <ellipse cx={50} cy={32} rx={36} ry={8} fill={GOLD} {...S} />
      <path d="M33 31 C33 12 67 12 67 31 Z" fill={GOLD} {...S} />
      <path d="M33 27 H67" stroke={THREAD_RED} strokeWidth={4} />
      <g transform="translate(77 70)">
        <ellipse rx={7} ry={5} fill={GOLD} {...S} strokeWidth={2} />
        <path d="M-2 -4.5 V4.5 M3 -4 V4" stroke={INK} strokeWidth={2} />
        <ellipse cx={-3} cy={-7} rx={4} ry={2.6} fill={LINEN} {...S} strokeWidth={1.4} transform="rotate(-25 -3 -7)" />
        <ellipse cx={3} cy={-8} rx={4} ry={2.6} fill={LINEN} {...S} strokeWidth={1.4} transform="rotate(20 3 -8)" />
      </g>
    </>
  ),
  odarka: () => (
    <>
      {shoulders(THREAD_RED)}
      <path d="M26 54 C20 20 80 20 74 54 C70 64 30 64 26 54 Z" fill={THREAD_RED} {...S} />
      <ellipse cx={50} cy={48} rx={15} ry={16} fill={LINEN} {...S} />
      <path d="M30 40 C40 34 60 34 70 40" fill="none" stroke={GOLD} strokeWidth={3} />
      {eyes(47, 6)}
      <path d="M45 56 Q50 59 55 56" fill="none" {...S} strokeWidth={1.8} />
      <path d="M72 62 L84 62 M78 62 V82 M70 70 H86 M70 70 L66 78 H74 Z M86 70 L82 78 H90 Z" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M66 78 H74 L70 70 Z M82 78 H90 L86 70 Z" fill={GOLD} stroke={INK} strokeWidth={1.4} />
    </>
  ),
  chubarka: () => (
    <>
      <path d="M20 100 C14 70 26 52 46 52 C60 40 72 50 80 54 C90 60 90 90 78 100 Z" fill={GOLD} {...S} />
      <path d="M36 74 C44 66 60 68 66 82 C56 86 42 84 36 74 Z" fill={LINEN} {...S} strokeWidth={2.2} />
      <circle cx={36} cy={44} r={14} fill={LINEN} {...S} />
      <path d="M30 32 C28 24 34 24 34 30 C34 22 42 22 40 30 C44 24 46 32 42 34 Z" fill={THREAD_RED} {...S} strokeWidth={2.2} />
      <path d="M22 46 L10 50 L22 54 Z" fill={GOLD} {...S} strokeWidth={2.2} />
      <path d="M24 56 C22 66 30 66 28 56 Z" fill={THREAD_RED} {...S} strokeWidth={2} />
      <circle cx={31} cy={42} r={2.2} fill={INK} />
      <path d="M62 52 C66 46 76 50 78 56" fill="none" stroke={INK} strokeWidth={2} />
    </>
  ),
  paraska: () => (
    <>
      {shoulders(INK)}
      <path d="M24 58 C16 20 84 20 76 58 L66 82 L34 82 Z" fill={THREAD_RED} {...S} />
      <ellipse cx={50} cy={50} rx={15} ry={17} fill={LINEN} {...S} />
      <path d="M42 80 L50 94 L58 80 Z" fill={THREAD_RED} {...S} strokeWidth={2.2} />
      <path d="M36 38 Q41 31 46 37 M54 37 Q59 31 64 38" fill="none" {...S} strokeWidth={2.2} />
      <circle cx={42} cy={47} r={1.9} fill={INK} /><circle cx={58} cy={47} r={1.9} fill={INK} />
      <ellipse cx={50} cy={60} rx={3} ry={3.6} fill={INK} />
      <path d="M44 53 Q50 51 56 53" fill="none" {...S} strokeWidth={1.6} />
    </>
  ),
  zenon: () => (
    <>
      {shoulders(INK)}
      <path d="M40 66 L50 78 L60 66 Z" fill={LINEN} {...S} strokeWidth={2} />
      {face()}
      {eyes(46, 7)}
      <circle cx={57} cy={46} r={6.5} fill="none" stroke={GOLD} strokeWidth={2.6} />
      <path d="M63 50 C68 58 66 66 70 72" fill="none" stroke={GOLD} strokeWidth={1.6} />
      <path d="M38 55 C42 50 47 54 50 54 C53 54 58 50 62 55 C58 60 52 58 50 58 C48 58 42 60 38 55 Z" fill={INK} stroke={INK} strokeWidth={1.4} />
      <ellipse cx={50} cy={31} rx={26} ry={5.5} fill={INK} {...S} />
      <path d="M34 30 C32 10 68 10 66 30 Z" fill={INK} {...S} />
      <path d="M35 25 H65" stroke={THREAD_RED} strokeWidth={3.6} />
    </>
  ),
  solomiya: () => (
    <>
      {shoulders(GOLD)}
      <path d="M32 50 C24 18 76 18 68 50 L72 68 C62 62 38 62 28 68 Z" fill={INK} {...S} />
      {face(50, 48, 16, 18)}
      <path d="M34 40 C44 34 58 34 66 40 C60 32 40 30 34 40 Z" fill={INK} />
      {eyes(48, 6)}
      <path d="M43 56 Q50 62 57 56" fill="none" {...S} strokeWidth={2} />
      <g transform="rotate(-14 78 50)">
        <rect x={68} y={30} width={20} height={34} rx={4} fill={INK} stroke={INK} strokeWidth={2} />
        <rect x={71} y={34} width={14} height={24} rx={1.5} fill={GOLD} />
        <circle cx={78} cy={61} r={1.4} fill={LINEN} /><circle cx={78} cy={32} r={1} fill={LINEN} />
      </g>
      <path d="M66 66 C72 66 72 60 70 58" fill="none" {...S} strokeWidth={2.2} />
    </>
  ),
  tymish: () => (
    <>
      {shoulders(INK)}
      <path d="M40 66 L50 80 L60 66 Z" fill={LINEN} {...S} strokeWidth={2} />
      {face()}
      <path d="M33 38 C36 28 64 28 67 38 C60 34 40 34 33 38 Z" fill={LINEN_2} {...S} strokeWidth={2} />
      {eyes(44, 7)}
      <path d="M34 55 C40 48 48 54 50 55 C52 54 60 48 66 55 C60 62 52 58 50 58 C48 58 40 62 34 55 Z" fill={INK} stroke={INK} strokeWidth={1.4} />
      <path d="M14 86 H70" stroke={THREAD_RED} strokeWidth={9} strokeLinecap="butt" />
      <path d="M62 86 L70 80 V92 Z" fill={THREAD_RED} />
      <g transform="translate(76 78) rotate(-30)" fill="none" stroke={GOLD} strokeWidth={3} strokeLinecap="round">
        <path d="M-12 0 L10 -2 M-12 0 L10 6" /><circle cx={-13} cy={-2} r={3.4} stroke={INK} strokeWidth={2} /><circle cx={-13} cy={4} r={3.4} stroke={INK} strokeWidth={2} />
      </g>
    </>
  ),
  jacqueline: () => (
    <>
      {shoulders(THREAD_RED)}
      {face(50, 50, 16, 18)}
      <path d="M32 38 C30 66 34 70 34 70 M68 38 C70 66 66 70 66 70" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
      <path d="M24 40 C20 18 60 8 78 28 C82 34 70 40 60 38 C50 36 34 42 24 40 Z" fill={THREAD_RED} {...S} />
      <circle cx={60} cy={14} r={3.4} fill={THREAD_RED} {...S} strokeWidth={2} />
      <path d="M33 47 H67" stroke={INK} strokeWidth={2.4} />
      <ellipse cx={42} cy={48} rx={8} ry={5.6} fill={INK} /><ellipse cx={58} cy={48} rx={8} ry={5.6} fill={INK} />
      <path d="M39 46 l3 -2 M55 46 l3 -2" stroke={GOLD} strokeWidth={1.6} strokeLinecap="round" />
      <path d="M42 59 Q50 66 58 59" fill={THREAD_RED} {...S} strokeWidth={2} />
    </>
  ),
};

export function PatronFace({ id, size = 40, className }: { id: string; size?: number; className?: string }) {
  const clip = `pf${id}${size}`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs><clipPath id={clip}><circle cx={50} cy={50} r={44} /></clipPath></defs>
      <circle cx={50} cy={50} r={47} fill={THREAD_RED} />
      <circle cx={50} cy={50} r={44} fill={LINEN_2} />
      <g clipPath={`url(#${clip})`}>{(FIGURES[id] ?? FIGURES.panas)()}</g>
      <circle cx={50} cy={50} r={44} fill="none" stroke={INK} strokeOpacity={0.5} strokeWidth={1.5} />
      <circle cx={50} cy={50} r={47} fill="none" stroke={INK} strokeOpacity={0.6} strokeWidth={1.5} />
    </svg>
  );
}
