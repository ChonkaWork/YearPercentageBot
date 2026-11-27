import type { FC, ReactElement } from 'react';
import type { MotifId } from '../../../content/artIds';
import type { Palette } from './palettes';
import { f } from './rng';

/** Smooth closed path through points (quadratic midpoints). */
function smoothClosed(pts: Array<[number, number]>): string {
  const n = pts.length;
  const mid = (i: number) => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2];
  const m0 = mid(0);
  let d = `M${f(m0[0])} ${f(m0[1])}`;
  for (let i = 1; i <= n; i++) {
    const c = pts[i % n];
    const m = mid(i);
    d += ` Q${f(c[0])} ${f(c[1])} ${f(m[0])} ${f(m[1])}`;
  }
  return `${d} Z`;
}

/** url(#...) references to gradients defined once per illustration instance. */
export interface MotifGrads {
  /** Diagonal palette metal: light → mid → dark. */
  metal: string;
  /** Vertical palette metal. */
  metalV: string;
  /** Horizontal blade sheen: dark | light | mid | dark. */
  blade: string;
  /** Aged bone / porcelain. */
  bone: string;
  /** Crimson flesh / blood. */
  flesh: string;
  /** Flame body (bright base, fading tips). */
  fire: string;
  /** Radial white-hot core. */
  fireCore: string;
  /** Radial accent glow fading to transparent. */
  glow: string;
  /** Dark wood / leather. */
  wood: string;
  /** Palette cloth. */
  cloth: string;
  /** Weathered stone. */
  stone: string;
  /** Translucent glass. */
  glass: string;
  /** Radial glowing liquid. */
  liquid: string;
  /** Fixed warm gold. */
  gold: string;
  /** Near-black material with faint palette tint. */
  shadow: string;
}

export interface MotifProps {
  p: Palette;
  g: MotifGrads;
}

type Motif = FC<MotifProps>;

const ol = (p: Palette, w = 1.5) => ({ stroke: p.outline, strokeWidth: w, strokeLinejoin: 'round' as const });

// ---------------------------------------------------------------------------
// Reusable shapes
// ---------------------------------------------------------------------------

/** Vertical sword, tip at y≈4, pommel at y≈96. */
function SwordShape({ p, g, glowing = true }: MotifProps & { glowing?: boolean }) {
  return (
    <g>
      {glowing && <path d="M50 4 L56.5 15 L56.5 64 L43.5 64 L43.5 15 Z" fill="none" stroke={p.accent} strokeWidth={5} opacity={0.18} />}
      <path d="M50 4 L56.5 15 L56.5 64 L43.5 64 L43.5 15 Z" fill={g.blade} {...ol(p, 1.4)} />
      <path d="M50 10 L50 61" stroke={p.dark} strokeWidth={1.6} opacity={0.55} />
      <path d="M51.6 9 L55.2 15.5 L55.2 62" stroke={p.rim} strokeWidth={0.8} fill="none" opacity={0.75} />
      <path d="M27 65 Q29 60 35 62.5 L65 62.5 Q71 60 73 65 Q71 70 65 67.5 L35 67.5 Q29 70 27 65 Z" fill={g.metal} {...ol(p, 1.3)} />
      <circle cx={50} cy={65} r={3} fill={p.accent} {...ol(p, 0.8)} />
      <rect x={46.5} y={67.5} width={7} height={19} rx={1.5} fill={g.wood} {...ol(p, 1.2)} />
      <path d="M46.5 71 L53.5 73 M46.5 75 L53.5 77 M46.5 79 L53.5 81 M46.5 83 L53.5 85" stroke={p.outline} strokeWidth={0.8} opacity={0.7} />
      <circle cx={50} cy={91} r={5} fill={g.metal} {...ol(p, 1.3)} />
      <circle cx={48.5} cy={89.5} r={1.5} fill={p.rim} opacity={0.7} />
    </g>
  );
}

/** Skull, front view, roughly occupying 26..74 x 12..86. */
function SkullShape({ p, g }: MotifProps) {
  return (
    <g>
      <path d="M26 46 Q24 14 50 12 Q76 14 74 46 Q74 58 67 62 L66 70 Q60 74 50 74 Q40 74 34 70 L33 62 Q26 58 26 46 Z" fill={g.bone} {...ol(p, 1.6)} />
      <path d="M36 70 L36 79 Q50 88 64 79 L64 70 Q57 74 50 74 Q43 74 36 70 Z" fill={g.bone} {...ol(p, 1.4)} />
      <path d="M40.5 73 L40.5 81 M45 74.5 L45 83.5 M50 75 L50 84.5 M55 74.5 L55 83.5 M59.5 73 L59.5 81" stroke={p.outline} strokeWidth={1} />
      <path d="M58 62 Q66 58 70 48 Q72 40 70 30" stroke={p.outline} strokeWidth={6} opacity={0.12} fill="none" />
      <circle cx={40} cy={45} r={8} fill={g.glow} />
      <circle cx={60} cy={45} r={8} fill={g.glow} />
      <path d="M32 44 Q34 36 44 38 Q48 42 46 50 Q40 54 34 50 Q31 48 32 44 Z" fill={p.outline} />
      <path d="M68 44 Q66 36 56 38 Q52 42 54 50 Q60 54 66 50 Q69 48 68 44 Z" fill={p.outline} />
      <circle cx={40} cy={45} r={2.4} fill={p.accent} />
      <circle cx={60} cy={45} r={2.4} fill={p.accent} />
      <path d="M50 53 L46 61.5 Q50 63.5 54 61.5 Z" fill={p.outline} />
      <path d="M58 15 L54.5 23 L58.5 27.5 L55 34" stroke={p.outline} strokeWidth={1} fill="none" />
      <path d="M31 32 Q35 18 48 15.5" stroke={p.rim} strokeWidth={1.1} fill="none" opacity={0.6} strokeLinecap="round" />
    </g>
  );
}

/** Flame silhouette with layered cores, base near y=92. */
function FlameShape({ p, g }: MotifProps) {
  return (
    <g>
      <ellipse cx={50} cy={62} rx={36} ry={38} fill={g.glow} opacity={0.6} />
      <path d="M50 4 C56 18 71 26 74 44 C78 62 70 82 50 92 C30 82 22 64 26 48 C28 38 34 32 36 22 C40 30 42 35 46 38 C44 26 46 14 50 4 Z" fill={g.fire} />
      <path d="M70 30 C78 36 82 46 78 56 C76 48 72 42 68 38 Z" fill={g.fire} opacity={0.8} />
      <path d="M50 28 C56 37 64 45 64 59 C64 72 58 82 50 86 C42 82 36 72 36 60 C36 50 43 45 46 35 C48 41 50 43 52 45 C52 39 51 33 50 28 Z" fill={p.accent} opacity={0.88} />
      <path d="M50 50 C56 58 58 66 56 74 C54 81 46 81 44 74 C42 66 46 58 50 50 Z" fill={p.hot} />
    </g>
  );
}

/** Horizontal bone between x 14..86 at y=50. */
function BoneShape({ p, g }: MotifProps) {
  return (
    <g>
      <circle cx={18} cy={45} r={6.5} fill={g.bone} {...ol(p, 1.4)} />
      <circle cx={18} cy={55} r={6.5} fill={g.bone} {...ol(p, 1.4)} />
      <circle cx={82} cy={45} r={6.5} fill={g.bone} {...ol(p, 1.4)} />
      <circle cx={82} cy={55} r={6.5} fill={g.bone} {...ol(p, 1.4)} />
      <rect x={18} y={45.5} width={64} height={9} fill={g.bone} />
      <path d="M20 45.5 Q50 48 80 45.5 M20 54.5 Q50 52 80 54.5" stroke={p.outline} strokeWidth={1.4} fill="none" />
      <path d="M24 47.5 Q50 49.5 76 47.5" stroke={p.rim} strokeWidth={0.9} fill="none" opacity={0.6} />
    </g>
  );
}

/** Crown shape used by crown & broken crown. */
const CROWN_BODY = 'M18 78 L14 34 L26 50 L32 26 L42 46 L50 16 L58 46 L68 26 L74 50 L86 34 L82 78 Z';
const CROWN_BROKEN = 'M18 78 L14 34 L26 50 L32 26 L42 46 L50 16 L58 46 L63 37 L66 43 L70 35 L74 50 L79 46 L82 78 Z';

function CrownShape({ p, g, broken }: MotifProps & { broken?: boolean }) {
  return (
    <g>
      <path d={broken ? CROWN_BROKEN : CROWN_BODY} fill={g.metal} {...ol(p, 1.6)} />
      <path d="M16 36 L19 70 M33 30 L36 52 M50 20 L50 48" stroke={p.rim} strokeWidth={0.9} opacity={0.55} />
      <circle cx={14} cy={33} r={3.4} fill={g.metal} {...ol(p, 1)} />
      <circle cx={32} cy={25} r={3.4} fill={g.metal} {...ol(p, 1)} />
      {!broken && <circle cx={68} cy={25} r={3.4} fill={g.metal} {...ol(p, 1)} />}
      <circle cx={86} cy={33} r={3.4} fill={g.metal} {...ol(p, 1)} />
      <path d="M50 9 L54 15.5 L50 22 L46 15.5 Z" fill={p.accent} {...ol(p, 1)} />
      <path d="M18 66 Q50 72 82 66 L82 78 Q50 84 18 78 Z" fill={g.metalV} {...ol(p, 1.4)} />
      <ellipse cx={32} cy={73} rx={3.2} ry={2.6} fill={g.flesh} {...ol(p, 0.8)} />
      <ellipse cx={50} cy={75.5} rx={4} ry={3} fill={p.accent} {...ol(p, 0.8)} />
      <ellipse cx={68} cy={73} rx={3.2} ry={2.6} fill={g.flesh} {...ol(p, 0.8)} />
      <path d="M20 68.5 Q50 74 80 68.5" stroke={p.rim} strokeWidth={0.8} fill="none" opacity={0.6} />
    </g>
  );
}

/** Small flame for candles / lanterns, tip at (x, y), height h. */
function SmallFlame({ p, g, x, y, h }: MotifProps & { x: number; y: number; h: number }) {
  const w = h * 0.38;
  return (
    <g>
      <circle cx={x} cy={y + h * 0.65} r={h * 1.2} fill={g.glow} />
      <path d={`M${x} ${y} C${f(x + w * 0.6)} ${f(y + h * 0.35)} ${f(x + w)} ${f(y + h * 0.6)} ${f(x + w * 0.7)} ${f(y + h * 0.88)} C${f(x + w * 0.4)} ${f(y + h * 1.05)} ${f(x - w * 0.4)} ${f(y + h * 1.05)} ${f(x - w * 0.7)} ${f(y + h * 0.88)} C${f(x - w)} ${f(y + h * 0.6)} ${f(x - w * 0.6)} ${f(y + h * 0.35)} ${x} ${y} Z`} fill={g.fire} />
      <ellipse cx={x} cy={f(y + h * 0.78)} rx={f(w * 0.38)} ry={f(h * 0.2)} fill={p.hot} />
    </g>
  );
}

// ---------------------------------------------------------------------------
// Motifs
// ---------------------------------------------------------------------------

const Sword: Motif = (m) => (
  <g transform="rotate(38 50 50)">
    <SwordShape {...m} />
  </g>
);

const TwinSwords: Motif = (m) => (
  <g>
    <g transform="translate(50 50) rotate(40) scale(.9) translate(-50 -50)">
      <SwordShape {...m} glowing={false} />
    </g>
    <g transform="translate(50 50) rotate(-40) scale(.9) translate(-50 -50)">
      <SwordShape {...m} />
    </g>
  </g>
);

const Greatsword: Motif = ({ p, g }) => (
  <g transform="rotate(-14 50 50)">
    <path d="M50 1 L61 14 L61 60 L39 60 L39 14 Z" fill="none" stroke={p.accent} strokeWidth={7} opacity={0.16} />
    <path d="M50 1 L61 14 L61 60 L39 60 L39 14 Z" fill={g.blade} {...ol(p, 1.5)} />
    <rect x={48} y={14} width={4} height={44} fill={p.dark} opacity={0.5} />
    <path d="M46.6 20 l3.4 -3 l3.4 3 M46.6 29 h6.8 M47.5 36 l2.5 4.5 l2.5 -4.5 M46.6 46 l3.4 3 l3.4 -3 M48 52 v4 M52 52 v4" stroke={p.accent} strokeWidth={1.2} fill="none" strokeLinecap="round" />
    <path d="M52.5 5 L59.6 14.5 L59.6 58" stroke={p.rim} strokeWidth={0.9} fill="none" opacity={0.7} />
    <path d="M18 59 Q26 54 34 59 L66 59 Q74 54 82 59 L78 66 Q70 62 64 67 L36 67 Q30 62 22 66 Z" fill={g.metal} {...ol(p, 1.4)} />
    <path d="M50 58 L54.5 63 L50 68 L45.5 63 Z" fill={p.accent} {...ol(p, 0.9)} />
    <rect x={45.5} y={67} width={9} height={21} rx={2} fill={g.wood} {...ol(p, 1.3)} />
    <path d="M45.5 71 L54.5 74 M45.5 76 L54.5 79 M45.5 81 L54.5 84" stroke={p.outline} strokeWidth={0.9} opacity={0.7} />
    <path d="M43.5 93 L50 86.5 L56.5 93 L50 99.5 Z" fill={g.metal} {...ol(p, 1.3)} />
  </g>
);

const Shield: Motif = ({ p, g }) => (
  <g>
    <path d="M20 14 L80 14 Q83 14 83 18 L83 44 Q82 73 50 92 Q18 73 17 44 L17 18 Q17 14 20 14 Z" fill={g.metal} {...ol(p, 1.7)} />
    <path d="M25.5 20.5 L74.5 20.5 L74.5 44 Q73.5 66 50 83 Q26.5 66 25.5 44 Z" fill={g.cloth} {...ol(p, 1.2)} />
    <path d="M50 28 L50 72 M35 44 L65 44" stroke={p.accent} strokeWidth={9} opacity={0.22} strokeLinecap="round" />
    <path d="M50 28 L50 72 M35 44 L65 44" stroke={g.metal} strokeWidth={5} strokeLinecap="round" />
    <path d="M50 28 L50 72 M35 44 L65 44" stroke={p.outline} strokeWidth={5} strokeLinecap="round" opacity={0.25} />
    <path d="M50 30 L50 70 M37 44 L63 44" stroke={p.rim} strokeWidth={1.1} strokeLinecap="round" opacity={0.75} />
    <circle cx={50} cy={44} r={4} fill={p.accent} {...ol(p, 1)} />
    <path d="M19.5 44 L19.5 18.5 Q19.5 16.5 21.5 16.5 L78 16.5" stroke={p.rim} strokeWidth={1.1} fill="none" opacity={0.65} />
    <circle cx={22} cy={19} r={1.6} fill={p.light} />
    <circle cx={78} cy={19} r={1.6} fill={p.light} />
    <circle cx={20.5} cy={42} r={1.6} fill={p.light} />
    <circle cx={79.5} cy={42} r={1.6} fill={p.light} />
    <path d="M67 22 L61 34 L65 40 L59 51" stroke={p.outline} strokeWidth={1.2} fill="none" />
  </g>
);

const TowerShield: Motif = ({ p, g }) => (
  <g>
    <path d="M26 8 Q50 1 74 8 L76 84 Q50 97 24 84 Z" fill={g.metalV} {...ol(p, 1.7)} />
    <path d="M26 8 Q50 1 74 8 L76 84 Q50 97 24 84 Z" fill={g.metal} opacity={0.55} />
    <path d="M37.5 5 L37 91 M62.5 5 L63 91" stroke={p.dark} strokeWidth={3} opacity={0.55} />
    <path d="M39.5 6 L39 90 M64.5 6 L65 90" stroke={p.rim} strokeWidth={0.8} opacity={0.5} />
    <path d="M25.5 30 Q50 25 74.5 30 M25 66 Q50 61 75.5 66" stroke={p.outline} strokeWidth={4.5} fill="none" />
    <path d="M25.5 30 Q50 25 74.5 30 M25 66 Q50 61 75.5 66" stroke={g.metal} strokeWidth={2.6} fill="none" />
    <circle cx={50} cy={48} r={13} fill={g.glow} />
    <circle cx={50} cy={48} r={9.5} fill={g.metal} {...ol(p, 1.4)} />
    <circle cx={50} cy={48} r={4.5} fill={p.accent} {...ol(p, 0.8)} />
    <circle cx={48.5} cy={46.5} r={1.3} fill={p.hot} />
    {[14, 24, 72, 80].map((y) => (
      <g key={y}>
        <circle cx={30} cy={y} r={1.5} fill={p.light} />
        <circle cx={70} cy={y} r={1.5} fill={p.light} />
      </g>
    ))}
    <path d="M28 10 Q50 3.5 72 10" stroke={p.rim} strokeWidth={1.1} fill="none" opacity={0.6} />
  </g>
);

const Helm: Motif = ({ p, g }) => (
  <g>
    <path d="M50 12 Q66 -2 88 10 Q86 22 76 22 Q70 14 58 20 Z" fill={g.cloth} {...ol(p, 1.2)} />
    <path d="M60 15 Q72 8 84 12" stroke={p.rim} strokeWidth={0.8} fill="none" opacity={0.5} />
    <path d="M28 40 Q28 12 50 10 Q72 12 72 40 L73 74 Q62 85 50 85 Q38 85 27 74 Z" fill={g.metal} {...ol(p, 1.7)} />
    <path d="M50 11 L50 85" stroke={p.outline} strokeWidth={1.2} opacity={0.45} />
    <path d="M47.5 13 L47.5 40" stroke={p.rim} strokeWidth={1} opacity={0.55} />
    <path d="M30.5 40 Q31 16 48 13" stroke={p.rim} strokeWidth={1.1} fill="none" opacity={0.65} />
    <circle cx={40} cy={47} r={9} fill={g.glow} />
    <circle cx={60} cy={47} r={9} fill={g.glow} />
    <path d="M31 43.5 L69 43.5 L69 50.5 L54.5 50.5 L54.5 73 L45.5 73 L45.5 50.5 L31 50.5 Z" fill={p.outline} />
    <ellipse cx={40} cy={47} rx={4.5} ry={1.5} fill={p.accent} />
    <ellipse cx={60} cy={47} rx={4.5} ry={1.5} fill={p.accent} />
    {[56, 62, 68].map((y) => (
      <g key={y}>
        <circle cx={38} cy={y} r={1.2} fill={p.outline} />
        <circle cx={62} cy={y} r={1.2} fill={p.outline} />
      </g>
    ))}
    <path d="M28 70 Q50 80 72 70" stroke={p.outline} strokeWidth={1} fill="none" opacity={0.6} />
    {[32, 41, 59, 68].map((x) => (
      <circle key={x} cx={x} cy={x < 50 ? 74 - (50 - x) * 0.12 : 74 - (x - 50) * 0.12} r={1.3} fill={p.light} />
    ))}
  </g>
);

const Gauntlet: Motif = ({ p, g }) => (
  <g>
    <path d="M28 96 L32 70 L68 70 L72 96 Z" fill={g.metalV} {...ol(p, 1.6)} />
    <path d="M31 77 L69 77 M30 86 L70 86" stroke={p.outline} strokeWidth={1.1} opacity={0.6} />
    <path d="M33 72 L30 94" stroke={p.rim} strokeWidth={1} opacity={0.55} />
    <path d="M30 72 Q28 52 34 42 L66 42 Q72 52 70 72 Z" fill={g.metal} {...ol(p, 1.6)} />
    {[32, 40.5, 49, 57.5].map((x, i) => (
      <g key={x}>
        <rect x={x} y={22 + (i === 0 || i === 3 ? 3 : 0)} width={8.5} height={21} rx={4} fill={g.metal} {...ol(p, 1.3)} />
        <path d={`M${x} ${33 + (i === 0 || i === 3 ? 2 : 0)} L${x + 8.5} ${33 + (i === 0 || i === 3 ? 2 : 0)}`} stroke={p.outline} strokeWidth={1} />
        <path d={`M${x + 2} ${26 + (i === 0 || i === 3 ? 3 : 0)} L${x + 2} ${31}`} stroke={p.rim} strokeWidth={0.9} opacity={0.6} />
      </g>
    ))}
    <path d="M31 42 Q50 36 69 42 L69 47 Q50 41 31 47 Z" fill={g.metal} {...ol(p, 1.2)} />
    <path d="M31 60 Q19 52 22 41 Q28 35 34 43 L37 54 Z" fill={g.metal} {...ol(p, 1.4)} />
    <path d="M39 52 L61 52 M40 61 L60 61" stroke={p.outline} strokeWidth={1} opacity={0.55} />
    <circle cx={50} cy={56} r={6} fill={g.glow} />
    <circle cx={50} cy={56} r={2.4} fill={p.accent} {...ol(p, 0.7)} />
  </g>
);

const Spear: Motif = ({ p, g }) => (
  <g transform="rotate(30 50 50)">
    <rect x={48} y={30} width={4} height={70} rx={1} fill={g.wood} {...ol(p, 1.2)} />
    <path d="M50 0 Q60 14 55.5 29 L44.5 29 Q40 14 50 0 Z" fill="none" stroke={p.accent} strokeWidth={5} opacity={0.18} />
    <path d="M50 0 Q60 14 55.5 29 L44.5 29 Q40 14 50 0 Z" fill={g.blade} {...ol(p, 1.4)} />
    <path d="M50 3 L50 28" stroke={p.dark} strokeWidth={1.2} opacity={0.6} />
    <path d="M51.5 5 Q57.5 15 54.5 27" stroke={p.rim} strokeWidth={0.8} fill="none" opacity={0.75} />
    <path d="M45.5 29 L54.5 29 L53.5 36 L46.5 36 Z" fill={g.metal} {...ol(p, 1.1)} />
    <path d="M52 38 Q66 35 82 42 Q71 46 78 53 Q65 50 52 52 Z" fill={g.cloth} {...ol(p, 1.1)} />
    <path d="M54 40 Q66 38 76 42" stroke={p.rim} strokeWidth={0.7} fill="none" opacity={0.5} />
    <path d="M47 38.5 L53 38.5 M47 41 L53 41" stroke={p.outline} strokeWidth={1.1} />
  </g>
);

const Axe: Motif = ({ p, g }) => (
  <g transform="rotate(-22 50 50)">
    <rect x={46.5} y={8} width={7} height={90} rx={2.5} fill={g.wood} {...ol(p, 1.3)} />
    <path d="M48.5 12 L48.5 94" stroke={p.rim} strokeWidth={0.7} opacity={0.35} />
    <path d="M53 15 Q78 7 90 26 Q93 40 86 53 Q78 45 66 45 Q60 41 53 41 Z" fill={g.metal} {...ol(p, 1.6)} />
    <path d="M81 12 Q93 30 86.5 51" stroke={p.rim} strokeWidth={1.4} fill="none" opacity={0.85} />
    <path d="M81 12 Q93 30 86.5 51" stroke={p.accent} strokeWidth={4} fill="none" opacity={0.18} />
    <path d="M58 22 Q70 20 78 28" stroke={p.outline} strokeWidth={1} fill="none" opacity={0.5} />
    <path d="M46.5 21 L27 27.5 L46.5 34 Z" fill={g.metal} {...ol(p, 1.3)} />
    <rect x={44.5} y={13} width={11} height={30} rx={1.5} fill={g.metalV} {...ol(p, 1.2)} />
    <path d="M44.5 20 L55.5 20 M44.5 36 L55.5 36" stroke={p.outline} strokeWidth={1} />
    <path d="M47.5 13 L50 2 L52.5 13 Z" fill={g.metal} {...ol(p, 1)} />
    <path d="M47 60 L53 60 M47 64 L53 64 M47 68 L53 68" stroke={p.outline} strokeWidth={1} opacity={0.6} />
  </g>
);

const Scythe: Motif = ({ p, g }) => (
  <g>
    <path d="M31 97 L36 99.5 L66.5 8 L61.5 5.5 Z" fill={g.wood} {...ol(p, 1.3)} />
    <path d="M47 55 L54 58" stroke={p.outline} strokeWidth={4} />
    <path d="M47 55 L54 58" stroke={g.metal} strokeWidth={2.4} />
    <path d="M63 9 Q36 -3 5 27 Q22 18 36 18.5 Q51 17 61 23 Z" fill="none" stroke={p.accent} strokeWidth={5} opacity={0.2} />
    <path d="M63 9 Q36 -3 5 27 Q22 18 36 18.5 Q51 17 61 23 Z" fill={g.blade} {...ol(p, 1.5)} />
    <path d="M7 25.5 Q34 2.5 61 10.5" stroke={p.rim} strokeWidth={1.2} fill="none" opacity={0.85} />
    <path d="M58 21 Q46 15 30 17" stroke={p.dark} strokeWidth={1} fill="none" opacity={0.6} />
    <rect x={58} y={6} width={10} height={9} rx={1.5} transform="rotate(20 63 10.5)" fill={g.metal} {...ol(p, 1.1)} />
  </g>
);

const Dagger: Motif = ({ p, g }) => (
  <g transform="rotate(-32 50 50)">
    <path d="M50 3 Q55 11 52.5 18 Q57 26 53.5 33 Q57.5 41 54.5 50 L45.5 50 Q42.5 41 46.5 33 Q43 26 47.5 18 Q45 11 50 3 Z" fill="none" stroke={p.accent} strokeWidth={4.5} opacity={0.2} />
    <path d="M50 3 Q55 11 52.5 18 Q57 26 53.5 33 Q57.5 41 54.5 50 L45.5 50 Q42.5 41 46.5 33 Q43 26 47.5 18 Q45 11 50 3 Z" fill={g.blade} {...ol(p, 1.4)} />
    <path d="M50 7 L50 48" stroke={p.dark} strokeWidth={1} opacity={0.6} />
    <path d="M51.5 9 Q54.5 13 52.3 18.5 Q56 26 52.8 33" stroke={p.rim} strokeWidth={0.8} fill="none" opacity={0.7} />
    <path d="M32 50 Q41 44 50 47 Q59 44 68 50 Q59 55 50 53 Q41 55 32 50 Z" fill={g.metal} {...ol(p, 1.3)} />
    <rect x={46.5} y={52} width={7} height={22} rx={2} fill={g.wood} {...ol(p, 1.2)} />
    <path d="M46.5 57 L53.5 59 M46.5 62 L53.5 64 M46.5 67 L53.5 69" stroke={p.outline} strokeWidth={0.8} opacity={0.7} />
    <circle cx={50} cy={78.5} r={5.2} fill={g.metal} {...ol(p, 1.3)} />
    <circle cx={50} cy={78.5} r={2.2} fill={g.flesh} {...ol(p, 0.6)} />
    <path d="M50 3 Q51.5 6.5 51 9 Q49 11 48.6 8 Z" fill={g.flesh} />
  </g>
);

const Claw: Motif = ({ p, g }) => {
  const slash = 'M74 9 Q57 44 25 90 Q62 50 81 15 Z';
  const offs: Array<[number, number]> = [
    [-13, -6],
    [0, 0],
    [13, 6],
  ];
  return (
    <g>
      <ellipse cx={52} cy={50} rx={40} ry={36} fill={g.glow} opacity={0.55} />
      {offs.map(([dx, dy]) => (
        <g key={dx} transform={`translate(${dx} ${dy})`}>
          <path d={slash} fill={p.accent} opacity={0.22} transform="translate(-2 1) scale(1.03)" />
          <path d={slash} fill={g.fire} />
          <path d="M77 12 Q60 46 27 88" stroke={p.hot} strokeWidth={0.9} fill="none" opacity={0.85} />
          <path d="M73 4 Q86 4 85 20 Q81 12 72 11 Z" fill={g.bone} {...ol(p, 1.1)} />
        </g>
      ))}
    </g>
  );
};

const Flame: Motif = (m) => <FlameShape {...m} />;

const FlameRing: Motif = ({ p, g }) => {
  const tongues: ReactElement[] = [];
  for (let k = 0; k < 14; k++) {
    const long = k % 2 === 0;
    tongues.push(
      <path
        key={k}
        transform={`rotate(${f((360 / 14) * k)} 50 50)`}
        d={long ? 'M50 27 C44 22 45 13 50 3 C55 13 56 22 50 27 Z' : 'M50 27 C46 23 46.5 17 50 11 C53.5 17 54 23 50 27 Z'}
        fill={g.fire}
      />,
    );
  }
  return (
    <g>
      <circle cx={50} cy={50} r={46} fill={g.glow} opacity={0.6} />
      {tongues}
      <circle cx={50} cy={50} r={24} fill="none" stroke={p.glow} strokeWidth={7} opacity={0.45} />
      <circle cx={50} cy={50} r={22} fill={p.outline} />
      <circle cx={50} cy={50} r={22} fill="none" stroke={p.accent} strokeWidth={2.2} />
      <circle cx={50} cy={50} r={17} fill="none" stroke={p.accent} strokeWidth={0.8} opacity={0.5} strokeDasharray="2 3" />
      <circle cx={50} cy={50} r={9} fill={g.glow} />
      <circle cx={50} cy={50} r={3} fill={p.hot} />
    </g>
  );
};

const EmberOrb: Motif = ({ p, g }) => (
  <g>
    <circle cx={50} cy={50} r={47} fill={g.glow} opacity={0.75} />
    <circle cx={50} cy={50} r={27} fill={g.liquid} {...ol(p, 1)} />
    <path d="M33 39 L42 45 L40 54 L49 60 L47 70 M58 32 L56 43 L65 50 L72 47 M42 45 L52 42 L56 43 M49 60 L60 64 L66 60" stroke={p.hot} strokeWidth={1.3} fill="none" opacity={0.9} strokeLinejoin="round" />
    <path d="M31 41 A21 21 0 0 1 47 26" stroke={p.rim} strokeWidth={1.8} fill="none" opacity={0.7} strokeLinecap="round" />
    <circle cx={42} cy={38} r={4} fill={p.hot} opacity={0.5} />
    {[
      [20, 22, 1.6],
      [82, 30, 1.2],
      [78, 78, 1.8],
      [16, 70, 1.1],
      [60, 10, 1],
    ].map(([x, y, r]) => (
      <circle key={x} cx={x} cy={y} r={r} fill={p.accent} />
    ))}
  </g>
);

const Skull: Motif = (m) => (
  <g>
    <circle cx={50} cy={46} r={42} fill={m.g.glow} opacity={0.35} />
    <SkullShape {...m} />
  </g>
);

const SkullFlame: Motif = (m) => (
  <g>
    <g transform="translate(50 34) scale(.95) translate(-50 -50)">
      <FlameShape {...m} />
    </g>
    <g transform="translate(50 62) scale(.74) translate(-50 -48)">
      <SkullShape {...m} />
    </g>
  </g>
);

const Bone: Motif = (m) => (
  <g>
    <g transform="rotate(38 50 50)">
      <BoneShape {...m} />
    </g>
    <g transform="rotate(-38 50 50)">
      <BoneShape {...m} />
    </g>
  </g>
);

const Ribcage: Motif = ({ p, g }) => {
  const ribs: ReactElement[] = [];
  const ys = [24, 34, 44, 54, 64];
  ys.forEach((y, i) => {
    const s = 1 - i * 0.08;
    const left = `M48 ${y} C${f(50 - 16 * s)} ${y - 3} ${f(50 - 30 * s)} ${y + 4} ${f(50 - 30 * s)} ${y + 14} C${f(50 - 30 * s)} ${y + 22} ${f(50 - 24 * s)} ${y + 26} ${f(50 - 18 * s)} ${y + 27}`;
    const right = `M52 ${y} C${f(50 + 16 * s)} ${y - 3} ${f(50 + 30 * s)} ${y + 4} ${f(50 + 30 * s)} ${y + 14} C${f(50 + 30 * s)} ${y + 22} ${f(50 + 24 * s)} ${y + 26} ${f(50 + 18 * s)} ${y + 27}`;
    ribs.push(
      <g key={y}>
        <path d={left} stroke={p.outline} strokeWidth={5.6} fill="none" strokeLinecap="round" />
        <path d={right} stroke={p.outline} strokeWidth={5.6} fill="none" strokeLinecap="round" />
        <path d={left} stroke="#ddd2bc" strokeWidth={3.4} fill="none" strokeLinecap="round" />
        <path d={right} stroke="#c9bda4" strokeWidth={3.4} fill="none" strokeLinecap="round" />
        <path d={left} stroke={p.rim} strokeWidth={0.8} fill="none" opacity={0.5} transform="translate(0 -0.8)" />
      </g>,
    );
  });
  const verts: ReactElement[] = [];
  for (let y = 12; y <= 88; y += 8.5) {
    verts.push(<rect key={y} x={45.5} y={y} width={9} height={6.5} rx={2.2} fill={g.bone} {...ol(p, 1.2)} />);
  }
  return (
    <g>
      <circle cx={50} cy={50} r={26} fill={g.glow} />
      <path d="M50 38 C46 32 38 36 42 44 L50 52 L58 44 C62 36 54 32 50 38 Z" fill={g.flesh} {...ol(p, 1)} />
      <path d="M50 38 C46 32 38 36 42 44 L50 52" stroke={p.accent} strokeWidth={0.9} fill="none" opacity={0.7} />
      {ribs}
      {verts}
    </g>
  );
};

const Heart: Motif = ({ p, g }) => (
  <g>
    <circle cx={50} cy={52} r={44} fill={g.glow} opacity={0.5} />
    <path d="M41 28 Q38 12 44 5 L51 7 Q47 14 49 28 Z" fill={g.flesh} {...ol(p, 1.2)} />
    <path d="M55 26 Q57 10 66 7 Q71 9 69 14 Q63 16 63 27 Z" fill={g.flesh} {...ol(p, 1.2)} />
    <path d="M50 90 C22 70 12 50 18 34 C24 20 40 18 50 30 C58 18 76 18 82 32 C88 48 78 70 50 90 Z" fill={g.flesh} {...ol(p, 1.7)} />
    <path d="M36 35 Q43 48 38 60 Q44 66 46 77 M64 30 Q58 44 62 56 Q58 66 54 75 M74 44 Q68 50 70 58" stroke="#3e070c" strokeWidth={1.5} fill="none" opacity={0.75} />
    <path d="M42 46 L47 53 L44 61 L49 67" stroke={p.accent} strokeWidth={1.3} fill="none" opacity={0.9} />
    <ellipse cx={31} cy={35} rx={6.5} ry={3.6} transform="rotate(-32 31 35)" fill="#fff" opacity={0.35} />
    <path d="M24 42 Q24 30 34 27" stroke={p.rim} strokeWidth={1} fill="none" opacity={0.5} />
  </g>
);

const BloodDrop: Motif = ({ p, g }) => (
  <g>
    <ellipse cx={50} cy={62} rx={40} ry={38} fill={g.glow} opacity={0.4} />
    <path d="M50 4 C60 26 78 44 78 64 C78 82 65 94 50 94 C35 94 22 82 22 64 C22 44 40 26 50 4 Z" fill={g.flesh} {...ol(p, 1.6)} />
    <path d="M35 60 Q35 45 45 34" stroke="#fff" strokeWidth={3.2} fill="none" opacity={0.32} strokeLinecap="round" />
    <circle cx={37} cy={70} r={2.2} fill="#fff" opacity={0.28} />
    <path d="M64 80 Q72 72 72 62" stroke={p.outline} strokeWidth={3} fill="none" opacity={0.25} strokeLinecap="round" />
    <path d="M84 18 C86 23 89 26 89 29.5 C89 32.5 86.8 34.5 84 34.5 C81.2 34.5 79 32.5 79 29.5 C79 26 82 23 84 18 Z" fill={g.flesh} {...ol(p, 1)} />
    <path d="M17 34 C18.4 37.5 20.5 39.5 20.5 42 C20.5 44.2 19 45.6 17 45.6 C15 45.6 13.5 44.2 13.5 42 C13.5 39.5 15.6 37.5 17 34 Z" fill={g.flesh} {...ol(p, 0.9)} />
  </g>
);

const Chalice: Motif = ({ p, g }) => (
  <g>
    <circle cx={50} cy={22} r={28} fill={g.glow} opacity={0.85} />
    <path d="M22 18 L78 18 Q78 46 56 56 L44 56 Q22 46 22 18 Z" fill={g.metal} {...ol(p, 1.6)} />
    <path d="M24 30 Q50 38 76 30" stroke={p.outline} strokeWidth={1.2} fill="none" />
    <circle cx={36} cy={33.5} r={2.3} fill={g.flesh} {...ol(p, 0.7)} />
    <circle cx={50} cy={35.5} r={2.6} fill={p.accent} {...ol(p, 0.7)} />
    <circle cx={64} cy={33.5} r={2.3} fill={g.flesh} {...ol(p, 0.7)} />
    <ellipse cx={50} cy={18} rx={28} ry={5} fill={g.liquid} {...ol(p, 1.2)} />
    <ellipse cx={47} cy={17} rx={12} ry={1.6} fill={p.hot} opacity={0.55} />
    <path d="M72 20 Q74.5 30 72.5 35 Q70.5 31 71 21 Z" fill={p.accent} opacity={0.9} />
    <path d="M27 22 Q29 40 42 50" stroke={p.rim} strokeWidth={1.3} fill="none" opacity={0.65} />
    <path d="M46 56 L54 56 L53 63 Q57.5 66.5 53 70 L54 80 L46 80 L47 70 Q42.5 66.5 47 63 Z" fill={g.metal} {...ol(p, 1.3)} />
    <path d="M30 91 Q32 82 46 80 L54 80 Q68 82 70 91 Q50 96 30 91 Z" fill={g.metal} {...ol(p, 1.4)} />
    <path d="M34 88 Q40 83 47 82" stroke={p.rim} strokeWidth={0.9} fill="none" opacity={0.6} />
  </g>
);

const Eye: Motif = ({ p, g }) => {
  const rays: ReactElement[] = [];
  for (let k = 0; k < 16; k++) {
    rays.push(<path key={k} d="M50 8 L50 1" transform={`rotate(${k * 22.5} 50 50)`} stroke={p.accent} strokeWidth={1.4} opacity={0.45} strokeLinecap="round" />);
  }
  return (
    <g>
      <circle cx={50} cy={50} r={44} fill={g.glow} opacity={0.6} />
      {rays}
      <path d="M3 50 Q50 7 97 50 Q50 93 3 50 Z" fill={p.dark} {...ol(p, 1.7)} />
      <path d="M10 50 Q50 17 90 50 Q50 83 10 50 Z" fill={g.bone} />
      <path d="M10 50 Q50 17 90 50 Q50 30 10 50 Z" fill={p.outline} opacity={0.35} />
      <path d="M18 54 Q24 52 28 56 M80 46 Q76 50 72 48" stroke="#8e1f2a" strokeWidth={0.8} fill="none" opacity={0.7} />
      <circle cx={50} cy={50} r={18} fill={g.liquid} {...ol(p, 1.3)} />
      <circle cx={50} cy={50} r={13} fill="none" stroke={p.hot} strokeWidth={0.6} opacity={0.4} strokeDasharray="1.5 2" />
      <ellipse cx={50} cy={50} rx={3.6} ry={13} fill={p.outline} />
      <circle cx={43} cy={43} r={3.2} fill="#fff" opacity={0.85} />
    </g>
  );
};

const VeilEye: Motif = ({ p, g }) => (
  <g>
    <circle cx={50} cy={56} r={44} fill={g.glow} opacity={0.65} />
    <path d="M8 60 Q50 24 92 60 Q50 96 8 60 Z" fill={p.dark} {...ol(p, 1.6)} />
    <path d="M14 60 Q50 32 86 60 Q50 88 14 60 Z" fill={g.bone} />
    <circle cx={50} cy={61} r={15} fill={g.liquid} {...ol(p, 1.2)} />
    <ellipse cx={50} cy={61} rx={3} ry={11} fill={p.outline} />
    <circle cx={45} cy={66} r={2.2} fill="#fff" opacity={0.8} />
    <path d="M6 8 Q50 -2 94 8 L94 46 Q88 55 82 49 Q76 61 68 53 Q61 64 53 56 Q46 66 40 56 Q32 64 28 52 Q20 60 15 50 Q10 54 6 47 Z" fill={g.cloth} {...ol(p, 1.4)} />
    <path d="M22 9 Q25 30 20 50 M38 6 Q41 30 37 56 M56 5 Q54 30 59 56 M74 7 Q72 30 77 50" stroke={p.outline} strokeWidth={1.4} fill="none" opacity={0.45} />
    <path d="M30 8 Q32 30 30 54 M64 6 Q63 30 66 54" stroke={p.rim} strokeWidth={0.9} fill="none" opacity={0.35} />
    <path d="M6 47 Q10 54 15 50 Q20 60 28 52 Q32 64 40 56 Q46 66 53 56 Q61 64 68 53 Q76 61 82 49 Q88 55 94 46" stroke={p.accent} strokeWidth={1} fill="none" opacity={0.7} />
    <path d="M50 77 Q51.5 85 50 94" stroke={p.accent} strokeWidth={1.8} fill="none" strokeLinecap="round" opacity={0.85} />
    <circle cx={50} cy={96} r={1.6} fill={p.accent} />
  </g>
);

const Moon: Motif = ({ p, g }) => (
  <g>
    <circle cx={50} cy={50} r={46} fill={g.glow} opacity={0.6} />
    <path d="M60 15 A35 35 0 1 0 83 66 A29 29 0 1 1 60 15 Z" fill={g.bone} {...ol(p, 1.4)} />
    <path d="M60 15 A35 35 0 1 0 83 66 A29 29 0 1 1 60 15 Z" fill={g.metal} opacity={0.35} />
    <circle cx={30} cy={48} r={4.2} fill={p.dark} opacity={0.22} />
    <circle cx={38} cy={70} r={3.2} fill={p.dark} opacity={0.2} />
    <circle cx={32} cy={32} r={2.4} fill={p.dark} opacity={0.2} />
    <circle cx={50} cy={80} r={2} fill={p.dark} opacity={0.2} />
    <path d="M24 30 A30 30 0 0 0 30 74" stroke={p.rim} strokeWidth={1.4} fill="none" opacity={0.6} strokeLinecap="round" />
    <path d="M4 72 Q28 64 50 70 Q72 77 96 67" stroke={p.fog} strokeWidth={5} fill="none" opacity={0.45} strokeLinecap="round" />
    <path d="M14 82 Q36 77 58 82" stroke={p.fog} strokeWidth={3.2} fill="none" opacity={0.35} strokeLinecap="round" />
  </g>
);

const Eclipse: Motif = ({ p, g }) => {
  const rays: ReactElement[] = [];
  for (let k = 0; k < 16; k++) {
    const long = k % 2 === 0;
    rays.push(
      <path key={k} d={long ? 'M50 50 L48.4 8 L50 1 L51.6 8 Z' : 'M50 50 L48.8 18 L50 12 L51.2 18 Z'} transform={`rotate(${k * 22.5 + 11} 50 50)`} fill={p.accent} opacity={long ? 0.6 : 0.4} />,
    );
  }
  return (
    <g>
      <circle cx={50} cy={50} r={48} fill={g.glow} />
      {rays}
      <circle cx={50} cy={50} r={29} fill={g.glow} />
      <circle cx={50} cy={50} r={25.5} fill="none" stroke={p.hot} strokeWidth={3} />
      <circle cx={50} cy={50} r={24.5} fill={p.outline} />
      <circle cx={47} cy={47} r={20} fill={p.dark} opacity={0.35} />
      <circle cx={68} cy={32} r={9} fill={g.glow} />
      <circle cx={68} cy={32} r={3} fill={p.hot} />
    </g>
  );
};

const RuneCircle: Motif = ({ p, g }) => {
  const glyphs = ['M-3 -3 L3 3 M3 -3 L0 0', 'M0 -4 L0 4 M-3 -1 L3 -1', 'M-3 3 L0 -4 L3 3', 'M-3 -3 L3 -3 L-3 3 L3 3', 'M-3 -4 L-3 4 L3 0 Z', 'M0 -4 L3 0 L0 4 L-3 0 Z', 'M-3 -3 Q3 -3 0 0 Q-3 3 3 3', 'M-3 4 L-3 -4 L3 -4 M-3 0 L2 0'];
  const star: string[] = [];
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const a = ((i * 3) % n) * ((Math.PI * 2) / n) - Math.PI / 2;
    star.push(`${i === 0 ? 'M' : 'L'}${f(50 + Math.cos(a) * 29)} ${f(50 + Math.sin(a) * 29)}`);
  }
  const starD = star.join(' ');
  return (
    <g>
      <circle cx={50} cy={50} r={46} fill={g.glow} opacity={0.5} />
      <circle cx={50} cy={50} r={44} fill={p.outline} opacity={0.5} />
      <circle cx={50} cy={50} r={42} fill="none" stroke={p.accent} strokeWidth={5} opacity={0.18} />
      <circle cx={50} cy={50} r={42} fill="none" stroke={p.accent} strokeWidth={2} />
      <circle cx={50} cy={50} r={33} fill="none" stroke={p.accent} strokeWidth={1.3} />
      {glyphs.map((d, k) => (
        <g key={k} transform={`rotate(${k * 45} 50 50) translate(50 12.5)`}>
          <path d={d} stroke={p.hot} strokeWidth={1.3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ))}
      <path d={starD} stroke={p.accent} strokeWidth={4} fill="none" opacity={0.2} />
      <path d={starD} stroke={p.accent} strokeWidth={1.4} fill="none" strokeLinejoin="round" />
      <circle cx={50} cy={50} r={11} fill="none" stroke={p.accent} strokeWidth={1.2} />
      <circle cx={50} cy={50} r={8} fill={g.glow} />
      <circle cx={50} cy={50} r={3.4} fill={p.hot} />
    </g>
  );
};

const Tome: Motif = ({ p, g }) => (
  <g>
    <circle cx={50} cy={34} r={34} fill={g.glow} opacity={0.75} />
    <path d="M6 36 Q28 27 50 33 Q72 27 94 36 L94 86 Q72 79 50 86 Q28 79 6 86 Z" fill={g.cloth} {...ol(p, 1.6)} />
    <path d="M11 34 Q31 25 50 32 L50 81 Q31 74 11 79 Z" fill={g.bone} {...ol(p, 1)} />
    <path d="M89 34 Q69 25 50 32 L50 81 Q69 74 89 79 Z" fill={g.bone} {...ol(p, 1)} />
    <path d="M11 79 Q31 74 50 81 Q69 74 89 79 M10 82 Q31 77 50 84 Q69 77 90 82" stroke={p.outline} strokeWidth={0.8} fill="none" opacity={0.6} />
    <path d="M50 32 L50 81" stroke={p.outline} strokeWidth={1.4} />
    <path d="M50 33 Q45 31 44 34" stroke={p.outline} strokeWidth={0.6} fill="none" opacity={0.4} />
    <path d="M17 41 Q30 36 45 40 M17 48 Q30 43 45 47 M17 55 Q30 50 45 54 M17 62 Q30 57 45 61 M17 69 Q30 64 40 67" stroke={p.outline} strokeWidth={0.9} fill="none" opacity={0.45} strokeDasharray="5 1.5 2 1.5" />
    <circle cx={69} cy={54} r={11} fill={g.glow} />
    <circle cx={69} cy={54} r={9} fill="none" stroke={p.accent} strokeWidth={1.3} />
    <path d="M69 46 L69 62 M62 54 L76 54 M64 49 L74 59 M74 49 L64 59" stroke={p.accent} strokeWidth={1.1} />
    <path d="M57 41 Q66 37 82 40 M57 69 Q66 66 82 68" stroke={p.accent} strokeWidth={0.9} fill="none" opacity={0.7} strokeDasharray="2 2" />
    {[
      [50, 18, 1.6],
      [40, 10, 1.1],
      [60, 8, 1.3],
      [54, 2, 0.9],
    ].map(([x, y, r]) => (
      <circle key={y} cx={x} cy={y} r={r} fill={p.accent} />
    ))}
  </g>
);

const Vial: Motif = ({ p, g }) => (
  <g>
    <circle cx={50} cy={64} r={36} fill={g.glow} opacity={0.7} />
    <path d="M24.5 64 Q36 58 50 62 Q64 66 75.5 62 Q78.5 89 50 90 Q21.5 89 24.5 64 Z" fill={g.liquid} />
    <path d="M42 8 L58 8 L58 12.5 L56 12.5 L56 36 Q78 44 78 66 Q78 91 50 92 Q22 91 22 66 Q22 44 44 36 L44 12.5 L42 12.5 Z" fill={g.glass} stroke={p.light} strokeWidth={1.4} strokeLinejoin="round" />
    <path d="M42 8 L58 8 L58 12.5 L56 12.5 L56 36 Q78 44 78 66 Q78 91 50 92 Q22 91 22 66 Q22 44 44 36 L44 12.5 L42 12.5 Z" fill="none" stroke={p.outline} strokeWidth={0.7} opacity={0.8} transform="translate(0.8 0.8)" />
    <path d="M25.5 64 Q36 58 50 62 Q64 66 74.5 62" stroke={p.hot} strokeWidth={1.1} fill="none" opacity={0.8} />
    {[
      [42, 76, 2.4],
      [55, 70, 1.6],
      [60, 81, 1.2],
      [48, 84, 1],
      [36, 70, 1.1],
    ].map(([x, y, r]) => (
      <circle key={x} cx={x} cy={y} r={r} fill="none" stroke={p.hot} strokeWidth={0.7} opacity={0.75} />
    ))}
    <rect x={41.5} y={1.5} width={17} height={8} rx={2} fill={g.wood} {...ol(p, 1.1)} />
    <path d="M43.5 14 Q50 17 56.5 14" stroke={p.cloth[0]} strokeWidth={1.8} fill="none" />
    <path d="M29 55 Q26 68 32 80" stroke="#fff" strokeWidth={2.4} fill="none" opacity={0.35} strokeLinecap="round" />
    <path d="M47 15 L47 34" stroke="#fff" strokeWidth={1.2} opacity={0.3} />
  </g>
);

const Censer: Motif = ({ p, g }) => (
  <g transform="translate(50 46) scale(1.18) translate(-50 -40)">
    <path d="M58 26 C70 18 62 8 76 0" stroke={p.fog} strokeWidth={3.4} fill="none" opacity={0.5} strokeLinecap="round" />
    <path d="M42 26 C30 16 40 8 26 0" stroke={p.fog} strokeWidth={2.8} fill="none" opacity={0.45} strokeLinecap="round" />
    <path d="M67 50 C80 46 82 60 96 54" stroke={p.fog} strokeWidth={3} fill="none" opacity={0.4} strokeLinecap="round" />
    <path d="M33 52 C22 48 16 62 4 56" stroke={p.fog} strokeWidth={2.6} fill="none" opacity={0.4} strokeLinecap="round" />
    <path d="M50 0 L50 20 M50 3 L35 38 M50 3 L65 38" stroke={p.mid} strokeWidth={1.4} strokeDasharray="2.6 1.4" />
    <circle cx={50} cy={48} r={26} fill={g.glow} opacity={0.75} />
    <path d="M34 40 Q36 26 50 24 Q64 26 66 40 Z" fill={g.metal} {...ol(p, 1.5)} />
    <circle cx={50} cy={21.5} r={3} fill={g.metal} {...ol(p, 1)} />
    <path d="M32 41 L68 41 Q70 60 50 67 Q30 60 32 41 Z" fill={g.metal} {...ol(p, 1.5)} />
    <rect x={30} y={38} width={40} height={5.5} rx={2} fill={g.metalV} {...ol(p, 1.2)} />
    {[
      [42, 33],
      [50, 30],
      [58, 33],
      [40, 51],
      [50, 55],
      [60, 51],
      [45, 60],
      [55, 60],
    ].map(([x, y]) => (
      <g key={`${x}-${y}`}>
        <circle cx={x} cy={y} r={2.8} fill={p.accent} opacity={0.35} />
        <circle cx={x} cy={y} r={1.5} fill={p.hot} />
      </g>
    ))}
    <path d="M36 39 Q38 29 48 26.5" stroke={p.rim} strokeWidth={0.9} fill="none" opacity={0.6} />
    <path d="M44 67 L56 67 L54 72 L46 72 Z" fill={g.metal} {...ol(p, 1)} />
  </g>
);

const Chains: Motif = ({ p, g }) => {
  const links: ReactElement[] = [];
  for (let i = 0; i < 5; i++) {
    const cx = 14 + 18 * i;
    const cy = 14 + 18 * i;
    const flat = i % 2 === 1;
    const rx = 11.5;
    const ry = flat ? 3.4 : 6.5;
    if (i === 4) {
      // broken link with a glowing snap
      links.push(
        <g key={i} transform={`rotate(45 ${cx} ${cy})`}>
          <path d={`M${cx + 9} ${cy - 4} A${rx} ${ry} 0 1 0 ${cx + 9} ${cy + 4}`} fill="none" stroke={p.outline} strokeWidth={6.4} strokeLinecap="round" />
          <path d={`M${cx + 9} ${cy - 4} A${rx} ${ry} 0 1 0 ${cx + 9} ${cy + 4}`} fill="none" stroke={g.metal} strokeWidth={4} strokeLinecap="round" />
          <circle cx={cx + 11} cy={cy} r={6} fill={g.glow} />
          <circle cx={cx + 11} cy={cy} r={1.6} fill={p.hot} />
        </g>,
      );
      continue;
    }
    links.push(
      <g key={i} transform={`rotate(45 ${cx} ${cy})`}>
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={p.outline} strokeWidth={6.4} />
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={g.metal} strokeWidth={4} />
        <path d={`M${cx - rx + 1.5} ${cy - 1} A${rx - 1} ${ry - 1} 0 0 1 ${cx + 2} ${cy - ry + 0.6}`} fill="none" stroke={p.rim} strokeWidth={0.9} opacity={0.7} />
      </g>,
    );
  }
  return (
    <g>
      <circle cx={50} cy={50} r={40} fill={g.glow} opacity={0.4} />
      {links}
      <path d="M88 76 L92 72 M90 82 L96 82 M84 84 L86 90" stroke={p.accent} strokeWidth={1.2} strokeLinecap="round" />
    </g>
  );
};

const Crown: Motif = (m) => (
  <g>
    <ellipse cx={50} cy={52} rx={44} ry={36} fill={m.g.glow} opacity={0.55} />
    <CrownShape {...m} />
  </g>
);

const BrokenCrown: Motif = (m) => (
  <g>
    <ellipse cx={50} cy={54} rx={42} ry={34} fill={m.g.glow} opacity={0.45} />
    <g transform="rotate(-12 50 56)">
      <CrownShape {...m} broken />
      <path d="M50 46 L46 58 L52 64 L48 77" stroke={m.p.outline} strokeWidth={1.5} fill="none" />
      <path d="M30 52 L34 60 L31 66" stroke={m.p.outline} strokeWidth={1.1} fill="none" />
    </g>
    <path d="M84 62 L89 58 L90 65 Z" fill={m.g.metal} {...ol(m.p, 0.9)} />
    <path d="M90 76 L95 73 L94 80 Z" fill={m.g.metal} {...ol(m.p, 0.8)} />
    <circle cx={80} cy={90} r={3.2} fill={m.g.metal} {...ol(m.p, 0.9)} />
  </g>
);

const Hourglass: Motif = ({ p, g }) => (
  <g>
    <circle cx={50} cy={50} r={42} fill={g.glow} opacity={0.5} />
    <path d="M32 16 Q32 40 47.5 50 Q32 60 32 84 L68 84 Q68 60 52.5 50 Q68 40 68 16 Z" fill={g.glass} stroke={p.light} strokeWidth={1.2} />
    <path d="M35.5 28 Q38 42 48 49 L52 49 Q62 42 64.5 28 Q50 32 35.5 28 Z" fill={p.accent} opacity={0.9} />
    <path d="M50 49 L50 80" stroke={p.accent} strokeWidth={1.3} />
    <path d="M35 82.5 Q50 64 65 82.5 Z" fill={p.accent} />
    <path d="M35 82.5 Q50 64 65 82.5" stroke={p.hot} strokeWidth={0.8} fill="none" opacity={0.7} />
    <path d="M36 20 Q36 36 44 44" stroke="#fff" strokeWidth={1.6} fill="none" opacity={0.3} strokeLinecap="round" />
    <path d="M63 21 L58.5 28 L62 32.5 L59 38" stroke={p.rim} strokeWidth={0.8} fill="none" opacity={0.8} />
    <rect x={20} y={7} width={60} height={9} rx={2.5} fill={g.wood} {...ol(p, 1.4)} />
    <rect x={20} y={84} width={60} height={9} rx={2.5} fill={g.wood} {...ol(p, 1.4)} />
    <rect x={23} y={16} width={4.5} height={68} fill={g.metal} {...ol(p, 1.1)} />
    <rect x={72.5} y={16} width={4.5} height={68} fill={g.metal} {...ol(p, 1.1)} />
    <path d="M22 9 L78 9 M22 86 L78 86" stroke={p.rim} strokeWidth={0.8} opacity={0.5} />
  </g>
);

const Candle: Motif = (m) => {
  const { p, g } = m;
  const candle = (x: number, top: number, w: number, bottom: number) => (
    <g>
      <path d={`M${x - w / 2} ${top + 2} Q${x - w / 4} ${top - 1} ${x} ${top + 1} Q${x + w / 4} ${top - 1} ${x + w / 2} ${top + 2} L${x + w / 2 + 0.6} ${bottom} L${x - w / 2 - 0.6} ${bottom} Z`} fill={g.bone} {...ol(p, 1.3)} />
      <path d={`M${x - w / 2 + 1} ${top + 2} L${x - w / 2 + 1} ${top + 12} Q${x - w / 2 + 2.6} ${top + 15} ${x - w / 2 + 4} ${top + 12} L${x - w / 2 + 4} ${top + 2} Z`} fill="#f6efe0" opacity={0.9} />
      <path d={`M${x} ${top + 1} L${x} ${top - 5}`} stroke={p.outline} strokeWidth={1} />
    </g>
  );
  return (
    <g>
      <circle cx={50} cy={34} r={36} fill={g.glow} opacity={0.7} />
      {candle(26, 58, 11, 90)}
      {candle(74, 50, 12, 90)}
      {candle(50, 34, 20, 90)}
      <SmallFlame {...m} x={26} y={42} h={13} />
      <SmallFlame {...m} x={74} y={33} h={14} />
      <SmallFlame {...m} x={50} y={9} h={22} />
      <path d="M41 35 L41 47 Q42.5 50 44 47 L44 36 Z M55 36 L55 54 Q56.5 57 58 54 L58 37 Z" fill="#f6efe0" opacity={0.9} />
      <ellipse cx={50} cy={91} rx={40} ry={5.5} fill={g.metal} {...ol(p, 1.4)} />
      <path d="M14 90 Q50 84 86 90" stroke={p.rim} strokeWidth={0.8} fill="none" opacity={0.5} />
    </g>
  );
};

const Lantern: Motif = (m) => {
  const { p, g } = m;
  return (
    <g transform="translate(50 50) scale(1.16) translate(-50 -48)">
      <circle cx={50} cy={52} r={42} fill={g.glow} opacity={0.75} />
      <circle cx={50} cy={7} r={5} fill="none" stroke={p.outline} strokeWidth={3.4} />
      <circle cx={50} cy={7} r={5} fill="none" stroke={g.metal} strokeWidth={1.8} />
      <path d="M50 12 L50 17" stroke={p.outline} strokeWidth={2} />
      <path d="M35 27 L50 16 L65 27 Z" fill={g.metal} {...ol(p, 1.4)} />
      <rect x={33} y={26} width={34} height={6} rx={1.5} fill={g.metalV} {...ol(p, 1.2)} />
      <rect x={36.5} y={32} width={27} height={38} fill={p.dark} />
      <SmallFlame {...m} x={50} y={41} h={20} />
      <rect x={36.5} y={32} width={27} height={38} fill={g.glow} opacity={0.6} />
      <rect x={36.5} y={32} width={27} height={38} fill={g.glass} />
      <path d="M37 32 L37 70 M50 32 L50 70 M63 32 L63 70 M37 51 L63 51" stroke={p.outline} strokeWidth={3.2} />
      <path d="M37 32 L37 70 M50 32 L50 70 M63 32 L63 70 M37 51 L63 51" stroke={g.metal} strokeWidth={1.6} />
      <rect x={33} y={70} width={34} height={6} rx={1.5} fill={g.metalV} {...ol(p, 1.2)} />
      <path d="M38 76 L62 76 L56 84 L44 84 Z" fill={g.metal} {...ol(p, 1.2)} />
      <path d="M38 34 L38 68" stroke={p.rim} strokeWidth={0.7} opacity={0.6} />
    </g>
  );
};

const Raven: Motif = ({ p, g }) => (
  <g>
    <circle cx={46} cy={46} r={42} fill={g.glow} opacity={0.55} />
    <path d="M6 84 Q40 78 96 86" stroke={p.outline} strokeWidth={7} fill="none" strokeLinecap="round" />
    <path d="M6 84 Q40 78 96 86" stroke={g.wood} strokeWidth={4.4} fill="none" strokeLinecap="round" />
    <path d="M60 66 L94 90 L88 92 L83 89 L86 95 L78 91 L56 74 Z" fill={g.shadow} {...ol(p, 1.3)} />
    <path d="M31 47 C33 34 49 29 62 37 C75 45 75 64 63 72 C53 79 40 77 34 69 C30 62 29 54 31 47 Z" fill={g.shadow} {...ol(p, 1.5)} />
    <path d="M44 71 L42 82 M53 72 L55 82" stroke={p.outline} strokeWidth={2.2} strokeLinecap="round" />
    <path d="M38 83 L42 81.5 L46 83 M51 83 L55 81.5 L59 83" stroke={p.outline} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    <path d="M38 45 C50 37 69 42 74 57 C76 66 72 74 66 78 C60 70 51 62 38 55 Z" fill={g.shadow} {...ol(p, 1.3)} />
    <path d="M44 50 Q58 48 68 60 M46 55 Q58 56 66 68 M50 60 Q58 63 63 73" stroke={p.mid} strokeWidth={0.9} fill="none" opacity={0.75} />
    <path d="M39 45.5 C50 38 66 41 72 52" stroke={p.rim} strokeWidth={1.2} fill="none" opacity={0.7} />
    <path d="M22 41 L27 48 L30 43 L33 50 L36 44 L38 49 L39 42 Z" fill={g.shadow} stroke={p.outline} strokeWidth={0.9} strokeLinejoin="round" />
    <path d="M19 34 C17 24 25 17 33 18 C42 19 45 27 43 35 C41 42 35 45 28 44 C23 43 20 39 19 34 Z" fill={g.shadow} {...ol(p, 1.5)} />
    <path d="M22 24 C25 19 31 17.5 36 18.5" stroke={p.rim} strokeWidth={1.1} fill="none" opacity={0.75} />
    <path d="M22 27 Q12 28 2 34 Q12 36.5 22 37.5 Z" fill={p.dark} {...ol(p, 1.3)} />
    <path d="M22 27 Q12 28 2 34" stroke={p.rim} strokeWidth={0.8} fill="none" opacity={0.6} />
    <path d="M3 34 L20 33" stroke={p.outline} strokeWidth={0.8} />
    <circle cx={29} cy={28} r={5} fill={g.glow} />
    <circle cx={29} cy={28} r={2} fill={p.accent} />
    <circle cx={28.4} cy={27.4} r={0.6} fill="#fff" />
  </g>
);

const Serpent: Motif = ({ p, g }) => {
  const rise = 'M66 88 C80 80 76 64 60 58 C44 52 40 44 50 34';
  return (
    <g>
      <circle cx={50} cy={46} r={42} fill={g.glow} opacity={0.5} />
      <ellipse cx={50} cy={86} rx={32} ry={9} fill="none" stroke={p.outline} strokeWidth={13} />
      <ellipse cx={50} cy={86} rx={32} ry={9} fill="none" stroke={g.metalV} strokeWidth={10} />
      <path d="M20 84 Q50 74 80 84" stroke={p.rim} strokeWidth={1.2} fill="none" opacity={0.5} />
      <path d={rise} stroke={p.outline} strokeWidth={14} fill="none" strokeLinecap="round" />
      <path d={rise} stroke={g.metal} strokeWidth={11} fill="none" strokeLinecap="round" />
      <path d="M62 86 C72 80 70 68 58 63 C46 58 42 48 47 40" stroke={p.light} strokeWidth={3.4} fill="none" opacity={0.55} strokeLinecap="round" strokeDasharray="3 1.2" />
      <path d="M50 8 C63 8 72 20 68 35 C64 42 57 40 50 47 C43 40 36 42 32 35 C28 20 37 8 50 8 Z" fill={g.metal} {...ol(p, 1.6)} />
      <path d="M50 18 C55 26 55 36 50 44 C45 36 45 26 50 18 Z" fill={p.light} opacity={0.55} />
      <path d="M46.5 27 L53.5 27 M46 32 L54 32 M46.5 37 L53.5 37" stroke={p.dark} strokeWidth={0.8} opacity={0.6} />
      <circle cx={38.5} cy={28} r={3.6} fill={p.accent} opacity={0.85} {...ol(p, 0.8)} />
      <circle cx={61.5} cy={28} r={3.6} fill={p.accent} opacity={0.85} {...ol(p, 0.8)} />
      <circle cx={38.5} cy={28} r={1.3} fill={p.outline} />
      <circle cx={61.5} cy={28} r={1.3} fill={p.outline} />
      <path d="M34 14 Q42 9 50 9" stroke={p.rim} strokeWidth={1} fill="none" opacity={0.6} />
      <path d="M43 22 C42 14 45 9 50 9 C55 9 58 14 57 22 C56 26 53 28 50 28 C47 28 44 26 43 22 Z" fill={g.metal} {...ol(p, 1.3)} />
      <circle cx={46} cy={16} r={1.6} fill={p.accent} />
      <circle cx={54} cy={16} r={1.6} fill={p.accent} />
      <circle cx={46} cy={16} r={3.5} fill={g.glow} />
      <circle cx={54} cy={16} r={3.5} fill={g.glow} />
      <path d="M47.5 25.5 L48.2 30 L49 25.8 M51 25.8 L51.8 30 L52.5 25.5" fill="#f2ead8" stroke={p.outline} strokeWidth={0.4} />
      <path d="M50 28 L50 35 L47.5 38 M50 35 L52.5 38" stroke="#c23a3a" strokeWidth={1.1} fill="none" strokeLinecap="round" />
    </g>
  );
};

const ThornVine: Motif = ({ p, g }) => {
  const ring = (phase: number, r0: number) => {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const rr = r0 + Math.sin(a * 5 + phase) * 3.2;
      pts.push([50 + Math.cos(a) * rr, 52 + Math.sin(a) * rr * 0.82]);
    }
    return smoothClosed(pts);
  };
  const ringA = ring(0, 35);
  const ringB = ring(2.2, 34);
  const thorns: ReactElement[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    const out = i % 2 === 0;
    const rr = 35 + Math.sin(a * 5) * 3.2;
    const x = 50 + Math.cos(a) * rr;
    const y = 52 + Math.sin(a) * rr * 0.82;
    const deg = (a * 180) / Math.PI + (out ? 0 : 180) + (i % 3 === 0 ? 18 : -14);
    thorns.push(
      <g key={i} transform={`translate(${f(x)} ${f(y)}) rotate(${f(deg)})`}>
        <path d="M0 -4 L15 0 L0 4 Z" fill={p.dark} stroke={p.outline} strokeWidth={0.9} strokeLinejoin="round" />
        <path d="M1 -2.8 L13 -0.3" stroke={p.rim} strokeWidth={0.7} opacity={0.6} />
      </g>,
    );
  }
  return (
    <g>
      <circle cx={50} cy={52} r={42} fill={g.glow} opacity={0.55} />
      {thorns}
      {[ringA, ringB].map((d, i) => (
        <g key={i}>
          <path d={d} stroke={p.outline} strokeWidth={9.5} fill="none" />
          <path d={d} stroke={g.wood} strokeWidth={6.2} fill="none" />
          <path d={d} stroke={p.rim} strokeWidth={0.8} fill="none" opacity={0.35} transform="translate(-0.8 -1)" />
        </g>
      ))}
      <g transform="translate(78 26)">
        <circle r={11} fill={g.glow} />
        <path d="M0 -8 C7 -8 9 -1 6 4 C3 9 -3 9 -6 4 C-9 -1 -7 -8 0 -8 Z" fill={g.flesh} {...ol(p, 1.3)} />
        <path d="M-3.5 -4.5 C0 -7 4.5 -3.5 2.4 1 C0 3.5 -3.5 1.5 -2.4 -1.2 M-6 3 C-3 6 3 6 6 3" stroke="#3e070c" strokeWidth={1.1} fill="none" />
        <path d="M-6 5 L-11 10 L-5 9 Z M6 5 L11 10 L5 9 Z" fill={g.cloth} stroke={p.outline} strokeWidth={0.8} />
      </g>
      <path d="M30 79 C31.6 83 34 85 34 88 C34 90.6 32.2 92.2 30 92.2 C27.8 92.2 26 90.6 26 88 C26 85 28.4 83 30 79 Z" fill={g.flesh} {...ol(p, 1)} />
      <circle cx={28.6} cy={88} r={1} fill="#fff" opacity={0.5} />
    </g>
  );
};

const Spores: Motif = ({ p, g }) => {
  const mush = (x: number, y: number, s: number) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-6 40 Q-4 18 -6 0 L6 0 Q4 18 6 40 Z" fill={g.bone} {...ol(p, 1.4)} />
      <path d="M-28 2 Q-26 -26 0 -28 Q26 -26 28 2 Q14 -2 0 0 Q-14 -2 -28 2 Z" fill={g.cloth} {...ol(p, 1.6)} />
      <path d="M-24 -6 Q-20 -22 -4 -25" stroke={p.rim} strokeWidth={1.1} fill="none" opacity={0.55} />
      <path d="M-22 1 Q-12 4 -6 2 M6 2 Q12 4 22 1" stroke={p.outline} strokeWidth={0.8} fill="none" opacity={0.6} />
      <circle cx={-12} cy={-14} r={3} fill={p.accent} />
      <circle cx={4} cy={-20} r={2.4} fill={p.accent} />
      <circle cx={14} cy={-10} r={2.8} fill={p.accent} />
      <circle cx={-2} cy={-9} r={1.8} fill={p.accent} />
    </g>
  );
  const spores: Array<[number, number, number]> = [
    [20, 20, 1.6],
    [32, 10, 1.1],
    [46, 16, 1.8],
    [58, 6, 1.2],
    [70, 18, 1.5],
    [82, 10, 1],
    [88, 30, 1.3],
    [12, 36, 1.1],
    [64, 30, 1],
    [40, 4, 0.9],
  ];
  return (
    <g>
      <circle cx={50} cy={60} r={42} fill={g.glow} opacity={0.6} />
      {mush(24, 72, 0.5)}
      {mush(78, 70, 0.62)}
      {mush(50, 54, 0.95)}
      {spores.map(([x, y, r]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r={r * 2.6} fill={p.accent} opacity={0.18} />
          <circle cx={x} cy={y} r={r} fill={p.hot} opacity={0.9} />
        </g>
      ))}
    </g>
  );
};

const Hand: Motif = ({ p, g }) => (
  <g>
    <circle cx={52} cy={48} r={42} fill={g.glow} opacity={0.65} />
    <path d="M36 98 L35 70 Q28 62 24 52 Q22 46 27 45 Q31 45 34 52 L37 57 L37 30 Q37 25 41 25 Q45 25 45 30 L45 50 L46 50 L47 22 Q47 17 51 17 Q55 17 55 22 L55 50 L56 50 L57 26 Q57 21 61 21 Q65 21 65 26 L65 52 L66 52 L67 34 Q67 30 70.5 30 Q74 30 74 34 L73 64 Q72 74 66 80 L64 98 Z" fill={g.bone} {...ol(p, 1.6)} />
    <path d="M38 40 L44 40 M48 34 L54 34 M48 42 L54 42 M58 37 L64 37 M58 44 L64 44 M68 45 L73 45" stroke={p.outline} strokeWidth={0.8} opacity={0.5} />
    <path d="M38.5 28 L38.5 50 M48.5 21 L48.5 46" stroke={p.rim} strokeWidth={0.9} opacity={0.5} />
    <circle cx={55} cy={68} r={10} fill={g.glow} />
    <circle cx={55} cy={68} r={7} fill="none" stroke={p.accent} strokeWidth={1.3} />
    <path d="M55 61.5 L58.5 70.5 L49.5 65 L60.5 65 L51.5 70.5 Z" stroke={p.accent} strokeWidth={1} fill="none" strokeLinejoin="round" />
    {[
      [41, 14, 1.5],
      [51, 8, 1.8],
      [61, 12, 1.4],
      [71, 22, 1.2],
    ].map(([x, y, r]) => (
      <g key={x}>
        <circle cx={x} cy={y} r={r * 3} fill={p.accent} opacity={0.2} />
        <circle cx={x} cy={y} r={r} fill={p.hot} />
      </g>
    ))}
  </g>
);

const Mask: Motif = ({ p, g }) => (
  <g>
    <circle cx={50} cy={48} r={42} fill={g.glow} opacity={0.5} />
    <path d="M22 40 Q6 50 9 74 Q14 62 23 54 Z M78 40 Q94 50 91 74 Q86 62 77 54 Z" fill={g.cloth} {...ol(p, 1.2)} />
    <path d="M50 7 Q79 7 81 38 Q81 64 67 80 Q58 91 50 93 Q42 91 33 80 Q19 64 19 38 Q21 7 50 7 Z" fill={g.bone} {...ol(p, 1.7)} />
    <path d="M70 18 Q80 34 76 58 Q72 72 60 84" stroke={p.outline} strokeWidth={7} fill="none" opacity={0.12} />
    <path d="M27 33 Q37 24 47 31 M53 31 Q63 24 73 33" stroke={p.accent} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    <path d="M50 22 L50 30 M46 26 L54 26" stroke={p.accent} strokeWidth={1.2} />
    <path d="M29 41 Q38 33 46 41 Q38 47 29 41 Z" fill={p.outline} />
    <path d="M54 41 Q62 33 71 41 Q62 47 54 41 Z" fill={p.outline} />
    <circle cx={38} cy={41} r={1.6} fill={p.accent} />
    <circle cx={62} cy={41} r={1.6} fill={p.accent} />
    <path d="M48 50 L50 58 L52 50" stroke={p.outline} strokeWidth={0.9} fill="none" opacity={0.5} />
    <path d="M41 70 Q50 75 59 70 Q50 72.5 41 70 Z" fill={p.outline} />
    <path d="M61 10 L57 24 L63 30 L57 45" stroke={p.outline} strokeWidth={1.2} fill="none" />
    <path d="M38 47 Q36.5 57 39 66" stroke={p.accent} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    <path d="M24 30 Q28 14 44 10" stroke={p.rim} strokeWidth={1.1} fill="none" opacity={0.6} />
  </g>
);

const Tower: Motif = ({ p, g }) => (
  <g>
    <circle cx={70} cy={24} r={24} fill={g.glow} opacity={0.75} />
    <path d="M8 98 Q18 80 34 78 L66 78 Q82 80 94 98 Z" fill={g.stone} {...ol(p, 1.4)} />
    <path d="M36 80 L38.5 34 L61.5 34 L64 80 Z" fill={g.stone} {...ol(p, 1.5)} />
    <path d="M38 44 L62 44 M37.5 56 L62.5 56 M37 68 L63 68" stroke={p.outline} strokeWidth={0.8} opacity={0.4} />
    <path d="M44 44 L44 56 M55 56 L55 68 M48 68 L48 80" stroke={p.outline} strokeWidth={0.8} opacity={0.4} />
    <rect x={34.5} y={29} width={31} height={6.5} fill={g.stone} {...ol(p, 1.2)} />
    <path d="M34.5 29 L34.5 25 L38.5 25 L38.5 29 M44 29 L44 25 L48 25 L48 29 M52 29 L52 25 L56 25 L56 29 M61.5 29 L61.5 25 L65.5 25 L65.5 29" fill={g.stone} stroke={p.outline} strokeWidth={1} />
    <path d="M36 25 L50 0 L64 25 Z" fill={g.shadow} {...ol(p, 1.4)} />
    <path d="M50 0 L40 23" stroke={p.rim} strokeWidth={0.9} opacity={0.5} />
    <path d="M62 50 L72 50 L71 66 L63 66 Z" fill={g.stone} {...ol(p, 1.2)} />
    <path d="M60.5 50 L67 38 L73.5 50 Z" fill={g.shadow} {...ol(p, 1.1)} />
    {[
      ['M46.5 49 L46.5 41 Q50 36 53.5 41 L53.5 49 Z', 1],
      ['M43 64 L43 59 Q45 56 47 59 L47 64 Z', 0.8],
      ['M65.5 60 L65.5 55 Q67 53 68.5 55 L68.5 60 Z', 0.8],
    ].map(([d, o]) => (
      <g key={d as string}>
        <path d={d as string} fill={p.accent} opacity={o as number} />
        <path d={d as string} fill="none" stroke={p.accent} strokeWidth={3} opacity={0.25} />
      </g>
    ))}
    <path d="M39 36 L37.5 78" stroke={p.rim} strokeWidth={0.9} opacity={0.45} />
  </g>
);

const Wing: Motif = ({ p, g }) => {
  // Arm (leading edge) as quadratic bezier from shoulder to wrist.
  const P0 = [12, 74];
  const P1 = [26, 26];
  const P2 = [60, 14];
  const at = (t: number) => [
    (1 - t) * (1 - t) * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0],
    (1 - t) * (1 - t) * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1],
  ];
  const feather = (L: number, w: number) =>
    `M0 ${-w} C${f(L * 0.4)} ${f(-w * 1.35)} ${f(L * 0.85)} ${f(-w * 0.9)} ${f(L)} 0 C${f(L * 0.86)} ${f(w * 0.6)} ${f(L * 0.4)} ${f(w * 1.1)} 0 ${w} Z`;
  const rows: ReactElement[] = [];
  const row = (n: number, t0: number, t1: number, a0: number, a1: number, l0: number, l1: number, w: number, fill: string, key: string) => {
    for (let k = n - 1; k >= 0; k--) {
      const t = t0 + ((t1 - t0) * k) / (n - 1);
      const [x, y] = at(t);
      const a = a0 + ((a1 - a0) * k) / (n - 1);
      const L = l0 + ((l1 - l0) * k) / (n - 1);
      rows.push(
        <g key={`${key}${k}`} transform={`translate(${f(x)} ${f(y)}) rotate(${f(a)})`}>
          <path d={feather(L, w)} fill={fill} stroke={p.outline} strokeWidth={1.1} strokeLinejoin="round" />
          <path d={`M2 0 L${f(L * 0.9)} 0`} stroke={p.dark} strokeWidth={0.7} opacity={0.55} />
          <path d={`M2 ${f(-w * 0.6)} Q${f(L * 0.4)} ${f(-w * 1.05)} ${f(L * 0.8)} ${f(-w * 0.5)}`} stroke={p.rim} strokeWidth={0.7} fill="none" opacity={0.5} />
        </g>,
      );
    }
  };
  row(10, 0.12, 0.98, 96, 8, 30, 64, 5.2, g.bone, 'p');
  row(8, 0.1, 0.9, 92, 22, 20, 38, 5, g.metal, 's');
  row(7, 0.08, 0.82, 86, 34, 12, 22, 4.6, g.metal, 'c');
  return (
    <g>
      <circle cx={52} cy={50} r={44} fill={g.glow} opacity={0.6} />
      <g transform="translate(50 50) scale(.84) translate(-64 -54)">
      {rows}
      <path d={`M${P0[0]} ${P0[1]} Q${P1[0]} ${P1[1]} ${P2[0]} ${P2[1]}`} stroke={p.outline} strokeWidth={7} fill="none" strokeLinecap="round" />
      <path d={`M${P0[0]} ${P0[1]} Q${P1[0]} ${P1[1]} ${P2[0]} ${P2[1]}`} stroke={g.metalV} strokeWidth={4.4} fill="none" strokeLinecap="round" />
      <path d={`M${P0[0] - 1} ${P0[1] - 2} Q${P1[0] - 1} ${P1[1] - 2} ${P2[0]} ${P2[1] - 1.5}`} stroke={p.rim} strokeWidth={1} fill="none" opacity={0.7} />
      </g>
      <g transform="translate(84 84) rotate(40)">
        <path d={feather(13, 2.4)} fill={g.bone} stroke={p.outline} strokeWidth={0.8} />
      </g>
      <g transform="translate(14 90) rotate(-10)">
        <path d={feather(9, 1.8)} fill={g.bone} stroke={p.outline} strokeWidth={0.7} />
      </g>
    </g>
  );
};

const Starburst: Motif = ({ p, g }) => {
  const rays: ReactElement[] = [];
  for (let k = 0; k < 8; k++) {
    rays.push(<path key={`l${k}`} d="M50 50 L45.5 46 L50 0 L54.5 46 Z" transform={`rotate(${k * 45} 50 50)`} fill={p.accent} opacity={0.9} />);
    rays.push(<path key={`s${k}`} d="M50 50 L47.5 46 L50 18 L52.5 46 Z" transform={`rotate(${k * 45 + 22.5} 50 50)`} fill={p.hot} opacity={0.7} />);
  }
  const shards: Array<[number, number, number]> = [
    [16, 22, 20],
    [84, 18, -30],
    [88, 74, 60],
    [12, 80, -50],
    [50, 94, 10],
  ];
  return (
    <g>
      <circle cx={50} cy={50} r={48} fill={g.glow} />
      {rays}
      <circle cx={50} cy={50} r={16} fill={g.fireCore} />
      <circle cx={50} cy={50} r={6} fill={p.hot} />
      {shards.map(([x, y, r]) => (
        <path key={`${x}-${y}`} d="M0 -4 L2 2 L-2 2 Z" transform={`translate(${x} ${y}) rotate(${r}) scale(1.3)`} fill={p.light} stroke={p.outline} strokeWidth={0.5} />
      ))}
    </g>
  );
};

const Whirl: Motif = ({ p, g }) => {
  const arcs: ReactElement[] = [];
  for (let k = 0; k < 5; k++) {
    const r = 42 - k * 7.5;
    const a0 = k * 52 * (Math.PI / 180);
    const a1 = a0 + 230 * (Math.PI / 180);
    const x0 = 50 + Math.cos(a0) * r;
    const y0 = 50 + Math.sin(a0) * r;
    const x1 = 50 + Math.cos(a1) * r;
    const y1 = 50 + Math.sin(a1) * r;
    const d = `M${f(x0)} ${f(y0)} A${r} ${r} 0 1 1 ${f(x1)} ${f(y1)}`;
    arcs.push(
      <g key={k}>
        <path d={d} stroke={p.accent} strokeWidth={8 - k} fill="none" opacity={0.15} strokeLinecap="round" />
        <path d={d} stroke={k % 2 ? p.light : p.accent} strokeWidth={4.2 - k * 0.6} fill="none" opacity={0.92 - k * 0.1} strokeLinecap="round" />
        <path d="M0 -4.5 L11 0 L0 4.5 Z" transform={`translate(${f(x1)} ${f(y1)}) rotate(${f((a1 * 180) / Math.PI + 90)})`} fill={g.blade} stroke={p.outline} strokeWidth={0.9} strokeLinejoin="round" />
      </g>,
    );
  }
  return (
    <g>
      <circle cx={50} cy={50} r={46} fill={g.glow} opacity={0.55} />
      {arcs}
      <circle cx={50} cy={50} r={7} fill={p.outline} />
      <circle cx={50} cy={50} r={3} fill={p.hot} />
      {[
        [12, 30],
        [88, 64],
        [26, 88],
        [80, 14],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r={1.3} fill={p.ember} />
      ))}
    </g>
  );
};

const Coffin: Motif = ({ p, g }) => (
  <g>
    <ellipse cx={50} cy={52} rx={40} ry={46} fill={g.glow} opacity={0.55} />
    <g transform="rotate(-8 50 50)">
      <path d="M38 3 L62 3 L75 28 L66 97 L34 97 L25 28 Z" fill={g.wood} {...ol(p, 1.7)} />
      <path d="M40 9 L60 9 L69 29 L61.5 91 L38.5 91 L31 29 Z" fill="none" stroke={p.outline} strokeWidth={1.1} opacity={0.6} />
      <path d="M38 4.5 L27 28 L35 95" stroke={p.rim} strokeWidth={0.9} fill="none" opacity={0.45} />
      <path d="M26 30 L74 30 M29.5 62 L70.5 62" stroke={p.outline} strokeWidth={4.4} />
      <path d="M26 30 L74 30 M29.5 62 L70.5 62" stroke={g.metal} strokeWidth={2.6} />
      <path d="M50 32 L50 76 M39 46 L61 46" stroke={p.accent} strokeWidth={7} opacity={0.22} strokeLinecap="round" />
      <path d="M50 32 L50 76 M39 46 L61 46" stroke={p.accent} strokeWidth={2.8} strokeLinecap="round" />
      <path d="M43 79 L48 84 L45 89 L49 94" stroke={p.hot} strokeWidth={1.3} fill="none" />
      <path d="M43 79 L48 84 L45 89 L49 94" stroke={p.accent} strokeWidth={4} fill="none" opacity={0.3} />
      {[
        [30, 30],
        [70, 30],
        [33, 62],
        [67, 62],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={1.4} fill={p.light} />
      ))}
    </g>
  </g>
);

const Cauldron: Motif = ({ p, g }) => (
  <g>
    <ellipse cx={50} cy={36} rx={40} ry={28} fill={g.glow} opacity={0.85} />
    <path d="M36 32 C30 22 40 16 34 6 M52 30 C58 20 48 12 56 2 M66 32 C72 24 64 18 70 10" stroke={p.accent} strokeWidth={2.4} fill="none" opacity={0.45} strokeLinecap="round" />
    <path d="M30 90 L26 98 M70 90 L74 98 M50 92 L50 99" stroke={p.outline} strokeWidth={4} strokeLinecap="round" />
    <path d="M38 96 C36 90 40 86 42 82 C44 86 46 90 44 96 Z M58 96 C56 90 60 86 62 82 C64 86 66 90 64 96 Z" fill={g.fire} />
    <path d="M15 42 Q12 80 36 90 L64 90 Q88 80 85 42 Z" fill={g.shadow} {...ol(p, 1.6)} />
    <path d="M18 48 Q18 74 34 84" stroke={p.rim} strokeWidth={1.3} fill="none" opacity={0.5} />
    <path d="M20 64 Q50 72 80 64" stroke={p.outline} strokeWidth={1} fill="none" opacity={0.6} />
    <circle cx={12} cy={52} r={5} fill="none" stroke={p.outline} strokeWidth={3.2} />
    <circle cx={88} cy={52} r={5} fill="none" stroke={p.outline} strokeWidth={3.2} />
    <ellipse cx={50} cy={42} rx={36} ry={7.5} fill={g.metal} {...ol(p, 1.4)} />
    <ellipse cx={50} cy={42} rx={31} ry={5} fill={g.liquid} />
    {[
      [38, 41, 2.4],
      [54, 43, 3],
      [64, 40, 1.8],
      [46, 34, 1.6],
      [58, 30, 1.3],
      [42, 26, 1.1],
    ].map(([x, y, r]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="none" stroke={p.hot} strokeWidth={0.9} opacity={0.85} />
    ))}
  </g>
);

const Key: Motif = ({ p, g }) => (
  <g transform="rotate(-40 50 50)">
    <circle cx={50} cy={22} r={18} fill={g.glow} opacity={0.7} />
    <circle cx={50} cy={20} r={13.5} fill="none" stroke={p.outline} strokeWidth={7.4} />
    <circle cx={50} cy={20} r={13.5} fill="none" stroke={g.metal} strokeWidth={4.8} />
    <path d="M38 14 A13.5 13.5 0 0 1 52 6.6" stroke={p.rim} strokeWidth={1.1} fill="none" opacity={0.7} />
    <path d="M50 11 L50 29 M41 20 L59 20" stroke={p.outline} strokeWidth={3.6} />
    <path d="M50 11 L50 29 M41 20 L59 20" stroke={g.metal} strokeWidth={2} />
    <circle cx={50} cy={20} r={3} fill={p.accent} {...ol(p, 0.8)} />
    <rect x={46.8} y={33} width={6.4} height={56} rx={1.5} fill={g.metal} {...ol(p, 1.3)} />
    <path d="M48.3 36 L48.3 86" stroke={p.rim} strokeWidth={0.8} opacity={0.6} />
    <rect x={44.5} y={33} width={11} height={4.5} rx={1.2} fill={g.metalV} {...ol(p, 1.1)} />
    <rect x={45} y={47} width={10} height={3.4} rx={1} fill={g.metalV} {...ol(p, 1)} />
    <path d="M53 70 L67 70 L67 76.5 L61.5 76.5 L61.5 80.5 L67 80.5 L67 89 L53 89 Z" fill={g.metal} {...ol(p, 1.3)} />
    <circle cx={50} cy={89} r={3.6} fill={g.metal} {...ol(p, 1.1)} />
  </g>
);

const Chest: Motif = ({ p, g }) => (
  <g>
    <ellipse cx={50} cy={44} rx={40} ry={26} fill={g.glow} opacity={0.9} />
    {[-30, -12, 8, 26].map((a) => (
      <path key={a} d="M50 46 L46 0 L54 0 Z" transform={`rotate(${a} 50 46)`} fill={p.accent} opacity={0.22} />
    ))}
    <rect x={15} y={49} width={70} height={40} rx={3} fill={g.wood} {...ol(p, 1.7)} />
    <path d="M15 62 L85 62 M15 76 L85 76" stroke={p.outline} strokeWidth={0.8} opacity={0.45} />
    <rect x={14} y={43.5} width={72} height={6} fill={p.hot} />
    <rect x={14} y={43.5} width={72} height={6} fill={p.accent} opacity={0.6} />
    <path d="M14 44 Q14 21 50 19 Q86 21 86 44 Z" fill={g.wood} {...ol(p, 1.7)} />
    <path d="M18 40 Q20 25 48 22" stroke={p.rim} strokeWidth={1} fill="none" opacity={0.5} />
    <path d="M27 49 L27 89 M73 49 L73 89" stroke={p.outline} strokeWidth={7.6} />
    <path d="M27 49 L27 89 M73 49 L73 89" stroke={g.metal} strokeWidth={5.4} />
    <path d="M27 44 L27 23 M73 44 L73 23" stroke={p.outline} strokeWidth={7.6} />
    <path d="M27 44 L27 23 M73 44 L73 23" stroke={g.metal} strokeWidth={5.4} />
    <rect x={43} y={50} width={14} height={15} rx={2.5} fill={g.metal} {...ol(p, 1.3)} />
    <path d="M50 54.5 A2.2 2.2 0 1 1 49.9 54.5 Z M49 57 L48 62 L52 62 L51 57 Z" fill={p.outline} />
    {[
      [24, 92, 6],
      [34, 95, 5],
      [78, 93, 5.5],
    ].map(([x, y, r]) => (
      <ellipse key={x} cx={x} cy={y} rx={r} ry={r * 0.42} fill={g.gold} {...ol(p, 0.9)} />
    ))}
  </g>
);

const Dice: Motif = ({ p, g }) => {
  const die = (cx: number, cy: number, s: number, rot: number, key: string) => {
    const t = `M${cx} ${cy - s} L${cx + s * 0.87} ${cy - s * 0.5} L${cx} ${cy} L${cx - s * 0.87} ${cy - s * 0.5} Z`;
    const l = `M${cx - s * 0.87} ${cy - s * 0.5} L${cx} ${cy} L${cx} ${cy + s} L${cx - s * 0.87} ${cy + s * 0.5} Z`;
    const r = `M${cx} ${cy} L${cx + s * 0.87} ${cy - s * 0.5} L${cx + s * 0.87} ${cy + s * 0.5} L${cx} ${cy + s} Z`;
    const pip = (x: number, y: number, a: number, red = false) => (
      <ellipse cx={f(x)} cy={f(y)} rx={f(s * 0.09)} ry={f(s * 0.13)} transform={`rotate(${a} ${f(x)} ${f(y)})`} fill={red ? '#b3262f' : p.outline} />
    );
    return (
      <g key={key} transform={`rotate(${rot} ${cx} ${cy})`}>
        <path d={t} fill="#f6efe0" stroke={p.outline} strokeWidth={1.5} strokeLinejoin="round" />
        <path d={l} fill="#cfc3aa" stroke={p.outline} strokeWidth={1.5} strokeLinejoin="round" />
        <path d={r} fill="#8f8470" stroke={p.outline} strokeWidth={1.5} strokeLinejoin="round" />
        <ellipse cx={cx} cy={f(cy - s * 0.5)} rx={f(s * 0.2)} ry={f(s * 0.12)} fill="#b3262f" />
        {pip(cx - s * 0.6, cy - s * 0.05, -30)}
        {pip(cx - s * 0.27, cy + s * 0.55, -30)}
        {pip(cx + s * 0.25, cy + s * 0.05, 30)}
        {pip(cx + s * 0.44, cy + s * 0.25, 30)}
        {pip(cx + s * 0.62, cy + s * 0.45, 30)}
        <path d={`M${cx - s * 0.8} ${cy - s * 0.46} L${f(cx - s * 0.05)} ${f(cy - s * 0.95)}`} stroke={p.rim} strokeWidth={0.9} opacity={0.5} />
      </g>
    );
  };
  return (
    <g>
      <circle cx={50} cy={54} r={40} fill={g.glow} opacity={0.55} />
      {die(70, 36, 17, 14, 'b')}
      {die(40, 62, 27, -6, 'a')}
    </g>
  );
};

const Coin: Motif = ({ p, g }) => {
  const beads: ReactElement[] = [];
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    beads.push(<circle key={k} cx={f(58 + Math.cos(a) * 24.5)} cy={f(46 + Math.sin(a) * 24.5)} r={0.9} fill={p.outline} opacity={0.55} />);
  }
  const stack = [80, 74, 68, 62];
  return (
    <g>
      <circle cx={52} cy={52} r={42} fill={g.glow} opacity={0.55} />
      {stack.map((y) => (
        <g key={y}>
          <path d={`M10 ${y} L10 ${y + 5} A16 6 0 0 0 42 ${y + 5} L42 ${y} Z`} fill="#8a6a2a" stroke={p.outline} strokeWidth={1.1} />
          <ellipse cx={26} cy={y} rx={16} ry={6} fill={g.gold} stroke={p.outline} strokeWidth={1.1} />
        </g>
      ))}
      <ellipse cx={58} cy={48.5} rx={28} ry={28} fill="#6a4c1a" stroke={p.outline} strokeWidth={1.4} />
      <circle cx={58} cy={46} r={28} fill={g.gold} stroke={p.outline} strokeWidth={1.6} />
      <circle cx={58} cy={46} r={21.5} fill="none" stroke="#7a5a1c" strokeWidth={1.4} />
      {beads}
      <path d="M46 54 L44 38 L51 45 L58 33 L65 45 L72 38 L70 54 Z" fill="#b88a3a" stroke="#5a3e12" strokeWidth={1.3} strokeLinejoin="round" />
      <path d="M46 57 L70 57" stroke="#5a3e12" strokeWidth={2} />
      <path d="M36 34 A26 26 0 0 1 56 20" stroke="#fff6d8" strokeWidth={1.8} fill="none" opacity={0.75} strokeLinecap="round" />
    </g>
  );
};

const Mirror: Motif = ({ p, g }) => (
  <g>
    <circle cx={50} cy={44} r={42} fill={g.glow} opacity={0.6} />
    <path d="M45 76 L55 76 L54.5 93 Q50 98 45.5 93 Z" fill={g.gold} {...ol(p, 1.3)} />
    <path d="M38 6 Q50 -3 62 6 Q57 10 50 8.5 Q43 10 38 6 Z" fill={g.gold} {...ol(p, 1.1)} />
    <ellipse cx={50} cy={42} rx={28.5} ry={36} fill={g.gold} {...ol(p, 1.7)} />
    <ellipse cx={50} cy={42} rx={22.5} ry={30} fill={g.metalV} {...ol(p, 1.3)} />
    <ellipse cx={50} cy={42} rx={22.5} ry={30} fill={p.dark} opacity={0.55} />
    <ellipse cx={50} cy={44} rx={12} ry={16} fill={g.glow} opacity={0.9} />
    <circle cx={45} cy={40} r={1.8} fill={p.hot} />
    <circle cx={55} cy={40} r={1.8} fill={p.hot} />
    <path d="M45.5 51 Q50 53.5 54.5 51" stroke={p.hot} strokeWidth={0.9} fill="none" opacity={0.7} />
    <path d="M36 22 L44 34 L41 44 L50 55 M44 34 L57 30 M50 55 L62 60" stroke={p.rim} strokeWidth={0.8} fill="none" opacity={0.8} />
    <path d="M33 30 L43 19 L46 22 L36 33 Z" fill="#fff" opacity={0.3} />
    <path d="M24 26 Q27 10 44 7" stroke="#fff6d8" strokeWidth={1.1} fill="none" opacity={0.6} />
    {[
      [21.5, 42],
      [78.5, 42],
      [50, 78],
    ].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r={2.4} fill={p.accent} {...ol(p, 0.7)} />
    ))}
  </g>
);

const Banner: Motif = ({ p, g }) => (
  <g>
    <circle cx={54} cy={44} r={40} fill={g.glow} opacity={0.5} />
    <rect x={21} y={7} width={5} height={92} rx={1.5} fill={g.wood} {...ol(p, 1.3)} />
    <path d="M23.5 0 L28 9 L19 9 Z" fill={g.metal} {...ol(p, 1)} />
    <rect x={19} y={12} width={62} height={4} rx={1.5} fill={g.metal} {...ol(p, 1.1)} />
    <path d="M26 16 L79 16 L79 70 L71 62 L67 81 L59 66 L51 85 L45 68 L37 78 L33 64 L26 72 Z" fill={g.cloth} {...ol(p, 1.5)} />
    <path d="M38 18 Q40 44 36 74 M52 18 Q55 46 50 82 M66 18 Q64 44 67 78" stroke={p.outline} strokeWidth={2.4} fill="none" opacity={0.25} />
    <path d="M44 18 Q46 44 43 70 M59 18 Q61 44 58 70" stroke={p.rim} strokeWidth={0.9} fill="none" opacity={0.3} />
    <circle cx={52.5} cy={40} r={11} fill={g.glow} />
    <path d="M52.5 28 C56 34 61 37 60 44 C59.5 49 56 52 52.5 52 C49 52 45.5 49 45 44 C44.5 39 48 36 49.5 32 C50.5 35 51.5 36 52.5 37 Z" fill={p.accent} {...ol(p, 1)} />
    <path d="M52.5 40 C54.5 43 55 46 52.5 49 C50 46 50.5 43 52.5 40 Z" fill={p.hot} />
    <ellipse cx={70} cy={56} rx={2.6} ry={1.8} fill={p.outline} />
    <ellipse cx={70} cy={56} rx={3.4} ry={2.5} fill="none" stroke={p.ember} strokeWidth={0.6} />
    <path d="M81 16 L81 26 M19 16 L19 24" stroke={p.accent} strokeWidth={1.2} />
  </g>
);

export const MOTIFS: Record<MotifId, Motif> = {
  sword: Sword,
  twin_swords: TwinSwords,
  greatsword: Greatsword,
  shield: Shield,
  tower_shield: TowerShield,
  helm: Helm,
  gauntlet: Gauntlet,
  spear: Spear,
  axe: Axe,
  scythe: Scythe,
  dagger: Dagger,
  claw: Claw,
  flame: Flame,
  flame_ring: FlameRing,
  ember_orb: EmberOrb,
  skull: Skull,
  skull_flame: SkullFlame,
  bone: Bone,
  ribcage: Ribcage,
  heart: Heart,
  blood_drop: BloodDrop,
  chalice: Chalice,
  eye: Eye,
  veil_eye: VeilEye,
  moon: Moon,
  eclipse: Eclipse,
  rune_circle: RuneCircle,
  tome: Tome,
  vial: Vial,
  censer: Censer,
  chains: Chains,
  crown: Crown,
  broken_crown: BrokenCrown,
  hourglass: Hourglass,
  candle: Candle,
  lantern: Lantern,
  raven: Raven,
  serpent: Serpent,
  thorn_vine: ThornVine,
  spores: Spores,
  hand: Hand,
  mask: Mask,
  tower: Tower,
  wing: Wing,
  starburst: Starburst,
  whirl: Whirl,
  coffin: Coffin,
  cauldron: Cauldron,
  key: Key,
  chest: Chest,
  dice: Dice,
  coin: Coin,
  mirror: Mirror,
  banner: Banner,
};
