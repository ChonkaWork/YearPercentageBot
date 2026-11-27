import type { ReactNode } from 'react';
import type { ArtProps } from '../../types';

/** Root <svg> for every 240x240 portrait: handles sizing, a11y and class hooks. */
export function PortraitSvg({ art, children }: { art: ArtProps; children: ReactNode }) {
  const { className, style, title } = art;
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

/** Small blur used to make glowing focal points bloom. Keep it on small elements only. */
export function GlowFilter({ id, blur = 2.4 }: { id: string; blur?: number }) {
  return (
    <filter id={id} x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation={blur} />
    </filter>
  );
}

/** Soft contact shadow under a figure. */
export function GroundShadow({
  id,
  cx = 120,
  cy = 228,
  rx = 70,
  ry = 8,
  opacity = 0.75,
}: {
  id: string;
  cx?: number;
  cy?: number;
  rx?: number;
  ry?: number;
  opacity?: number;
}) {
  return (
    <>
      <defs>
        <radialGradient id={id}>
          <stop offset="0" stopColor="#000" stopOpacity={opacity} />
          <stop offset="0.6" stopColor="#000" stopOpacity={opacity * 0.45} />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id})`} />
    </>
  );
}

/** Soft coloured light behind a figure: cheap gradient instead of a blur filter. */
export function Aura({
  id,
  color,
  cx = 120,
  cy = 120,
  rx = 95,
  ry = 110,
  opacity = 0.22,
}: {
  id: string;
  color: string;
  cx?: number;
  cy?: number;
  rx?: number;
  ry?: number;
  opacity?: number;
}) {
  return (
    <>
      <defs>
        <radialGradient id={id}>
          <stop offset="0" stopColor={color} stopOpacity={opacity} />
          <stop offset="0.55" stopColor={color} stopOpacity={opacity * 0.35} />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id})`} />
    </>
  );
}

/** Deterministic drifting motes (embers, ash, spores). */
export function Motes({
  points,
  color,
  glowId,
  className = 'av-drift',
}: {
  points: ReadonlyArray<readonly [number, number, number, number?]>;
  color: string;
  glowId?: string;
  className?: string;
}) {
  return (
    <g className={className}>
      {glowId ? (
        <g filter={`url(#${glowId})`} opacity="0.8">
          {points.map(([x, y, r], i) => (
            <circle key={`g${i}`} cx={x} cy={y} r={r * 1.8} fill={color} />
          ))}
        </g>
      ) : null}
      {points.map(([x, y, r, o], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={color} opacity={o ?? 0.9} />
      ))}
    </g>
  );
}
