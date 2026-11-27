import type { FC } from 'react';
import type { ArtProps } from '../types';
import { useSvgId } from '../useSvgId';
import {
  BackdropSvg,
  FogBank,
  Particles,
  Vignette,
  brokenTop,
  deadTree,
  gothicArch,
  ridge,
  rng,
  scatter,
  spire,
} from './shared';

const SUN = { x: 1150, y: 566 };

const FAR_RIDGE = ridge(51, 578, 12, 24);
const MID_PLAIN = ridge(57, 640, 16, 8);
const NEAR_GROUND = ridge(61, 724, 9, 7);

/** Distant broken skyline sitting on the horizon. */
const SKYLINE = (() => {
  const r = rng(71);
  const parts: string[] = [];
  let x = 20;
  while (x < 1580) {
    const kind = r();
    const w = 20 + r() * 50;
    const base = 584;
    if (kind < 0.25) {
      const h = 40 + r() * 50;
      parts.push(`M${x} ${base} L${x} ${base - h}${brokenTop(Math.floor(x), x, x + w * 0.6, base - h, 12, 4)} L${x + w * 0.6} ${base - h + 6} L${x + w * 0.6} ${base} Z`);
    } else if (kind < 0.4) {
      const h = 50 + r() * 40;
      parts.push(`M${x} ${base} L${x} ${base - h} L${x + w * 0.5} ${base - h} L${x + w * 0.5} ${base} Z`);
      parts.push(spire(x + w * 0.25, base - h, w * 0.5, 30 + r() * 30));
    } else {
      const h = 10 + r() * 18;
      parts.push(`M${x} ${base} L${x} ${base - h}${brokenTop(Math.floor(x * 3), x, x + w, base - h, 8, 5)} L${x + w} ${base - h + 4} L${x + w} ${base} Z`);
    }
    x += w + r() * 70;
  }
  return parts.join(' ');
})();

const WALL =
  'M38 716 L38 470 L52 466 L58 478 L72 462 L86 474 L100 458 L114 472 L132 476 L140 560 L160 556 L160 540 L178 540 L178 556 L200 556 L200 540 L218 540 L218 556 L240 556 L246 566 L266 560 L280 572 L300 566 L320 580 L340 574 L360 590 L380 586 L400 604 L420 600 L440 626 L470 640 L500 668 L530 690 L540 716 Z ' +
  gothicArch(260, 600, 64, 716) +
  ' ' +
  gothicArch(88, 520, 26, 580) +
  ' ' +
  gothicArch(380, 630, 22, 680);

const TOWER =
  `M1226 720 L1226 470${brokenTop(83, 1226, 1350, 440, 46, 9)} L1350 452 L1356 720 Z ` +
  gothicArch(1270, 520, 22, 580) +
  ' ' +
  gothicArch(1312, 540, 20, 596) +
  ' ' +
  gothicArch(1290, 630, 30, 720);

const TREE_LEFT = deadTree(201, 612, 734, 270, 5);
const TREE_RIGHT = deadTree(307, 1500, 790, 440, 6);
const FAR_TREES = [180, 690, 930, 1060, 1420].map((x, i) => deadTree(400 + i, x, 586, 52 + (i % 3) * 14, 3));

const RUBBLE = [
  'M620 760 L640 742 L668 746 L676 764 Z',
  'M700 768 L716 752 L734 756 L740 770 Z',
  'M140 790 L170 762 L214 770 L224 796 Z',
  'M1040 770 L1062 750 L1094 756 L1100 774 Z',
  'M1180 784 L1200 764 L1236 766 L1246 790 Z',
  'M880 748 L894 738 L912 742 L916 752 Z',
];

const CRACKS = [
  'M760 690 L800 686 L812 694 L850 690',
  'M960 670 L990 676 L1004 668 L1030 674',
  'M560 680 L586 676 L598 684',
];

const PLUMES = [330, 860, 1460].map((x, i) => {
  const r = rng(900 + i);
  return Array.from({ length: 9 }, (_, k) => {
    const t = k / 8;
    return [x + Math.sin(t * 3 + i) * 30 + t * 60, 580 - t * 460, 26 + t * 90 + r() * 20, 30 + t * 50, 0.5 - t * 0.42] as const;
  });
});

const ASH = scatter(81, 170, { x0: 0, x1: 1600, y0: 0, y1: 900 }, 0.6, 2.2);
const EMBERS = scatter(89, 46, { x0: 0, x1: 1600, y0: 560, y1: 880 }, 0.6, 2);

export const MarchesBackdrop: FC<ArtProps> = (props) => {
  const id = useSvgId();
  return (
    <BackdropSvg {...props}>
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#120f13" />
          <stop offset="0.3" stopColor="#211b1f" />
          <stop offset="0.5" stopColor="#3a2e2e" />
          <stop offset="0.6" stopColor="#6a3e2a" />
          <stop offset="0.645" stopColor="#a65a28" />
          <stop offset="0.68" stopColor="#4a2a1e" />
          <stop offset="1" stopColor="#0c090a" />
        </linearGradient>
        <radialGradient id={id('sunGlow')}>
          <stop offset="0" stopColor="#ffd08a" stopOpacity="0.7" />
          <stop offset="0.15" stopColor="#f0a040" stopOpacity="0.35" />
          <stop offset="0.5" stopColor="#d0702a" stopOpacity="0.12" />
          <stop offset="1" stopColor="#8e1f2a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('band')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d0702a" stopOpacity="0" />
          <stop offset="0.55" stopColor="#d0702a" stopOpacity="0.32" />
          <stop offset="1" stopColor="#d0702a" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('plain')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a1e1c" />
          <stop offset="1" stopColor="#141012" />
        </linearGradient>
        <linearGradient id={id('ground')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#171113" />
          <stop offset="1" stopColor="#090708" />
        </linearGradient>
        <linearGradient id={id('stone')} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#21181a" />
          <stop offset="1" stopColor="#0d0a0c" />
        </linearGradient>
        <linearGradient id={id('rim')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c0703a" stopOpacity="0.6" />
          <stop offset="0.2" stopColor="#c0703a" stopOpacity="0.15" />
          <stop offset="0.4" stopColor="#c0703a" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id('plume')}>
          <stop offset="0" stopColor="#2a2224" stopOpacity="0.9" />
          <stop offset="1" stopColor="#2a2224" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('fire')}>
          <stop offset="0" stopColor="#ffd08a" stopOpacity="0.9" />
          <stop offset="0.3" stopColor="#f07a20" stopOpacity="0.4" />
          <stop offset="1" stopColor="#d0702a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('banner')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5a1418" />
          <stop offset="1" stopColor="#2a080c" />
        </linearGradient>
      </defs>

      <rect x={0} y={0} width={1600} height={900} fill={`url(#${id('sky')})`} />

      {/* ash cloud ceiling */}
      <FogBank gid={id('cloudDark')} seed={11} y={90} spread={120} color="#0c0a0c" opacity={0.6} count={8} />
      <FogBank gid={id('cloudMid')} seed={13} y={300} spread={90} color="#4a4044" opacity={0.22} count={9} />
      <FogBank gid={id('cloudLow')} seed={17} y={470} spread={60} color="#7a5040" opacity={0.2} count={8} />

      {/* sun through the ash, and crepuscular rays */}
      <circle cx={SUN.x} cy={SUN.y} r={420} fill={`url(#${id('sunGlow')})`} />
      <g className="av-rays" fill="#f0a040">
        {[-2.5, -2.05, -1.7, -1.25, -0.85].map((a, i) => {
          const len = 900;
          const w = 0.035 + (i % 2) * 0.025;
          const x1 = SUN.x + Math.cos(a - w) * len;
          const y1 = SUN.y + Math.sin(a - w) * len;
          const x2 = SUN.x + Math.cos(a + w) * len;
          const y2 = SUN.y + Math.sin(a + w) * len;
          return (
            <path
              key={a}
              d={`M${SUN.x} ${SUN.y} L${x1.toFixed(0)} ${y1.toFixed(0)} L${x2.toFixed(0)} ${y2.toFixed(0)} Z`}
              opacity={0.014 + (i % 3) * 0.006}
            />
          );
        })}
      </g>
      <circle cx={SUN.x} cy={SUN.y} r={46} fill="#f2c27a" opacity="0.5" />
      <circle cx={SUN.x} cy={SUN.y} r={40} fill="#ffe2b0" opacity="0.35" />

      {/* smoke plumes */}
      {PLUMES.map((plume, i) => (
        <g key={i}>
          {plume.map(([x, y, rx, ry, o], k) => (
            <ellipse key={k} cx={x} cy={y} rx={rx} ry={ry} fill={`url(#${id('plume')})`} opacity={o} />
          ))}
        </g>
      ))}

      {/* horizon */}
      <rect x={0} y={500} width={1600} height={130} fill={`url(#${id('band')})`} />
      <path d={FAR_RIDGE} fill="#2e2224" />
      <path d={SKYLINE} fill="#221a1c" />
      <g fill="none" stroke="#221a1c" strokeLinecap="round">
        {FAR_TREES.map((levels, i) => (
          <g key={i}>
            {levels.map((d, k) => (
              <path key={k} d={d} strokeWidth={Math.max(0.6, 3 - k * 0.8)} />
            ))}
          </g>
        ))}
      </g>
      {[470, 712, 1004, 1330].map((x) => (
        <g key={x}>
          <circle cx={x} cy={590} r={34} fill={`url(#${id('fire')})`} opacity="0.7" />
          <circle cx={x} cy={591} r={2} fill="#ffe2b0" />
        </g>
      ))}

      {/* mid plain with smouldering cracks */}
      <path d={MID_PLAIN} fill={`url(#${id('plain')})`} />
      <g fill="none" strokeLinecap="round">
        {CRACKS.map((d) => (
          <path key={d} d={d} stroke="#f07a20" strokeWidth="4" opacity="0.12" />
        ))}
        {CRACKS.map((d) => (
          <path key={`c${d}`} d={d} stroke="#ffb060" strokeWidth="1.2" opacity="0.45" />
        ))}
      </g>

      {/* ruined wall and tower */}
      <path d={WALL} fill={`url(#${id('stone')})`} fillRule="evenodd" />
      <path d={WALL} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="2" />
      <path d={TOWER} fill={`url(#${id('stone')})`} fillRule="evenodd" />
      <path d={TOWER} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="2" />

      {/* tattered banner */}
      <path d="M560 732 L564 548" stroke="#140f10" strokeWidth="5" strokeLinecap="round" />
      <path d="M564 556 C590 560 612 556 636 562 L632 596 L620 588 L612 612 L600 594 L588 608 L580 590 L566 600 Z" fill={`url(#${id('banner')})`} />
      <path d="M564 556 C590 560 612 556 636 562" fill="none" stroke="#c9a35b" strokeWidth="1.2" opacity="0.5" />

      <g fill="none" stroke="#120d0f" strokeLinecap="round">
        {TREE_LEFT.map((d, i) => (
          <path key={i} d={d} strokeWidth={Math.max(1, 10 - i * 2.2)} />
        ))}
      </g>

      {/* near ground */}
      <path d={NEAR_GROUND} fill={`url(#${id('ground')})`} />
      <path d={NEAR_GROUND} fill="none" stroke="#5a3424" strokeWidth="1.4" opacity="0.45" />
      <g fill="#100c0e">
        {RUBBLE.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g fill="none" stroke="#6a3a24" strokeWidth="1" opacity="0.45">
        {RUBBLE.map((d) => (
          <path key={d} d={d.split(' L').slice(0, 3).join(' L')} />
        ))}
      </g>
      <g fill="none" stroke="#0a0708" strokeLinecap="round">
        {TREE_RIGHT.map((d, i) => (
          <path key={i} d={d} strokeWidth={Math.max(1.2, 16 - i * 3)} />
        ))}
      </g>

      <g className="av-fog-a">
        <FogBank gid={id('fogA')} seed={23} y={650} spread={60} color="#7a6460" opacity={0.15} count={9} />
      </g>
      <g className="av-fog-b">
        <FogBank gid={id('fogB')} seed={29} y={800} spread={70} color="#4a4044" opacity={0.2} count={7} />
      </g>

      <Particles points={EMBERS} color="#ffb060" glow="#f07a20" />
      <Particles points={ASH} color="#b8b0a8" />
      <Vignette gid={id('vig')} strength={0.78} />
    </BackdropSvg>
  );
};
