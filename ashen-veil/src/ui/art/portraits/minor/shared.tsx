import type { ReactNode } from 'react';
import type { ArtProps } from '../../types';

/** Standard 240x240 portrait wrapper with accessibility handling. */
export function PortraitSvg({ className, style, title, children }: ArtProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 240 240"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={style}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

/** Soft elliptical ground shadow. */
export function GroundShadow({
  gid,
  cx = 120,
  cy = 228,
  rx = 80,
  ry = 8,
  opacity = 0.7,
}: {
  gid: string;
  cx?: number;
  cy?: number;
  rx?: number;
  ry?: number;
  opacity?: number;
}) {
  return (
    <>
      <defs>
        <radialGradient id={gid}>
          <stop offset="0" stopColor="#000" stopOpacity={opacity} />
          <stop offset="0.6" stopColor="#000" stopOpacity={opacity * 0.45} />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${gid})`} />
    </>
  );
}

/** Small gaussian blur filter used for glows. */
export function GlowFilter({ fid, blur = 2.4 }: { fid: string; blur?: number }) {
  return (
    <filter id={fid} x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation={blur} />
    </filter>
  );
}

/** Vertical rim-light gradient: bright at top, fading out by `fade`. */
export function RimGradient({
  gid,
  color,
  opacity = 0.85,
  fade = 0.55,
  x1 = '0',
  y1 = '0',
  x2 = '0',
  y2 = '1',
}: {
  gid: string;
  color: string;
  opacity?: number;
  fade?: number;
  x1?: string;
  y1?: string;
  x2?: string;
  y2?: string;
}) {
  return (
    <linearGradient id={gid} x1={x1} y1={y1} x2={x2} y2={y2}>
      <stop offset="0" stopColor={color} stopOpacity={opacity} />
      <stop offset={fade} stopColor={color} stopOpacity="0" />
    </linearGradient>
  );
}

/** Scattered ember sparks. Points are [x, y, r]. */
export function Embers({
  points,
  color = '#f0a040',
  core = '#ffe2a8',
  glowId,
}: {
  points: ReadonlyArray<readonly [number, number, number]>;
  color?: string;
  core?: string;
  glowId: string;
}) {
  return (
    <g>
      <g filter={`url(#${glowId})`} opacity="0.8">
        {points.map(([x, y, r], i) => (
          <circle key={`g${i}`} cx={x} cy={y} r={r * 2.2} fill={color} />
        ))}
      </g>
      {points.map(([x, y, r], i) => (
        <circle key={`c${i}`} cx={x} cy={y} r={r} fill={core} />
      ))}
    </g>
  );
}

/**
 * Painterly mottling clipped to the filtered shape's alpha.
 * Apply to a duplicate of a silhouette path: `<path d={...} filter={`url(#${fid})`} />`.
 * `tone` 'dark' produces grime/shadow mottling, 'light' produces dusty highlights.
 */
export function GrainFilter({
  fid,
  freq = 0.75,
  strength = 0.4,
  seed = 7,
  tone = 'dark',
}: {
  fid: string;
  freq?: number;
  strength?: number;
  seed?: number;
  tone?: 'dark' | 'light';
}) {
  const c = tone === 'dark' ? 0 : 1;
  return (
    <filter id={fid} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency={freq} numOctaves={3} seed={seed} result="n" />
      <feColorMatrix
        in="n"
        type="matrix"
        values={`0 0 0 0 ${c}  0 0 0 0 ${c}  0 0 0 0 ${c}  ${strength * 3.2} 0 0 0 ${-strength * 1.25}`}
        result="a"
      />
      <feComposite in="a" in2="SourceAlpha" operator="in" />
    </filter>
  );
}
