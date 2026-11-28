// Gold-ink icons of the six magic faces (PLAN 1.3), drawn on a 100x100 tile for the midnight-blue die.
import type { MagicFace } from '../../shared/types';

const s = { stroke: 'var(--gold)', strokeWidth: 4.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
const f = { fill: 'var(--gold)', stroke: 'none' };

const SPARK = (x: number, y: number, r: number) => (
  <path d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`} {...f} />
);

const ICON: Record<MagicFace, () => JSX.Element> = {
  bridge: () => (
    <g {...s}>
      <path d="M10 44 H90" />
      <path d="M16 44 V58 A16 16 0 0 1 48 58 V44 M48 58 A16 16 0 0 1 80 58 V44" />
      <path d="M12 78 q6 -6 12 0 t12 0 t12 0 t12 0 t12 0" strokeWidth={3} opacity={0.8} />
    </g>
  ),
  tunnel: () => (
    <g {...s}>
      <path d="M16 82 V50 A34 34 0 0 1 84 50 V82 Z" />
      <path d="M34 82 V54 A16 16 0 0 1 66 54 V82" strokeWidth={3} />
      <path d="M38 82 L46 66 M62 82 L54 66" strokeWidth={3} opacity={0.8} />
    </g>
  ),
  wand: () => (
    <g>
      <path d="M22 80 L62 40" {...s} strokeWidth={6} />
      <path d="M62 40 L72 30" stroke="var(--parchment)" strokeWidth={6} strokeLinecap="round" />
      {SPARK(74, 26, 13)}
      {SPARK(36, 30, 6)}
      {SPARK(84, 58, 5)}
      {SPARK(52, 16, 4)}
    </g>
  ),
  owl: () => (
    <g {...s}>
      <path d="M26 30 L34 40 M74 30 L66 40" />
      <path d="M50 24 C28 24 24 44 26 60 C28 78 38 84 50 84 C62 84 72 78 74 60 C76 44 72 24 50 24 Z" />
      <circle cx={39} cy={46} r={9} /><circle cx={61} cy={46} r={9} />
      <circle cx={39} cy={46} r={3} {...f} /><circle cx={61} cy={46} r={3} {...f} />
      <path d="M46 56 L50 63 L54 56 Z" {...f} />
      <path d="M34 70 q5 5 10 0 M56 70 q5 5 10 0" strokeWidth={3} />
    </g>
  ),
  floo: () => (
    <g {...s}>
      <path d="M18 84 V50 A32 32 0 0 1 82 50 V84" />
      <path d="M50 78 C32 70 36 52 50 36 C52 50 70 56 62 72 C58 78 54 78 50 78 Z" {...f} />
      <path d="M50 72 C42 66 45 58 50 52 C51 58 58 61 55 68 Z" fill="var(--floo)" stroke="none" />
    </g>
  ),
  willow: () => (
    <g {...s}>
      <path d="M44 86 C40 70 46 62 44 50 M56 86 C58 70 54 62 56 50" />
      <path d="M50 34 C30 26 18 40 20 66 M50 34 C38 28 34 44 34 66 M50 34 C62 28 66 44 66 66 M50 34 C70 26 82 40 80 66" strokeWidth={3.6} />
      <circle cx={50} cy={32} r={8} {...f} />
    </g>
  ),
};

export function MagicIcon({ face, size = 40 }: { face: MagicFace; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="magic-icon">
      {ICON[face]()}
    </svg>
  );
}
