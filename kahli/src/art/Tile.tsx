// The painted tile (docs/PLAN.md 10.2): inline SVG, viewBox 0 0 40 40, pure (the same props draw the same tile).
// `seed` picks the hand-made variation: four slightly moved corners, a turn of the picture, where the shine sits, a speck or two.
import { useId, type ReactElement } from 'react';
import { COLORS, type Color } from '../shared/types';
import { Frame, Motif } from './motifs';
import { CLAY, FAINT_LINE, FAINT_OPACITY, GLAZE, GOLD, INK, LINE } from './palette';

export type TileState = 'normal' | 'ghost' | 'faint' | 'broken';
export interface TileProps { kind: Color; size: number; seed?: number; state?: TileState }

const rnd = (s: number) => { let t = (Math.trunc(s) * 2654435761 + 12345) >>> 0; return (): number => { t = (Math.imul(t, 1664525) + 1013904223) >>> 0; return t / 4294967296; }; };
const f = (n: number): string => (Math.round(n * 100) / 100).toString();

/** The rounded square with its corners moved by up to about 0.55 px: a tile is never a perfect square. */
function bodyPath(r: () => number): string {
  const j = (): number => (r() - 0.5) * 1.1;
  const p = [[1 + j(), 1 + j()], [39 + j(), 1 + j()], [39 + j(), 39 + j()], [1 + j(), 39 + j()]];
  const [a, b, c, d] = p;
  const R = 5;
  return `M${f(a[0] + R)} ${f(a[1])}L${f(b[0] - R)} ${f(b[1])}Q${f(b[0])} ${f(b[1])} ${f(b[0])} ${f(b[1] + R)}L${f(c[0])} ${f(c[1] - R)}Q${f(c[0])} ${f(c[1])} ${f(c[0] - R)} ${f(c[1])}L${f(d[0] + R)} ${f(d[1])}Q${f(d[0])} ${f(d[1])} ${f(d[0])} ${f(d[1] - R)}L${f(a[0])} ${f(a[1] + R)}Q${f(a[0])} ${f(a[1])} ${f(a[0] + R)} ${f(a[1])}Z`;
}

const CRACK = [[14, 0], [19, 9], [15, 16], [23, 24], [19, 31], [25, 40]] as const;
const CRACK_D = 'M' + CRACK.map(([x, y]) => `${x} ${y}`).join('L');
const LEFT_HALF = `M-2 -2L${CRACK.map(([x, y]) => `${x} ${y}`).join('L')}L25 42L-2 42Z`;
const RIGHT_HALF = `M${CRACK.map(([x, y]) => `${x} ${y}`).join('L')}L25 42L42 42L42 -2L14 -2Z`;

export function Tile({ kind, size, seed = 0, state = 'normal' }: TileProps): ReactElement {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const r = rnd(seed * 7 + COLORS.indexOf(kind) + 3);
  const body = bodyPath(r);
  const rot = (r() - 0.5) * 5;
  const hx = 13 + r() * 4;
  const specks = Math.floor(r() * 2.6);
  const speckAt = [[r() * 20 + 10, r() * 18 + 14], [r() * 20 + 10, r() * 18 + 14]];
  const sw = size < 20 ? 2.4 : 1.5;
  const tiny = size < 12;
  const common = { width: size, height: size, viewBox: '0 0 40 40', 'aria-hidden': true as const, 'data-kind': kind, 'data-state': state, focusable: 'false' as const };

  if (state === 'faint') {
    const c = FAINT_LINE[kind];
    return (
      <svg {...common} style={{ display: 'block', flex: 'none' }}>
        <path d={body} fill={CLAY} />
        {tiny ? null : (
          <g opacity={FAINT_OPACITY[kind]}>
            {size >= 20 ? <Frame kind={kind} line={c} /> : null}
            <g transform="translate(20 20)"><Motif kind={kind} line={c} glaze={CLAY} faint sw={sw} /></g>
          </g>
        )}
      </svg>
    );
  }

  const glaze = GLAZE[kind];
  const line = LINE[kind];
  const painted = (
    <>
      <path d={body} fill={glaze} />
      {tiny ? null : (
        <>
          {size >= 20 ? <Frame kind={kind} line={line} /> : null}
          <g transform={`translate(20 20) rotate(${f(rot)})`}><Motif kind={kind} line={line} glaze={glaze} sw={sw} /></g>
        </>
      )}
      <path d={body} fill={`url(#${uid}a)`} />
      <path d={body} fill={`url(#${uid}b)`} />
      {tiny ? null : <ellipse cx={f(hx)} cy="4.6" rx="7" ry="1.5" fill="#fff" opacity=".42" />}
      {size >= 26 ? speckAt.slice(0, specks).map(([x, y], i) => <circle key={i} cx={f(x)} cy={f(y)} r=".5" fill="#000" opacity=".15" />) : null}
    </>
  );
  const defs = (
    <defs>
      <linearGradient id={`${uid}a`} x1="0" y1="0" x2=".62" y2=".62"><stop offset="0" stopColor="#fff" stopOpacity=".36" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <linearGradient id={`${uid}b`} x1=".5" y1=".5" x2="1" y2="1"><stop offset=".35" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".24" /></linearGradient>
      {state === 'broken' ? (
        <>
          <clipPath id={`${uid}l`}><path d={LEFT_HALF} /></clipPath>
          <clipPath id={`${uid}r`}><path d={RIGHT_HALF} /></clipPath>
        </>
      ) : null}
    </defs>
  );
  const shadow = size >= 20 && state !== 'ghost' ? 'drop-shadow(0 1px 1px rgba(0,0,0,.45))' : undefined;

  if (state === 'broken') {
    return (
      <svg {...common} style={{ display: 'block', flex: 'none', filter: shadow }}>
        {defs}
        <g clipPath={`url(#${uid}l)`}><g transform="translate(-.7 .2)">{painted}</g></g>
        <g clipPath={`url(#${uid}r)`}><g transform="translate(.7 -.2)">{painted}</g></g>
        <path d={CRACK_D} stroke={INK} strokeWidth="2" strokeLinejoin="round" fill="none" />
      </svg>
    );
  }
  return (
    <svg {...common} style={{ display: 'block', flex: 'none', filter: shadow }}>
      {defs}
      <g opacity={state === 'ghost' ? 0.5 : 1}>{painted}</g>
      {state === 'ghost' ? <path d={body} fill="none" stroke={GOLD} strokeWidth="2" strokeDasharray="4 3" /> : null}
    </svg>
  );
}
