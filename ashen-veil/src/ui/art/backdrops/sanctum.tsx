import type { FC } from 'react';
import type { ArtProps } from '../types';
import { useSvgId } from '../useSvgId';
import { BackdropSvg, FogBank, Particles, Vignette, rng, scatter } from './shared';

const C = { x: 800, y: 390 };
const FLOOR_Y = 644;

const lens = (w: number, top: number, bottom: number) =>
  `M${C.x} ${top} C${C.x + w} ${top + (bottom - top) * 0.3} ${C.x + w} ${top + (bottom - top) * 0.7} ${C.x} ${bottom} C${C.x - w} ${top + (bottom - top) * 0.7} ${C.x - w} ${top + (bottom - top) * 0.3} ${C.x} ${top} Z`;

/** Pointed vault rib (stroke-only) spanning the nave. */
const vault = (halfW: number, top: number, bottom: number) =>
  `M${C.x - halfW} ${bottom} L${C.x - halfW} ${top + halfW * 0.55} Q${C.x - halfW} ${top + halfW * 0.08} ${C.x} ${top} Q${C.x + halfW} ${top + halfW * 0.08} ${C.x + halfW} ${top + halfW * 0.55} L${C.x + halfW} ${bottom}`;

interface Pillar {
  x: number;
  w: number;
  top: number;
  bottom: number;
  shade: string;
  side: -1 | 1;
}

const PILLARS: Pillar[] = [
  { x: 548, w: 56, top: 170, bottom: 648, shade: '#1d1529', side: -1 },
  { x: 1052, w: 56, top: 170, bottom: 648, shade: '#1d1529', side: 1 },
  { x: 380, w: 96, top: 90, bottom: 664, shade: '#140e1e', side: -1 },
  { x: 1220, w: 96, top: 90, bottom: 664, shade: '#140e1e', side: 1 },
  { x: 140, w: 200, top: -20, bottom: 720, shade: '#0b0712', side: -1 },
  { x: 1460, w: 200, top: -20, bottom: 720, shade: '#0b0712', side: 1 },
];

const SHARDS = (() => {
  const r = rng(53);
  return Array.from({ length: 16 }, () => {
    const a = r() * Math.PI * 2;
    const dist = 150 + r() * 260;
    const x = C.x + Math.cos(a) * dist * 1.2;
    const y = C.y + Math.sin(a) * dist * 0.7;
    const s = 6 + r() * 16;
    const rot = r() * 360;
    return { x: Math.round(x), y: Math.round(y), s: Math.round(s), rot: Math.round(rot), lit: Math.cos(a) };
  });
})();

const MOTES = scatter(61, 80, { x0: 300, x1: 1300, y0: 80, y1: 860 }, 0.6, 2.2);

export const SanctumBackdrop: FC<ArtProps> = (props) => {
  const id = useSvgId();
  return (
    <BackdropSvg {...props}>
      <defs>
        <radialGradient id={id('bg')} cx="0.5" cy="0.43" r="0.75">
          <stop offset="0" stopColor="#2e2244" />
          <stop offset="0.35" stopColor="#140e20" />
          <stop offset="1" stopColor="#05030a" />
        </radialGradient>
        <radialGradient id={id('aura')}>
          <stop offset="0" stopColor="#bff4ec" stopOpacity="0.45" />
          <stop offset="0.25" stopColor="#3fb6a8" stopOpacity="0.2" />
          <stop offset="0.6" stopColor="#6a4c93" stopOpacity="0.1" />
          <stop offset="1" stopColor="#4a3566" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('tearCore')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.2" />
          <stop offset="0.5" stopColor="#ffffff" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id={id('floor')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#140e20" />
          <stop offset="1" stopColor="#040208" />
        </linearGradient>
        <linearGradient id={id('reflect')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fe0d4" stopOpacity="0.4" />
          <stop offset="1" stopColor="#7fe0d4" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('pillarL')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.5" />
          <stop offset="0.75" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#8a6ac8" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id={id('pillarR')} x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.5" />
          <stop offset="0.75" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#7fe0d4" stopOpacity="0.22" />
        </linearGradient>
        <filter id={id('blur')} x="-50%" y="-20%" width="200%" height="140%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
      </defs>

      <rect x={0} y={0} width={1600} height={900} fill={`url(#${id('bg')})`} />

      {/* vault ribs */}
      <g fill="none" strokeLinecap="round">
        {[
          [760, -40, 22, '#0d0916'],
          [600, 20, 18, '#120c1c'],
          [470, 80, 14, '#160f22'],
          [360, 130, 10, '#1b1328'],
          [270, 170, 7, '#21172f'],
        ].map(([hw, top, sw, col]) => (
          <g key={hw as number}>
            <path d={vault(hw as number, top as number, FLOOR_Y)} stroke={col as string} strokeWidth={sw as number} />
            <path d={vault(hw as number, (top as number) + (sw as number) * 0.4, FLOOR_Y)} stroke="#6a4c93" strokeWidth="1.2" opacity="0.25" />
          </g>
        ))}
      </g>

      {/* the tear */}
      <ellipse cx={C.x} cy={C.y} rx={520} ry={380} fill={`url(#${id('aura')})`} />
      <g className="av-rays" fill="#bff4ec">
        {Array.from({ length: 14 }, (_, i) => {
          const a = (i / 14) * Math.PI * 2 + 0.2;
          const w = 0.025 + (i % 3) * 0.012;
          const len = 900;
          const p = (k: number) => `${(C.x + Math.cos(a + k) * len).toFixed(0)} ${(C.y + Math.sin(a + k) * len * 0.8).toFixed(0)}`;
          return <path key={i} d={`M${C.x} ${C.y} L${p(-w)} L${p(w)} Z`} opacity={0.018 + (i % 4) * 0.007} />;
        })}
      </g>
      <path d={lens(70, 110, 670)} fill="#6a4c93" opacity="0.3" filter={`url(#${id('blur')})`} />
      <path d={lens(40, 130, 650)} fill="#3fb6a8" opacity="0.45" filter={`url(#${id('blur')})`} />
      <path d={lens(18, 150, 630)} fill="#bff4ec" opacity="0.8" />
      <path d={lens(7, 170, 610)} fill={`url(#${id('tearCore')})`} />
      <g fill="none" stroke="#bff4ec" strokeLinecap="round" opacity="0.55">
        <path d="M806 250 L840 226 L852 236 L884 210" strokeWidth="1.4" />
        <path d="M794 300 L760 286 L748 298 L716 280" strokeWidth="1.2" />
        <path d="M806 480 L838 500 L834 516 L866 540" strokeWidth="1.2" />
        <path d="M794 540 L770 566 L774 580" strokeWidth="1" />
      </g>

      {/* floating shards lit by the tear */}
      {SHARDS.map((s, i) => (
        <g key={i} transform={`translate(${s.x} ${s.y}) rotate(${s.rot})`}>
          <path d={`M0 ${-s.s} L${s.s * 0.5} ${-s.s * 0.1} L${s.s * 0.2} ${s.s * 0.8} L${-s.s * 0.45} ${s.s * 0.2} Z`} fill="#120c1c" />
          <path
            d={`M0 ${-s.s} L${s.s * 0.5} ${-s.s * 0.1} L${s.s * 0.2} ${s.s * 0.8}`}
            fill="none"
            stroke={s.lit > 0 ? '#7fe0d4' : '#8a6ac8'}
            strokeWidth="1.2"
            opacity="0.6"
          />
        </g>
      ))}

      {/* floor */}
      <rect x={0} y={FLOOR_Y} width={1600} height={260} fill={`url(#${id('floor')})`} />
      <path d={lens(26, FLOOR_Y, 900)} fill={`url(#${id('reflect')})`} />
      <rect x={C.x - 2} y={FLOOR_Y} width={4} height={200} fill={`url(#${id('reflect')})`} />
      <g stroke="#3a2c50" strokeWidth="1" opacity="0.22">
        {Array.from({ length: 17 }, (_, i) => {
          const bx = -1600 + i * 300;
          return <path key={i} d={`M${C.x} ${FLOOR_Y} L${bx} 900`} />;
        })}
        {[656, 676, 706, 750, 812, 900].map((y) => (
          <path key={y} d={`M0 ${y} L1600 ${y}`} opacity={0.3 + (y - FLOOR_Y) / 600} />
        ))}
      </g>
      <path d={`M0 ${FLOOR_Y} L1600 ${FLOOR_Y}`} stroke="#6a4c93" strokeWidth="1.4" opacity="0.4" />

      {/* pillars, far to near */}
      {PILLARS.map((p) => {
        const x0 = p.x - p.w / 2;
        const cap = p.w * 0.18;
        return (
          <g key={p.x}>
            <rect x={x0} y={p.top} width={p.w} height={p.bottom - p.top} fill={p.shade} />
            <rect x={x0 - p.w * 0.12} y={p.top + p.w * 0.1} width={p.w * 1.24} height={cap} fill={p.shade} />
            <rect x={x0 - p.w * 0.14} y={p.bottom - cap * 1.2} width={p.w * 1.28} height={cap * 1.2} fill={p.shade} />
            <rect x={x0} y={p.top} width={p.w} height={p.bottom - p.top} fill={`url(#${id(p.side < 0 ? 'pillarL' : 'pillarR')})`} />
            <g stroke="#000" strokeWidth={Math.max(1, p.w / 60)} opacity="0.35">
              {[0.25, 0.5, 0.75].map((k) => (
                <path key={k} d={`M${x0 + p.w * k} ${p.top + p.w * 0.1 + cap} L${x0 + p.w * k} ${p.bottom - cap * 1.2}`} />
              ))}
            </g>
            {/* reflection on the polished floor */}
            <rect
              x={x0}
              y={p.bottom}
              width={p.w}
              height={Math.min(160, (p.bottom - p.top) * 0.3)}
              fill={p.side < 0 ? '#8a6ac8' : '#7fe0d4'}
              opacity="0.04"
            />
          </g>
        );
      })}

      <g className="av-fog-a">
        <FogBank gid={id('fogA')} seed={71} y={630} spread={50} color="#8a6ac8" opacity={0.14} count={8} />
      </g>
      <g className="av-fog-b">
        <FogBank gid={id('fogB')} seed={73} y={820} spread={70} color="#4a3566" opacity={0.2} count={7} />
      </g>
      <Particles points={MOTES} color="#d8fff8" glow="#7fe0d4" />
      <Vignette gid={id('vig')} strength={0.85} />
    </BackdropSvg>
  );
};
