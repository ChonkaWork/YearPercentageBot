// The thirteen motif families, each drawn in a 20x20 tile centred on (0, 0) (docs/PLAN.md 10.2).
// `detail` full adds the hatch lines; the rest of the generator lives in Pysanka.tsx.
import type { ReactNode } from 'react';
import type { MotifId } from '../shared/types.ts';
import type { Palette } from './palette.ts';

export interface DrawOpts { hatch: boolean }

const rot = (deg: number) => `rotate(${deg})`;
const poly = (pts: number[][]) => pts.map((p) => p.join(' ')).join(' ');

/** A filled shape gets a thin outline in the line colour, so that dark dyes (black) read on dark eggs. */
const fillProps = (p: Palette, fill: string, op = 1) => ({ fill, fillOpacity: op, stroke: p.line, strokeWidth: p.sw * 0.45 });

function triangle(p: Palette, pts: number[][], fill: string, hatch: boolean, key: string): ReactNode {
  const [p0, p1, p2] = pts;
  // two hatch lines parallel to the side p0-p2 (the "left side"), at 1/3 and 2/3 towards p1
  const lines = hatch ? [1 / 3, 2 / 3].map((f, i) => {
    const x1 = p0[0] + f * (p1[0] - p0[0]); const y1 = p0[1] + f * (p1[1] - p0[1]);
    const x2 = p2[0] + f * (p1[0] - p2[0]); const y2 = p2[1] + f * (p1[1] - p2[1]);
    return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={p.sw * 0.55} />;
  }) : null;
  return (
    <g key={key}>
      <polygon points={poly(pts)} fill={fill} stroke={p.line} strokeLinejoin="round" />
      {lines}
    </g>
  );
}

const DRAW: Record<MotifId, (p: Palette, o: DrawOpts) => ReactNode> = {
  krapanka: (p) => (
    <g>
      <circle r={2.4} {...fillProps(p, p.a1)} />
      {[[-5, -5], [5, -5], [-5, 5], [5, 5]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.3} fill={p.line} stroke="none" />)}
      {[[-8, 0], [8, 0], [0, -8], [0, 8]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={0.8} fill={p.a2} stroke={p.line} strokeWidth={0.3} />)}
    </g>
  ),
  drabynka: (p) => (
    <g>
      <path d="M-9 -5 L9 -5 M-9 5 L9 5" stroke={p.line} />
      {[-8, -4, 0, 4, 8].map((x) => <path key={x} d={`M${x} -5 L${x} 5`} stroke={p.a1} strokeWidth={p.sw * 1.15} />)}
    </g>
  ),
  sosonka: (p) => (
    <g>
      <path d="M0 -9 L0 9" stroke={p.line} />
      {[-3, 1, 5, 9].map((y) => <path key={y} d={`M0 ${y} L5 ${y - 4} M0 ${y} L-5 ${y - 4}`} stroke={p.a1} />)}
    </g>
  ),
  hrabelky: (p) => (
    <g>
      <path d="M-7 -3 L7 -3 M0 -3 L0 -9" stroke={p.line} />
      {[-7, -3.5, 0, 3.5, 7].map((x) => <path key={x} d={`M${x} -3 L${x} 6`} stroke={p.a1} />)}
    </g>
  ),
  kolosky: (p) => (
    <g>
      <path d="M0 9 L0 -3" stroke={p.line} />
      {([[-3, 2, -30], [3, 2, 30], [-3, -3, -30], [3, -3, 30], [0, -7, 0]] as const).map(([x, y, a], i) => (
        <ellipse key={i} cx={0} cy={0} rx={1.6} ry={3.2} transform={`translate(${x} ${y}) ${rot(a)}`} {...fillProps(p, p.a1)} />
      ))}
    </g>
  ),
  khvyli: (p) => (
    <g>
      <path d="M-10 -2 Q-7.5 -8 -5 -2 T0 -2 T5 -2 T10 -2" stroke={p.line} />
      <path d="M-10 3 Q-7.5 -3 -5 3 T0 3 T5 3 T10 3" stroke={p.a1} />
      {[-5, 0, 5].map((x) => <circle key={x} cx={x} cy={9} r={0.9} fill={p.a2} stroke={p.line} strokeWidth={0.3} />)}
    </g>
  ),
  klyntsi: (p, o) => (
    <g>
      {triangle(p, [[-10, 9], [0, 9], [-5, 0]], p.a1, o.hatch, 'a')}
      {triangle(p, [[0, 9], [10, 9], [5, 0]], p.a1, o.hatch, 'b')}
      {triangle(p, [[-5, 0], [5, 0], [0, 9]], p.a2, o.hatch, 'c')}
      {triangle(p, [[-5, 0], [5, 0], [0, -9]], p.a3, o.hatch, 'd')}
    </g>
  ),
  rizhky: (p) => {
    const horn = 'M0 8 L0 -1 C0 -9 -9 -9 -9 -3 C-9 1 -4 1 -4 -3 C-4 -5 -6 -5 -6 -3';
    return (
      <g>
        <path d={horn} stroke={p.line} strokeWidth={p.sw * 1.25} />
        <path d={horn} stroke={p.line} strokeWidth={p.sw * 1.25} transform="scale(-1 1)" />
        <polygon points="0,-0.5 2.5,2 0,4.5 -2.5,2" {...fillProps(p, p.a1)} />
      </g>
    );
  },
  bezkonechnyk: (p) => (
    <g>
      <path d="M-10 0 C-10 -8 0 -8 0 0 Z" {...fillProps(p, p.a1, 0.6)} stroke="none" />
      <path d="M0 0 C0 8 10 8 10 0 Z" {...fillProps(p, p.a1, 0.6)} stroke="none" />
      <path d="M-10 0 C-10 -8 0 -8 0 0 C0 8 10 8 10 0" stroke={p.line} strokeWidth={p.sw * 1.25} />
      <path d="M-5 -1 C-3 -3 -3 2 -6 2 M5 1 C3 3 3 -2 6 -2" stroke={p.line} />
    </g>
  ),
  ruzha: (p) => (
    <g>
      {Array.from({ length: 8 }, (_, k) => (
        <polygon key={k} points="0,0 2.3,-5.4 0,-9.5 -2.3,-5.4" transform={rot(k * 45)} {...fillProps(p, k % 2 ? p.a2 : p.a1)} strokeLinejoin="round" />
      ))}
      <circle r={1.2} fill={p.line} stroke="none" />
    </g>
  ),
  sontse: (p) => (
    <g>
      <circle r={4} {...fillProps(p, p.a1)} stroke={p.line} strokeWidth={p.sw * 0.8} />
      {Array.from({ length: 12 }, (_, k) => {
        const a = (k * 30 * Math.PI) / 180; const r2 = k % 2 ? 10 : 8;
        return <line key={k} x1={Math.sin(a) * 5.5} y1={-Math.cos(a) * 5.5} x2={Math.sin(a) * r2} y2={-Math.cos(a) * r2} stroke={p.line} />;
      })}
      <circle r={2} fill="none" stroke={p.a2} />
    </g>
  ),
  derevo: (p) => (
    <g>
      <path d="M0 10 L0 -9" stroke={p.line} />
      {[6, 1, -4].map((y) => <path key={y} d={`M0 ${y} C4 ${y} 7 ${y - 2} 7 ${y - 5}`} stroke={p.line} />)}
      {[6, 1, -4].map((y) => <path key={y} d={`M0 ${y} C4 ${y} 7 ${y - 2} 7 ${y - 5}`} stroke={p.line} transform="scale(-1 1)" />)}
      {[6, 1, -4].map((y, i) => (
        <g key={y}>
          <circle cx={7} cy={y - 5} r={1.4} {...fillProps(p, i % 2 ? p.a2 : p.a1)} />
          <circle cx={-7} cy={y - 5} r={1.4} {...fillProps(p, i % 2 ? p.a1 : p.a2)} />
        </g>
      ))}
      <polygon points="-4,10 4,10 0,6" {...fillProps(p, p.a1)} />
      <polygon points="0,-11 2,-9 0,-7 -2,-9" {...fillProps(p, p.a2)} />
    </g>
  ),
  berehynia: (p, o) => {
    const arm = 'M0 -2 C4 -2 6 -5 6 -9 c0 -2 -3 -2 -3 0';
    return (
      <g>
        <path d={arm} stroke={p.line} />
        <path d={arm} stroke={p.line} transform="scale(-1 1)" />
        <path d="M0 -4.5 L0 2" stroke={p.line} strokeWidth={p.sw * 1.25} />
        <polygon points="0,-9.4 2.4,-7 0,-4.6 -2.4,-7" {...fillProps(p, p.a1)} />
        <polygon points="0,1 -6,9 6,9" fill={p.a2} stroke={p.line} strokeLinejoin="round" />
        {o.hatch ? [-3, 0, 3].map((x) => <line key={x} x1={x} y1={x === 0 ? 3 : 5.4} x2={x} y2={9} stroke={p.line} strokeWidth={p.sw * 0.55} />) : null}
        <path d="M-6 9 c-3 0 -3 -4 -1 -4 M6 9 c3 0 3 -4 1 -4" stroke={p.line} />
      </g>
    );
  },
};

/** One motif, centred on (0, 0) of its own 20x20 tile. */
export function drawMotif(id: MotifId, p: Palette, o: DrawOpts): ReactNode {
  return (
    <g fill="none" stroke={p.line} strokeWidth={p.sw} strokeLinecap="round" strokeLinejoin="round">
      {DRAW[id](p, o)}
    </g>
  );
}

export const MOTIF_DRAW: Record<MotifId, (p: Palette, o?: DrawOpts) => ReactNode> = Object.fromEntries(
  (Object.keys(DRAW) as MotifId[]).map((id) => [id, (p: Palette, o: DrawOpts = { hatch: true }) => drawMotif(id, p, o)]),
) as Record<MotifId, (p: Palette, o?: DrawOpts) => ReactNode>;

export const TIER1_FAMILIES: MotifId[] = ['krapanka', 'drabynka', 'sosonka', 'hrabelky', 'kolosky', 'khvyli'];
