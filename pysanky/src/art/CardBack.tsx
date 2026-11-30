// The back of a pysanka card: linen, an embroidered rhombus, the tier as a Roman numeral (docs/PLAN.md 10.3).
import type { Tier } from '../shared/types.ts';
import { INK, LINEN, LINEN_2, LINEN_LINE, THREAD_RED } from './palette.ts';

const ROMAN: Record<Tier, string> = { 1: 'I', 2: 'II', 3: 'III' };

export function CardBack({ tier, w, h, className, label }: { tier: Tier; w: number; h: number; className?: string; label?: string }) {
  const cx = w / 2; const cy = h / 2 - Math.min(6, h * 0.06);
  const r = Math.min(w, h) * 0.3;
  const stitches: number[][] = [];
  for (let x = 6; x < w - 4; x += 5) stitches.push([x, 4], [x, h - 4]);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <rect x={0.5} y={0.5} width={w - 1} height={h - 1} rx={7} fill={LINEN} stroke={LINEN_LINE} />
      <rect x={3.5} y={3.5} width={w - 7} height={h - 7} rx={5} fill="none" stroke={THREAD_RED} strokeWidth={1} strokeDasharray="2.4 2" />
      {stitches.map(([x, y], i) => <path key={i} d={`M${x - 1.2} ${y - 1.2} l2.4 2.4 M${x + 1.2} ${y - 1.2} l-2.4 2.4`} stroke={INK} strokeWidth={0.8} opacity={0.55} />)}
      <polygon points={`${cx},${cy - r} ${cx + r * 0.78},${cy} ${cx},${cy + r} ${cx - r * 0.78},${cy}`} fill={THREAD_RED} stroke={INK} strokeWidth={1.6} />
      <polygon points={`${cx},${cy - r * 0.62} ${cx + r * 0.48},${cy} ${cx},${cy + r * 0.62} ${cx - r * 0.48},${cy}`} fill={LINEN_2} stroke={INK} strokeWidth={1} />
      <polygon points={`${cx},${cy - r * 0.26} ${cx + r * 0.2},${cy} ${cx},${cy + r * 0.26} ${cx - r * 0.2},${cy}`} fill={INK} />
      <text x={cx} y={h - Math.max(9, h * 0.13)} textAnchor="middle" dominantBaseline="central" fontFamily="'Yeseva One', serif" fontSize={Math.max(12, Math.min(18, h * 0.19))} fill={INK}>{ROMAN[tier]}</text>
    </svg>
  );
}
