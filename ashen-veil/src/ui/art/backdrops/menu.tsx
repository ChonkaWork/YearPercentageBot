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
  scatter,
  spire,
} from './shared';

const MOON = { x: 1080, y: 300, r: 200 };

const FAR_RANGE = ridge(19, 590, 60, 14, { jagged: true });
const FAR_MOUNTAINS = ridge(3, 622, 40, 22, { jagged: true });
const MID_HILLS = ridge(7, 690, 26, 9);
const FOREGROUND = ridge(11, 792, 14, 8);
const CLIFF =
  'M580 920 C622 858 650 812 690 772 L706 744 L734 730 L748 704 L782 690 L800 660 L826 646 L846 620 L872 610 L888 586 L912 578 L940 582 L990 576 L1060 580 L1120 574 L1190 579 L1260 575 L1330 580 L1380 576 L1404 584 L1418 600 L1450 604 L1470 626 L1500 630 L1520 650 L1556 658 L1580 684 L1620 690 L1620 920 Z';
const CLIFF_FACETS =
  'M690 772 L706 744 L734 730 L748 704 L782 690 L800 660 L826 646 L846 620 L872 610 L888 586 L912 578 L900 640 L870 700 L840 760 L800 830 L760 920 L620 920 Z';
const PLATEAU_RUBBLE =
  'M900 580 L906 560 L914 566 L920 548 L930 556 L936 580 Z M1386 578 L1392 556 L1400 562 L1408 540 L1416 552 L1422 574 L1430 588 Z M940 580 L944 570 L960 572 L968 566 L980 576 Z';
const CLIFF_CRAGS = [
  'M760 700 L800 740 L790 800',
  'M840 630 L880 680 L870 740 L900 820',
  'M1000 600 L1040 650 L1020 720',
  'M1200 590 L1180 660 L1210 740 L1190 820',
  'M1320 600 L1350 670',
  'M1460 600 L1440 660 L1470 720',
  'M1530 636 L1520 700',
];

const CATHEDRAL = [
  // nave with broken gable
  'M988 572 L988 444 L1040 416 L1078 436 L1100 408 L1130 428 L1170 402 L1210 430 L1262 446 L1262 572 Z',
  // west tower
  'M948 572 L948 300 L958 300 L958 286 L1018 286 L1018 300 L1028 300 L1028 572 Z',
  spire(988, 292, 62, 172),
  spire(952, 302, 10, 44),
  spire(1024, 302, 10, 44),
  spire(988, 300, 8, 30),
  // broken east tower
  `M1248 572 L1248 332${brokenTop(41, 1248, 1312, 318, 40, 7)} L1312 346 L1312 572 Z`,
  // crossing tower with shattered spire
  'M1108 440 L1108 330 L1162 330 L1162 440 Z',
  'M1103 334 L1128 214 L1134 228 L1140 188 L1148 210 L1152 196 L1167 334 Z',
  spire(1104, 334, 8, 30),
  spire(1166, 334, 8, 30),
  // apse
  'M1310 572 L1310 476 C1330 452 1362 452 1384 476 L1384 572 Z',
  // buttress piers
  'M1328 572 L1328 498 L1340 486 L1340 572 Z',
  'M1372 572 L1372 504 L1384 492 L1384 572 Z',
  spire(1334, 490, 12, 36),
  spire(1378, 496, 12, 36),
  // nave pinnacles
  spire(996, 446, 8, 26),
  spire(1254, 448, 8, 26),
];

const NAVE_WINDOWS = [1016, 1052, 1196, 1232].map((x) => gothicArch(x, 466, 14, 520));
const TOWER_WINDOWS = [gothicArch(974, 332, 14, 400), gothicArch(1002, 332, 14, 400)];
const TOWER_WINDOWS_LOW = [gothicArch(988, 440, 18, 520)];

const GRAVES = [
  'M180 800 L180 760 C180 748 204 748 204 760 L204 800 Z',
  'M262 806 L268 772 L262 772 L262 764 L270 764 L272 752 L280 752 L278 764 L288 764 L288 772 L278 772 L274 806 Z',
  'M340 804 L344 770 C346 758 364 758 366 770 L364 804 Z',
  'M452 806 L458 778 L450 778 L450 772 L460 772 L462 762 L468 762 L466 772 L476 772 L476 778 L466 778 L462 806 Z',
  'M540 808 L540 782 L566 780 L566 808 Z',
];

const TREE = deadTree(97, 120, 812, 420, 6);
/** Wispy cloud bands built from overlapping soft ellipses: [cx, cy, rx, ry, opacity]. */
const CLOUDS: Array<[number, number, number, number, number]> = (() => {
  const out: Array<[number, number, number, number, number]> = [];
  const bands: Array<[number, number, number, number]> = [
    [640, 1560, 250, 26],
    [900, 1420, 372, 18],
    [260, 820, 200, 22],
  ];
  bands.forEach(([x0, x1, y, h], bi) => {
    const n = Math.round((x1 - x0) / 60);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const wob = Math.sin(t * 5.3 + bi * 2) * h * 0.9 + (t - 0.5) * h * 2.2;
      out.push([Math.round(x0 + (x1 - x0) * t), Math.round(y + wob), 80 + ((i * 37 + bi * 11) % 70), h * (0.6 + ((i * 13) % 9) / 10), 0.35 + ((i * 7) % 4) * 0.08]);
    }
  });
  return out;
})();
const STARS = scatter(13, 90, { x0: 0, x1: 1600, y0: 0, y1: 360 }, 0.5, 1.4);
const ASH = scatter(5, 190, { x0: 0, x1: 1600, y0: 0, y1: 900 }, 0.6, 2.4);
const EMBERS = scatter(23, 36, { x0: 0, x1: 900, y0: 560, y1: 860 }, 0.6, 2);

export const MenuBackdrop: FC<ArtProps> = (props) => {
  const id = useSvgId();
  return (
    <BackdropSvg {...props}>
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#050409" />
          <stop offset="0.42" stopColor="#120f1a" />
          <stop offset="0.62" stopColor="#24181e" />
          <stop offset="0.72" stopColor="#4a2418" />
          <stop offset="0.8" stopColor="#1e1210" />
          <stop offset="1" stopColor="#070507" />
        </linearGradient>
        <radialGradient id={id('halo')}>
          <stop offset="0" stopColor="#e8e0d0" stopOpacity="0.3" />
          <stop offset="0.35" stopColor="#b8b0c8" stopOpacity="0.12" />
          <stop offset="1" stopColor="#6a4c93" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('moon')} cx="0.42" cy="0.4" r="0.62">
          <stop offset="0" stopColor="#f6f1e6" />
          <stop offset="0.6" stopColor="#d6cfc2" />
          <stop offset="1" stopColor="#9c948a" />
        </radialGradient>
        <radialGradient id={id('ember')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f07a20" stopOpacity="0.45" />
          <stop offset="0.5" stopColor="#d0702a" stopOpacity="0.15" />
          <stop offset="1" stopColor="#8e1f2a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('veil')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fe0d4" stopOpacity="0.1" />
          <stop offset="0.7" stopColor="#3fb6a8" stopOpacity="0.03" />
          <stop offset="1" stopColor="#3fb6a8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('cliffRim')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a8098" stopOpacity="0.5" />
          <stop offset="0.12" stopColor="#8a8098" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id('window')}>
          <stop offset="0" stopColor="#ffb060" />
          <stop offset="1" stopColor="#a0401c" />
        </radialGradient>
        <radialGradient id={id('cloud')}>
          <stop offset="0" stopColor="#120e18" stopOpacity="0.9" />
          <stop offset="0.6" stopColor="#16111c" stopOpacity="0.45" />
          <stop offset="1" stopColor="#16111c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('moonVeil')} cx="0.6" cy="0.65" r="0.7">
          <stop offset="0" stopColor="#4a3566" stopOpacity="0.35" />
          <stop offset="0.7" stopColor="#2a2236" stopOpacity="0.1" />
          <stop offset="1" stopColor="#2a2236" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('facet')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2a2432" stopOpacity="0.9" />
          <stop offset="1" stopColor="#0b090e" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect x={0} y={0} width={1600} height={900} fill={`url(#${id('sky')})`} />
      <Particles points={STARS} color="#cfc8e0" />

      {/* moon, halo and the veil drawn across it */}
      <circle cx={MOON.x} cy={MOON.y} r={MOON.r * 2.7} fill={`url(#${id('halo')})`} />
      <circle cx={MOON.x} cy={MOON.y} r={MOON.r} fill={`url(#${id('moon')})`} />
      <g fill="#7a7268" opacity="0.16">
        <circle cx={1010} cy={250} r={34} />
        <circle cx={1140} cy={360} r={22} />
        <circle cx={1170} cy={210} r={16} />
        <circle cx={1040} cy={380} r={12} />
        <ellipse cx={1120} cy={280} rx={46} ry={30} />
      </g>
      <g className="av-rays">
        {[
          'M610 0 C640 140 620 280 670 440',
          'M860 0 C890 160 870 310 905 480',
          'M1270 0 C1300 150 1280 310 1325 490',
          'M1500 0 C1520 130 1510 260 1540 420',
        ].map((d) => (
          <g key={d} fill="none" stroke="#7fe0d4" strokeLinecap="round">
            <path d={d} strokeWidth="90" opacity="0.018" />
            <path d={d} strokeWidth="36" opacity="0.025" />
            <path d={d} strokeWidth="1.4" opacity="0.12" />
          </g>
        ))}
        <ellipse cx={1000} cy={560} rx={420} ry={120} fill={`url(#${id('halo')})`} opacity="0.35" />
      </g>
      {/* clouds and veil-haze drifting across the moon */}
      <circle cx={MOON.x} cy={MOON.y} r={MOON.r} fill={`url(#${id('moonVeil')})`} />
      {CLOUDS.map(([cx, cy, rx, ry, o], i) => (
        <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id('cloud')})`} opacity={o} />
      ))}

      {/* ember horizon */}
      <ellipse cx={360} cy={640} rx={760} ry={170} fill={`url(#${id('ember')})`} />
      <ellipse cx={1500} cy={660} rx={300} ry={90} fill={`url(#${id('ember')})`} opacity="0.6" />

      <path d={FAR_RANGE} fill="#1a1520" />
      <path d={FAR_MOUNTAINS} fill="#120f17" />
      <path d={MID_HILLS} fill="#0e0b12" />

      {/* cliff and cathedral */}
      <path d={CLIFF} fill="#0b090e" />
      <path d={CLIFF_FACETS} fill={`url(#${id('facet')})`} />
      <path d={CLIFF} fill="none" stroke={`url(#${id('cliffRim')})`} strokeWidth="2.4" />
      <path d={PLATEAU_RUBBLE} fill="#0b090e" />
      <g fill="none" stroke="#1a1620" strokeWidth="2" strokeLinecap="round" opacity="0.55">
        {CLIFF_CRAGS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g fill="#0b090e">
        {CATHEDRAL.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g fill="none" stroke="#0b090e" strokeWidth="8" strokeLinecap="round">
        <path d="M1262 470 Q1296 470 1330 500" />
        <path d="M1312 480 Q1344 480 1374 506" />
      </g>
      {/* moonlight bleeding through the tower windows */}
      <g fill="#d6cfc2" opacity="0.85">
        {TOWER_WINDOWS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g fill={`url(#${id('window')})`} opacity="0.75">
        {NAVE_WINDOWS.map((d) => (
          <path key={d} d={d} />
        ))}
        {TOWER_WINDOWS_LOW.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      {/* rose window */}
      <circle cx={1134} cy={482} r={46} fill="#f07a20" opacity="0.12" />
      <circle cx={1134} cy={482} r={26} fill={`url(#${id('window')})`} opacity="0.8" />
      <g stroke="#0b090e" strokeWidth="2.4" fill="none">
        <circle cx={1134} cy={482} r={10} />
        <path d="M1108 482 L1160 482 M1134 456 L1134 508 M1116 464 L1152 500 M1152 464 L1116 500" />
      </g>
      <circle cx={1134} cy={482} r={27} fill="none" stroke="#0b090e" strokeWidth="3" />

      {/* dead tree, graves, foreground ground */}
      <path d={FOREGROUND} fill="#070609" />
      <path d={FOREGROUND} fill="none" stroke="#3a3044" strokeWidth="1.5" opacity="0.5" />
      <g fill="none" stroke="#070609" strokeLinecap="round">
        {TREE.map((d, i) => (
          <path key={i} d={d} strokeWidth={Math.max(1, 14 - i * 2.6)} />
        ))}
      </g>
      <g fill="#08070a">
        {GRAVES.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g stroke="#08070a" strokeWidth="2" strokeLinecap="round">
        {Array.from({ length: 46 }, (_, i) => {
          const x = 20 + i * 34 + (i % 3) * 7;
          const h = 10 + ((i * 7) % 16);
          return <path key={i} d={`M${x} 800 L${x + ((i % 5) - 2) * 2} ${800 - h}`} />;
        })}
      </g>

      <g className="av-fog-a">
        <FogBank gid={id('fogA')} seed={31} y={660} spread={70} color="#8a8098" opacity={0.16} count={9} />
      </g>
      <g className="av-fog-b">
        <FogBank gid={id('fogB')} seed={37} y={820} spread={70} color="#6b6670" opacity={0.18} count={7} />
      </g>

      <Particles points={EMBERS} color="#f0a040" glow="#f07a20" />
      <Particles points={ASH} color="#d8cfbf" />
      <Vignette gid={id('vig')} strength={0.8} />
    </BackdropSvg>
  );
};
