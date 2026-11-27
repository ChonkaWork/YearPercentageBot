import type { FC } from 'react';
import type { ArtProps } from '../types';
import { useSvgId } from '../useSvgId';
import { BackdropSvg, FogBank, Particles, Vignette, brokenTop, gothicArch, ridge, rng, scatter, spire } from './shared';

const WATERLINE = 582;

/** Point on a cubic bezier. */
function bez(p: number[], t: number): [number, number] {
  const u = 1 - t;
  const x = u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6];
  const y = u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7];
  return [x, y];
}

/** Aurora curtain: thin vertical strips standing on a bezier baseline. */
function curtain(seed: number, pts: number[], count: number, hMin: number, hMax: number) {
  const r = rng(seed);
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const [x, y] = bez(pts, t);
    const h = hMin + (hMax - hMin) * (0.5 + 0.5 * Math.sin(t * 17 + seed)) * (0.6 + r() * 0.4);
    return { x: Math.round(x - 6), y: Math.round(y - h), w: 10 + Math.round(r() * 16), h: Math.round(h + 30), o: 0.12 + r() * 0.3 };
  });
}

const AURORA_A = curtain(5, [-40, 270, 380, 160, 760, 330, 1100, 220], 110, 50, 150);
const AURORA_B = curtain(9, [700, 250, 1000, 150, 1300, 300, 1660, 180], 90, 40, 130);
const AURORA_V = curtain(13, [-40, 190, 500, 100, 900, 230, 1660, 120], 90, 40, 100);

interface Tower {
  x: number;
  w: number;
  h: number;
  tilt: number;
  broken: boolean;
  seed: number;
}

const TOWERS: Tower[] = [
  { x: 190, w: 62, h: 270, tilt: -7, broken: true, seed: 1 },
  { x: 560, w: 42, h: 200, tilt: 5, broken: false, seed: 2 },
  { x: 1070, w: 72, h: 330, tilt: -4, broken: false, seed: 3 },
  { x: 1400, w: 56, h: 240, tilt: 9, broken: true, seed: 4 },
  { x: 820, w: 28, h: 120, tilt: -3, broken: true, seed: 5 },
  { x: 330, w: 24, h: 110, tilt: 6, broken: false, seed: 6 },
];

function towerPath(t: Tower): string {
  const x0 = t.x - t.w / 2;
  const x1 = t.x + t.w / 2;
  const top = WATERLINE - t.h;
  const body = t.broken
    ? `M${x0} ${WATERLINE} L${x0} ${top + 10}${brokenTop(t.seed * 31, x0, x1, top, 34, 6)} L${x1} ${top + 24} L${x1} ${WATERLINE} Z`
    : `M${x0} ${WATERLINE} L${x0} ${top} L${x1} ${top} L${x1} ${WATERLINE} Z ${spire(t.x, top, t.w * 1.05, t.h * 0.45)} ${spire(x0 + 3, top, 8, 22)} ${spire(x1 - 3, top, 8, 22)}`;
  return body;
}

function towerWindows(t: Tower): string {
  const top = WATERLINE - t.h;
  return [0.25, 0.5].map((k) => gothicArch(t.x, top + t.h * k, Math.max(8, t.w * 0.28), top + t.h * k + t.h * 0.14)).join(' ');
}

const TOWER_PATHS = TOWERS.map((t) => ({ body: towerPath(t), d: `${towerPath(t)} ${towerWindows(t)}`, tilt: t.tilt, x: t.x }));

const ARCADE_BODY = `M360 694 L360 616${brokenTop(77, 360, 800, 600, 14, 12)} L800 612 L800 694 Z`;
const ARCADE_HOLES = [420, 500, 580, 660, 740].map((x) => gothicArch(x, 630, 52, 694)).join(' ');
const ARCADE = `${ARCADE_BODY} ${ARCADE_HOLES}`;

const FAR_RANGE = ridge(101, 540, 34, 14, { jagged: true, bottom: WATERLINE + 2 });
const SHORE =
  'M-20 920 L-20 742 L80 728 L160 736 L260 722 L380 734 L520 726 L640 738 L780 730 L920 740 L1060 728 L1200 736 L1320 724 L1460 734 L1620 726 L1620 920 Z';
const STUMP_L = 'M20 760 L20 500 L36 490 L48 506 L60 494 L76 508 L92 500 L92 760 Z';
const STUMP_R = 'M1490 760 L1494 560 L1510 548 L1522 566 L1540 552 L1556 570 L1572 562 L1576 760 Z';

const STARS = scatter(201, 70, { x0: 0, x1: 1600, y0: 0, y1: 300 }, 0.5, 1.3);
const MOTES = scatter(207, 60, { x0: 0, x1: 1600, y0: 300, y1: 880 }, 0.6, 2);
const RIPPLES = scatter(211, 46, { x0: 0, x1: 1600, y0: WATERLINE + 6, y1: 724 }, 6, 120);

export const ReachBackdrop: FC<ArtProps> = (props) => {
  const id = useSvgId();
  const auroraStrip = (a: ReturnType<typeof curtain>, grad: string, scale: number) =>
    a.map((s, i) => <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} fill={`url(#${grad})`} opacity={s.o * scale} />);
  return (
    <BackdropSvg {...props}>
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#03060a" />
          <stop offset="0.3" stopColor="#07121a" />
          <stop offset="0.52" stopColor="#0e2228" />
          <stop offset="0.645" stopColor="#1a3a3e" />
          <stop offset="1" stopColor="#050a0c" />
        </linearGradient>
        <linearGradient id={id('aurora')} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#7fe0d4" stopOpacity="0" />
          <stop offset="0.18" stopColor="#9ff0e4" stopOpacity="0.6" />
          <stop offset="0.45" stopColor="#3fb6a8" stopOpacity="0.28" />
          <stop offset="1" stopColor="#2a8f86" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('auroraV')} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#8a6ac8" stopOpacity="0" />
          <stop offset="0.2" stopColor="#8a6ac8" stopOpacity="0.4" />
          <stop offset="1" stopColor="#6a4c93" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('water')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#153034" />
          <stop offset="0.4" stopColor="#0b1a1e" />
          <stop offset="1" stopColor="#060e11" />
        </linearGradient>
        <linearGradient id={id('reflFade')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1a1e" stopOpacity="0.2" />
          <stop offset="1" stopColor="#060e11" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id={id('stone')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0e1a1e" />
          <stop offset="1" stopColor="#081013" />
        </linearGradient>
        <linearGradient id={id('rim')} x1="0" y1="0" x2="0.6" y2="0.5">
          <stop offset="0" stopColor="#7fe0d4" stopOpacity="0.55" />
          <stop offset="0.35" stopColor="#7fe0d4" stopOpacity="0.12" />
          <stop offset="0.6" stopColor="#7fe0d4" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('rimTop')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fe0d4" stopOpacity="0.35" />
          <stop offset="0.08" stopColor="#7fe0d4" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('shore')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0c1619" />
          <stop offset="1" stopColor="#040708" />
        </linearGradient>
        <radialGradient id={id('glowH')}>
          <stop offset="0" stopColor="#3fb6a8" stopOpacity="0.3" />
          <stop offset="1" stopColor="#3fb6a8" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x={0} y={0} width={1600} height={900} fill={`url(#${id('sky')})`} />
      <Particles points={STARS} color="#bfe8e4" />

      {/* the veil aurora */}
      <g className="av-rays">
        {[
          'M-40 270 C380 160 760 330 1100 220',
          'M700 250 C1000 150 1300 300 1660 180',
        ].map((d) => (
          <g key={d} fill="none" stroke="#3fb6a8" strokeLinecap="round" transform="translate(0 -26)">
            <path d={d} strokeWidth="110" opacity="0.03" />
            <path d={d} strokeWidth="50" opacity="0.04" />
          </g>
        ))}
        {auroraStrip(AURORA_V, id('auroraV'), 0.8)}
        {auroraStrip(AURORA_A, id('aurora'), 1)}
        {auroraStrip(AURORA_B, id('aurora'), 0.8)}
      </g>
      <ellipse cx={800} cy={WATERLINE} rx={900} ry={120} fill={`url(#${id('glowH')})`} />

      <path d={FAR_RANGE} fill="#0b181c" />

      {/* towers + reflections */}
      <g fill="#091316" fillRule="evenodd">
        {TOWER_PATHS.map((t) => (
          <path key={t.x} d={t.d} transform={`rotate(${t.tilt} ${t.x} ${WATERLINE})`} />
        ))}
      </g>
      <g fill="none" stroke={`url(#${id('rim')})`} strokeWidth="2">
        {TOWER_PATHS.map((t) => (
          <path key={t.x} d={t.body} transform={`rotate(${t.tilt} ${t.x} ${WATERLINE})`} />
        ))}
      </g>

      {/* water */}
      <rect x={0} y={WATERLINE} width={1600} height={180} fill={`url(#${id('water')})`} />
      <g transform={`translate(0 ${WATERLINE * 2}) scale(1 -1)`} opacity="0.5" fill="#0a1a1e" fillRule="evenodd">
        {TOWER_PATHS.map((t) => (
          <path key={t.x} d={t.d} transform={`rotate(${t.tilt} ${t.x} ${WATERLINE})`} />
        ))}
      </g>
      <g transform={`translate(0 ${WATERLINE * 2}) scale(1 -1)`} opacity="0.35">
        {auroraStrip(AURORA_A.filter((_, i) => i % 3 === 0), id('aurora'), 0.6)}
      </g>
      <rect x={0} y={WATERLINE} width={1600} height={180} fill={`url(#${id('reflFade')})`} />
      <g stroke="#7fe0d4" strokeLinecap="round">
        {RIPPLES.map(([x, y, len, o], i) => (
          <path key={i} d={`M${x} ${y} L${x + len} ${y}`} strokeWidth={0.6 + (y - WATERLINE) / 120} opacity={o * 0.14} />
        ))}
      </g>

      {/* submerged arcade */}
      <g transform="translate(0 1388) scale(1 -1)" opacity="0.35">
        <path d={ARCADE} fill="#0a1a1e" fillRule="evenodd" />
      </g>
      <path d={ARCADE} fill="#081114" fillRule="evenodd" />
      <path d={ARCADE_BODY} fill="none" stroke={`url(#${id('rimTop')})`} strokeWidth="2" />
      <path d="M350 694 L810 694" stroke="#7fe0d4" strokeWidth="1.2" opacity="0.2" />

      <g className="av-fog-a">
        <FogBank gid={id('fogA')} seed={41} y={610} spread={50} color="#7fa8a8" opacity={0.13} count={9} />
      </g>

      {/* foreground shore and pillar stumps */}
      <path d={SHORE} fill={`url(#${id('shore')})`} />
      <path d={SHORE} fill="none" stroke={`url(#${id('rimTop')})`} strokeWidth="2" />
      <g fill="#0a1316" opacity="0.9">
        <ellipse cx={420} cy={790} rx={120} ry={10} />
        <ellipse cx={1120} cy={820} rx={160} ry={12} />
      </g>
      <g stroke="#7fe0d4" strokeWidth="1" opacity="0.18">
        <path d="M330 790 L470 790" />
        <path d="M1000 820 L1200 820" />
      </g>
      <path d={STUMP_L} fill={`url(#${id('stone')})`} />
      <path d={STUMP_R} fill={`url(#${id('stone')})`} />
      <path d={STUMP_L} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="1.6" />
      <path d={STUMP_R} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="1.6" />

      <g className="av-fog-b">
        <FogBank gid={id('fogB')} seed={47} y={790} spread={70} color="#4a6a6e" opacity={0.16} count={7} />
      </g>
      <Particles points={MOTES} color="#a8f0e6" glow="#3fb6a8" />
      <Vignette gid={id('vig')} strength={0.82} />
    </BackdropSvg>
  );
};
