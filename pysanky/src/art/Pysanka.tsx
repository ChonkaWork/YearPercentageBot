// The procedural pysanka (docs/PLAN.md 10.2): a pure function of the card. Same card, same egg.
import { memo, useId, type ReactNode } from 'react';
import type { CardDef, Color } from '../shared/types.ts';
import { drawMotif, TIER1_FAMILIES } from './motifs.tsx';
import { DYE, fnv1a, INK, LINEN, LINEN_LINE, THREAD_RED, paletteOf, type Palette } from './palette.ts';

export const EGG_PATH = 'M50 4 C77 4 96 46 96 80 C96 108 76 126 50 126 C24 126 4 108 4 80 C4 46 23 4 50 4 Z';
export const EGG_W = 100;
export const EGG_H = 130;

export type Detail = 'full' | 'mid' | 'mini';
export const detailOf = (size: number): Detail => (size >= 120 ? 'full' : size >= 40 ? 'mid' : 'mini');

// ---- belt geometry: bands that look wrapped around the egg ----
const kOf = (y: number) => (y - 68) * 0.16;
const f2 = (n: number) => Math.round(n * 100) / 100;
/** where the curve of a band at height `y` really is at x (the control point is y + k, so the bow is k/2) */
const curveY = (y: number, x: number) => { const t = x / 100; return y + 2 * t * (1 - t) * kOf(y); };
const slopeDeg = (y: number, x: number) => (Math.atan((2 * kOf(y) * (1 - 2 * (x / 100))) / 100) * 180) / Math.PI;
const bandPath = (y0: number, y1: number) => `M0 ${y0} Q50 ${f2(y0 + kOf(y0))} 100 ${y0} L100 ${y1} Q50 ${f2(y1 + kOf(y1))} 0 ${y1} Z`;
const capTop = (y: number) => `M0 0 L100 0 L100 ${y} Q50 ${f2(y + kOf(y))} 0 ${y} Z`;
const capBottom = (y: number) => `M0 130 L100 130 L100 ${y} Q50 ${f2(y + kOf(y))} 0 ${y} Z`;
const curve = (y: number, dy = 0) => `M0 ${f2(y + dy)} Q50 ${f2(y + dy + kOf(y))} 100 ${f2(y + dy)}`;

/** Places a drawing on the band at height `y`, `x` along it, turned with the curve. */
const at = (x: number, y: number, scale: number, child: ReactNode, key?: string | number, flip = false): ReactNode => (
  <g key={key} transform={`translate(${f2(x)} ${f2(curveY(y, x))}) rotate(${f2(slopeDeg(y, x))}) scale(${flip ? -scale : scale} ${scale})`}>{child}</g>
);

const Rule = ({ y, p, w = 1.4, o = 1 }: { y: number; p: Palette; w?: number; o?: number }) => (
  <path d={curve(y)} fill="none" stroke={p.line} strokeWidth={w * (p.baseColor === 'black' ? 1.2 : 1)} strokeOpacity={o} strokeLinecap="round" />
);

const spread = (step: number, max = 46): number[] => {
  const xs = [50];
  for (let d = step; d <= max; d += step) xs.push(50 - d, 50 + d);
  return xs;
};

// ---- fillers: dots, wolf's teeth, a wave, a ladder ----
function Filler({ kind, y0, y1, color, p }: { kind: number; y0: number; y1: number; color: string; p: Palette }): ReactNode {
  const yc = (y0 + y1) / 2; const h = (y1 - y0) / 2;
  const stroke = { fill: 'none', stroke: color, strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (kind === 0) return <>{spread(7).map((x, i) => at(x, yc, 1, <circle r={h * 0.42} fill={color} stroke={p.line} strokeWidth={0.35} />, i))}</>;
  if (kind === 1) return <>{spread(8).map((x, i) => at(x, yc, 1, <polygon points={i % 2 ? `-4,${-h * 0.8} 4,${-h * 0.8} 0,${h * 0.8}` : `-4,${h * 0.8} 4,${h * 0.8} 0,${-h * 0.8}`} fill={color} stroke={p.line} strokeWidth={0.35} />, i))}</>;
  if (kind === 2) {
    let d = '';
    for (let x = 0; x <= 100; x += 4) d += `${x === 0 ? 'M' : 'L'}${x} ${f2(curveY(yc, x) + Math.sin(x / 100 * Math.PI * 7) * h * 0.55)} `;
    return <path d={d} {...stroke} />;
  }
  const rungs: string[] = [];
  for (let x = 8; x <= 92; x += 6) rungs.push(`M${x} ${f2(curveY(yc, x) - h * 0.62)} L${x} ${f2(curveY(yc, x) + h * 0.62)}`);
  return (
    <g {...stroke}>
      <path d={curve(yc, -h * 0.62)} /><path d={curve(yc, h * 0.62)} /><path d={rungs.join(' ')} strokeWidth={1.1} />
    </g>
  );
}

/** A cap or a cup with its edge: plain, a row of dots, or teeth. */
function Cap({ top, edge, kind, color, p, star }: { top: boolean; edge: number; kind: number; color: string; p: Palette; star: boolean }): ReactNode {
  const dir = top ? -1 : 1;          // towards the pole
  const out = -dir;                  // away from the pole, onto the egg
  return (
    <g>
      <path d={top ? capTop(edge) : capBottom(edge)} fill={color} />
      <path d={top ? capTop(edge) : capBottom(edge)} fill="none" />
      {kind === 1 ? spread(8).map((x, i) => at(x, edge, 1, <circle cy={dir * 4.5} r={1.15} fill={p.line} />, i)) : null}
      {kind === 2 ? spread(6).map((x, i) => at(x, edge, 1, <polygon points={`-3,0 3,0 0,${out * 4.4}`} fill={color} stroke={p.line} strokeWidth={0.4} />, i)) : null}
      <Rule y={edge} p={p} w={1.5} />
      {star ? (
        <g transform={`translate(50 ${top ? 14 : 117})`} stroke={p.line} strokeWidth={1} strokeLinecap="round" fill="none">
          {[0, 45, 90, 135].map((a) => <line key={a} x1={0} y1={-4.8} x2={0} y2={4.8} transform={`rotate(${a})`} />)}
          <circle r={1.1} fill={p.line} stroke="none" />
        </g>
      ) : null}
    </g>
  );
}

const lattice = (() => {
  let d = '';
  for (let x = -130; x <= 100; x += 6) d += `M${x} 0 L${x + 130} 130 `;
  for (let x = 30; x <= 230; x += 6) d += `M${x} 0 L${x - 130} 130 `;
  return d;
})();

const MEDALLION = 'M50 30 C74 44 74 92 50 106 C26 92 26 44 50 30 Z';

function Mirrored({ children }: { children: ReactNode }): ReactNode {
  return <><g>{children}</g><g transform="translate(100 0) scale(-1 1)">{children}</g></>;
}

function Tier1({ card, p, h, detail }: { card: CardDef; p: Palette; h: number; detail: Detail }): ReactNode {
  const o = { hatch: detail === 'full' };
  const motif = (x: number) => at(x, 68, 1.3, drawMotif(card.motif, p, o), x);
  return (
    <>
      <Cap top edge={24} kind={h % 3} color={p.a1} p={p} star={false} />
      <Cap top={false} edge={108} kind={h % 3} color={p.a1} p={p} star={false} />
      <path d={bandPath(46, 90)} fill={p.tint} />
      <Rule y={44} p={p} /><Rule y={92} p={p} />
      <Rule y={41} p={p} w={0.7} o={0.55} /><Rule y={95} p={p} w={0.7} o={0.55} />
      {detail === 'full' ? <>{spread(8, 40).map((x, i) => at(x, 33, 1, <circle r={1} fill={p.line} fillOpacity={0.55} />, i))}{spread(8, 40).map((x, i) => at(x, 102, 1, <circle r={1} fill={p.line} fillOpacity={0.55} />, 'b' + i))}</> : null}
      {motif(22)}{motif(50)}{motif(78)}
    </>
  );
}

function Tier2({ card, p, h, detail }: { card: CardDef; p: Palette; h: number; detail: Detail }): ReactNode {
  const o = { hatch: detail === 'full' };
  const motif = (x: number) => at(x, 68, 1.5, drawMotif(card.motif, p, o), x);
  const kind = h % 4;
  return (
    <>
      <Cap top edge={24} kind={(h >> 3) % 3} color={p.a2} p={p} star />
      <Cap top={false} edge={112} kind={(h >> 3) % 3} color={p.a2} p={p} star />
      <path d={bandPath(26, 40)} fill={p.tint} /><path d={bandPath(96, 110)} fill={p.tint} />
      <Filler kind={kind} y0={27} y1={39} color={p.a2} p={p} />
      <Filler kind={kind} y0={97} y1={109} color={p.a2} p={p} />
      <Rule y={25.5} p={p} w={1} /><Rule y={40.5} p={p} w={1} /><Rule y={95.5} p={p} w={1} /><Rule y={110.5} p={p} w={1} />
      <path d={bandPath(42, 94)} fill={p.tint} />
      <Rule y={42} p={p} /><Rule y={94} p={p} />
      {motif(20)}{motif(50)}{motif(80)}
    </>
  );
}

function Tier3({ card, p, h, detail }: { card: CardDef; p: Palette; h: number; detail: Detail }): ReactNode {
  const o = { hatch: detail === 'full' };
  const side = TIER1_FAMILIES[h % 6];
  const kind = (h >> 4) % 4;
  return (
    <>
      <path d={lattice} stroke={p.line} strokeWidth={0.5} strokeOpacity={0.3} fill="none" />
      {/* crown and base belts */}
      <Cap top edge={12} kind={0} color={p.a1} p={p} star={false} />
      <Cap top={false} edge={122} kind={0} color={p.a1} p={p} star={false} />
      <path d={bandPath(14, 28)} fill={p.tint} /><path d={bandPath(108, 120)} fill={p.tint} />
      <Filler kind={kind} y0={15} y1={27} color={p.a2} p={p} />
      <Filler kind={(kind + 2) % 4} y0={109} y1={119} color={p.a2} p={p} />
      <Rule y={13} p={p} w={1} /><Rule y={28.5} p={p} w={1.2} /><Rule y={107} p={p} w={1.2} /><Rule y={121} p={p} w={1} />
      {/* side motifs, the left one is the mirror of the right one */}
      <Mirrored>{at(83, 68, 1.0, drawMotif(side, p, o), 's')}</Mirrored>
      {/* the medallion */}
      <path d={MEDALLION} fill={p.base} />
      <path d={MEDALLION} fill={p.tint} />
      <path d={MEDALLION} fill={p.a1} fillOpacity={0.5} stroke={p.line} strokeWidth={1.6} strokeLinejoin="round" />
      <path d={MEDALLION} fill="none" stroke={p.line} strokeWidth={0.8} strokeOpacity={0.85} transform="translate(50 68) scale(.86) translate(-50 -68)" />
      <g transform={`translate(50 68) scale(${card.motif === 'sontse' ? 1.75 : 2.0})`}>{drawMotif(card.motif, p, o)}</g>
      {detail === 'full' ? (
        <>
          <circle cx={50} cy={36.5} r={1.4} fill={p.line} /><circle cx={50} cy={99.5} r={1.4} fill={p.line} />
        </>
      ) : null}
    </>
  );
}

function Mini({ p }: { p: Palette }): ReactNode {
  return (
    <>
      <path d={bandPath(46, 90)} fill={p.a1} />
      <Rule y={46} p={p} w={2.2} /><Rule y={90} p={p} w={2.2} />
    </>
  );
}

export interface PysankaProps { card: CardDef; size: number; faceDown?: boolean; title?: string; className?: string }

function PysankaView({ card, size, faceDown, title, className }: PysankaProps): ReactNode {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '_');
  const detail = detailOf(size);
  const width = Math.round((size * EGG_W) / EGG_H * 100) / 100;
  const common = { width, height: size, viewBox: `0 0 ${EGG_W} ${EGG_H}`, className, role: title ? 'img' : undefined, 'aria-label': title, 'aria-hidden': title ? undefined : true, 'data-card': card.id };
  if (faceDown) {
    return (
      <svg {...common} data-face="down">
        <path d={EGG_PATH} fill={LINEN} stroke={INK} strokeOpacity={0.6} strokeWidth={1.4} />
        <clipPath id={`c${uid}`}><path d={EGG_PATH} /></clipPath>
        <g clipPath={`url(#c${uid})`}>
          <path d="M-20 0 L120 130 M-20 40 L120 170 M-20 -40 L120 90 M120 0 L-20 130 M120 40 L-20 170 M120 -40 L-20 90" stroke={LINEN_LINE} strokeWidth={1} strokeOpacity={0.5} />
          <polygon points="50,40 76,68 50,96 24,68" fill={THREAD_RED} stroke={INK} strokeWidth={2.5} />
          <polygon points="50,54 63,68 50,82 37,68" fill={LINEN} /><polygon points="50,61 57,68 50,75 43,68" fill={INK} />
        </g>
      </svg>
    );
  }
  const p = paletteOf(card, { detail });
  const h = fnv1a(card.id);
  const rim = card.color === 'black' ? LINEN : INK;
  return (
    <svg {...common}>
      <defs>
        <clipPath id={`c${uid}`}><path d={EGG_PATH} /></clipPath>
        <radialGradient id={`h${uid}`} gradientUnits="userSpaceOnUse" cx="36" cy="38" r="46">
          <stop offset="0" stopColor="#fff" stopOpacity="0.24" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`s${uid}`} gradientUnits="userSpaceOnUse" cx="36" cy="38" r="100">
          <stop offset="0.5" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </radialGradient>
      </defs>
      <path d={EGG_PATH} fill={p.base} />
      <g clipPath={`url(#c${uid})`}>
        {detail === 'mini' ? <Mini p={p} /> : card.tier === 1 ? <Tier1 card={card} p={p} h={h} detail={detail} /> : card.tier === 2 ? <Tier2 card={card} p={p} h={h} detail={detail} /> : <Tier3 card={card} p={p} h={h} detail={detail} />}
        <path d={EGG_PATH} fill={`url(#s${uid})`} />
        <path d={EGG_PATH} fill={`url(#h${uid})`} />
      </g>
      <path d={EGG_PATH} fill="none" stroke={rim} strokeOpacity={card.color === 'black' ? 0.85 : 0.6} strokeWidth={card.color === 'black' ? 1.6 : 1.2} />
    </svg>
  );
}

export const Pysanka = memo(PysankaView);

/** A plain egg in one dye with a cream band (the discount cells of «my table»): reads at 24-30 px. */
export function DyeEgg({ color, size = 30, className }: { color: Color; size?: number; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '_');
  const dye = DYE[color];
  return (
    <svg width={(size * EGG_W) / EGG_H} height={size} viewBox={`0 0 ${EGG_W} ${EGG_H}`} className={className} aria-hidden="true">
      <clipPath id={`d${uid}`}><path d={EGG_PATH} /></clipPath>
      <path d={EGG_PATH} fill={dye} />
      <g clipPath={`url(#d${uid})`}>
        <path d={bandPath(40, 94)} fill="rgba(255,255,255,.12)" />
        <path d={curve(40)} stroke={color === 'yellow' ? '#483316' : LINEN} strokeWidth={5} fill="none" /><path d={curve(94)} stroke={color === 'yellow' ? '#483316' : LINEN} strokeWidth={5} fill="none" />
        <ellipse cx={36} cy={34} rx={20} ry={26} fill="#fff" fillOpacity={0.14} />
      </g>
      <path d={EGG_PATH} fill="none" stroke={color === 'black' ? LINEN : INK} strokeOpacity={color === 'black' ? 0.9 : 0.6} strokeWidth={color === 'black' ? 5 : 4} />
    </svg>
  );
}
