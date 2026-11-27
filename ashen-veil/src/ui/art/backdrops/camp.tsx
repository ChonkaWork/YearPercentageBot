import type { FC } from 'react';
import type { ArtProps } from '../types';
import { useSvgId } from '../useSvgId';
import { BackdropSvg, FogBank, Particles, Vignette, gothicArch, ridge, rng, scatter } from './shared';

const FIRE = { x: 800, y: 742 };
const FLOOR_Y = 640;
const ARCH = gothicArch(800, 96, 470, FLOOR_Y + 2);
const WALL = `M-10 -10 L1610 -10 L1610 ${FLOOR_Y + 2} L-10 ${FLOOR_Y + 2} Z ${ARCH}`;
const HILLS = ridge(131, 560, 22, 10, { x0: 540, x1: 1060, bottom: FLOOR_Y + 2 });

/** Staggered masonry courses for the chapel wall. */
const MASONRY = (() => {
  const r = rng(137);
  let d = '';
  for (let y = 30; y < FLOOR_Y; y += 44) d += `M0 ${y} L1600 ${y} `;
  for (let row = 0, y = 30; y < FLOOR_Y; y += 44, row++) {
    for (let x = (row % 2) * 60 + r() * 20; x < 1600; x += 110 + r() * 30) d += `M${Math.round(x)} ${y} L${Math.round(x)} ${y + 44} `;
  }
  return d;
})();

const STONES = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2;
  return { x: FIRE.x + Math.cos(a) * 74, y: FIRE.y + 10 + Math.sin(a) * 18, rx: 13 + (i % 3) * 3, ry: 8 + (i % 2) * 2, front: Math.sin(a) > 0 };
});

const SPARKS = scatter(141, 46, { x0: 700, x1: 900, y0: 360, y1: 700 }, 0.6, 2.2);
const STARS = scatter(143, 60, { x0: 560, x1: 1040, y0: 60, y1: 520 }, 0.5, 1.4);

const SMOKE = Array.from({ length: 10 }, (_, k) => {
  const t = k / 9;
  return [FIRE.x + Math.sin(t * 4) * 26 + t * 40, FIRE.y - 80 - t * 560, 24 + t * 80, 26 + t * 40, 0.4 - t * 0.32] as const;
});

export const CampBackdrop: FC<ArtProps> = (props) => {
  const id = useSvgId();
  return (
    <BackdropSvg {...props}>
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#05060c" />
          <stop offset="0.6" stopColor="#10142a" />
          <stop offset="1" stopColor="#1c1c30" />
        </linearGradient>
        <radialGradient id={id('warm')} cx={FIRE.x} cy={FIRE.y} r="900" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f0a040" stopOpacity="0.55" />
          <stop offset="0.25" stopColor="#d0702a" stopOpacity="0.28" />
          <stop offset="0.6" stopColor="#8e1f2a" stopOpacity="0.08" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('floor')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a1214" />
          <stop offset="1" stopColor="#08060a" />
        </linearGradient>
        <radialGradient id={id('pool')}>
          <stop offset="0" stopColor="#ffb060" stopOpacity="0.55" />
          <stop offset="0.4" stopColor="#d0702a" stopOpacity="0.2" />
          <stop offset="1" stopColor="#d0702a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('smoke')}>
          <stop offset="0" stopColor="#3a3438" stopOpacity="0.8" />
          <stop offset="1" stopColor="#3a3438" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('moonShaft')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a8b8e0" stopOpacity="0.07" />
          <stop offset="1" stopColor="#a8b8e0" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('blade')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3a3440" />
          <stop offset="0.5" stopColor="#e8c87a" />
          <stop offset="1" stopColor="#5a4a40" />
        </linearGradient>
        <clipPath id={id('wallClip')}>
          <path d={WALL} clipRule="evenodd" />
        </clipPath>
        <filter id={id('flameBlur')} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>

      {/* night sky through the broken arch */}
      <rect x={0} y={0} width={1600} height={FLOOR_Y + 2} fill={`url(#${id('sky')})`} />
      <Particles points={STARS} color="#d8dcf0" />
      <circle cx={960} cy={220} r={30} fill="#e8e4d8" />
      <circle cx={972} cy={212} r={28} fill="#0b0d1c" />
      <path d={HILLS} fill="#0b0c16" />
      <g className="av-fog-a">
        <FogBank gid={id('fogA')} seed={151} y={570} spread={40} color="#6a7090" opacity={0.14} count={6} />
      </g>

      {/* chapel wall */}
      <path d={WALL} fill="#130e12" fillRule="evenodd" />
      <g clipPath={`url(#${id('wallClip')})`}>
        <path d={MASONRY} stroke="#000" strokeWidth="2" opacity="0.45" fill="none" />
        <path d={MASONRY} stroke="#d0702a" strokeWidth="0.8" opacity="0.08" fill="none" transform="translate(1 1.5)" />
        <rect x={0} y={0} width={1600} height={FLOOR_Y + 2} fill={`url(#${id('warm')})`} />
      </g>
      <path d={ARCH} fill="none" stroke="#e09050" strokeWidth="2" opacity="0.3" />
      {/* pilasters framing the arch */}
      {[470, 1130].map((x) => (
        <g key={x}>
          <rect x={x - 34} y={0} width={68} height={FLOOR_Y + 2} fill="#100b0f" />
          <rect x={x - 34} y={0} width={68} height={FLOOR_Y + 2} fill={`url(#${id('warm')})`} />
          <rect x={x - 44} y={120} width={88} height={18} fill="#0e0a0d" />
          <rect x={x - 46} y={FLOOR_Y - 26} width={92} height={28} fill="#0e0a0d" />
          <path d={`M${x + (x < 800 ? 34 : -34)} 0 L${x + (x < 800 ? 34 : -34)} ${FLOOR_Y}`} stroke="#f0a040" strokeWidth="1.4" opacity="0.14" />
        </g>
      ))}

      {/* moonlight shaft */}
      <g className="av-rays">
        <path d={`M880 ${FLOOR_Y} L1030 ${FLOOR_Y} L900 900 L600 900 Z`} fill={`url(#${id('moonShaft')})`} />
      </g>

      {/* floor */}
      <rect x={0} y={FLOOR_Y} width={1600} height={260} fill={`url(#${id('floor')})`} />
      <g stroke="#000" strokeWidth="1.4" opacity="0.4">
        {[660, 690, 732, 790, 870].map((y) => (
          <path key={y} d={`M0 ${y} L1600 ${y}`} />
        ))}
        {Array.from({ length: 13 }, (_, i) => {
          const bx = -1000 + i * 300;
          const sx = FIRE.x + (bx - FIRE.x) * (120 / 380);
          return <path key={i} d={`M${sx.toFixed(0)} ${FLOOR_Y} L${bx} 900`} opacity="0.6" />;
        })}
      </g>
      <rect x={0} y={FLOOR_Y} width={1600} height={260} fill={`url(#${id('warm')})`} opacity="0.8" />
      <ellipse cx={FIRE.x} cy={FIRE.y + 14} rx={460} ry={120} fill={`url(#${id('pool')})`} />

      {/* rubble: fallen pillar drum + broken saint statue */}
      <g>
        <rect x={1236} y={706} width={150} height={44} rx={6} fill="#150f12" />
        <ellipse cx={1236} cy={728} rx={14} ry={22} fill="#24181a" />
        <path d="M1240 708 L1384 708" stroke="#f0a040" strokeWidth="1.4" opacity="0.3" />
        <path d="M240 742 C236 700 262 676 292 680 C318 684 330 708 326 742 Z" fill="#150f12" />
        <path d="M262 684 C272 676 290 676 300 684" fill="none" stroke="#f0a040" strokeWidth="1.4" opacity="0.35" />
        <path d="M330 742 L346 706 L388 712 L398 742 Z" fill="#120c10" />
        <circle cx={300} cy={706} r={3} fill="#0a0709" />
      </g>

      {/* bedroll and planted sword */}
      <ellipse cx={600} cy={770} rx={70} ry={18} fill="#2a1816" />
      <path d="M534 766 C560 756 640 756 668 766" fill="none" stroke="#f0a040" strokeWidth="1.2" opacity="0.35" />
      <g transform="rotate(8 938 748)">
        <path d="M934 748 L942 748 L942 604 L938 592 L934 604 Z" fill={`url(#${id('blade')})`} />
        <rect x={922} y={598} width={32} height={6} rx={2} fill="#3a2a1e" />
        <rect x={935} y={570} width={6} height={28} fill="#2a1e16" />
        <circle cx={938} cy={566} r={5} fill="#c9a35b" />
      </g>

      {/* campfire */}
      <g transform={`translate(${FIRE.x} ${FIRE.y + 8}) scale(1.45) translate(${-FIRE.x} ${-(FIRE.y + 8)})`}>
      {STONES.filter((s) => !s.front).map((s, i) => (
        <ellipse key={`b${i}`} cx={s.x} cy={s.y} rx={s.rx} ry={s.ry} fill="#1e1416" />
      ))}
      <g>
        <path d="M748 752 L852 728 L856 738 L752 762 Z" fill="#2a1a12" />
        <path d="M752 728 L848 760 L844 770 L748 738 Z" fill="#24160e" />
        <circle cx={852} cy={733} r={5} fill="#f07a20" opacity="0.8" />
        <circle cx={750} cy={733} r={5} fill="#f07a20" opacity="0.7" />
      </g>
      <g filter={`url(#${id('flameBlur')})`}>
        <path d="M760 748 C752 700 784 690 780 640 C800 664 812 640 806 600 C834 640 846 680 842 748 Z" fill="#d0702a" opacity="0.9" />
      </g>
      <path d="M768 746 C762 706 788 698 786 656 C802 676 812 654 808 620 C830 656 840 690 834 746 Z" fill="#f07a20" />
      <path d="M780 746 C776 714 794 706 794 678 C806 694 814 676 812 652 C826 682 830 710 824 746 Z" fill="#f0a040" />
      <path d="M790 746 C788 724 800 716 800 700 C808 712 814 704 812 690 C820 710 820 730 814 746 Z" fill="#ffe2b0" />
      {STONES.filter((s) => s.front).map((s, i) => (
        <g key={`f${i}`}>
          <ellipse cx={s.x} cy={s.y} rx={s.rx} ry={s.ry} fill="#241819" />
          <path d={`M${s.x - s.rx * 0.8} ${s.y - s.ry * 0.5} Q${s.x} ${s.y - s.ry * 1.2} ${s.x + s.rx * 0.8} ${s.y - s.ry * 0.5}`} fill="none" stroke="#f0a040" strokeWidth="1.4" opacity="0.6" />
        </g>
      ))}
      </g>

      <g className="av-fog-b">
        {SMOKE.map(([x, y, rx, ry, o], k) => (
          <ellipse key={k} cx={x} cy={y} rx={rx} ry={ry} fill={`url(#${id('smoke')})`} opacity={o} />
        ))}
        <FogBank gid={id('fogB')} seed={157} y={830} spread={60} color="#3a2a2a" opacity={0.22} count={7} />
      </g>
      <Particles points={SPARKS} color="#ffd08a" glow="#f07a20" />
      <Vignette gid={id('vig')} strength={0.9} />
    </BackdropSvg>
  );
};
