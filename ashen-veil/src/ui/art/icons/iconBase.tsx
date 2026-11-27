import type { ReactNode } from 'react';
import type { IconProps } from '../types';
import { useSvgId } from '../useSvgId';

/** Ink colour used for outlines across every icon set. */
export const INK = '#0b0a0d';

/** [offset, colour, opacity?] */
export type Stop = readonly [number, string, number?];

function stops(list: readonly Stop[]): ReactNode {
  return list.map(([o, c, op], i) => <stop key={i} offset={o} stopColor={c} stopOpacity={op ?? 1} />);
}

export function LG(props: {
  id: string;
  stops: readonly Stop[];
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
}) {
  const { id, x1 = 0, y1 = 0, x2 = 0, y2 = 1 } = props;
  return (
    <linearGradient id={id} x1={x1} y1={y1} x2={x2} y2={y2}>
      {stops(props.stops)}
    </linearGradient>
  );
}

export function RG(props: {
  id: string;
  stops: readonly Stop[];
  cx?: number;
  cy?: number;
  r?: number;
  fx?: number;
  fy?: number;
}) {
  const { id, cx = 0.5, cy = 0.5, r = 0.5, fx, fy } = props;
  return (
    <radialGradient id={id} cx={cx} cy={cy} r={r} fx={fx ?? cx} fy={fy ?? cy}>
      {stops(props.stops)}
    </radialGradient>
  );
}

/** Per-instance id helpers: `id('x')` for definitions, `u('x')` for `url(#...)` references. */
export function useDefs(): { id: (n: string) => string; u: (n: string) => string } {
  const id = useSvgId();
  return { id, u: (n: string) => `url(#${id(n)})` };
}

/** Shared SVG wrapper handling sizing, class/style passthrough and accessibility. */
export function IconSvg(props: {
  p: IconProps;
  viewBox: string;
  defaultSize: number;
  children: ReactNode;
}) {
  const { p, viewBox, defaultSize, children } = props;
  const size = p.size ?? defaultSize;
  const labelled = Boolean(p.title);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBox}
      width={size}
      height={size}
      className={p.className}
      style={p.style}
      role={labelled ? 'img' : undefined}
      aria-hidden={labelled ? undefined : true}
      focusable="false"
    >
      {labelled ? <title>{p.title}</title> : null}
      {children}
    </svg>
  );
}

/** Points of a regular star / gear outline, as an SVG path string. */
export function starPath(cx: number, cy: number, outer: number, inner: number, points: number, rot = -90): string {
  const parts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = ((rot + (i * 180) / points) * Math.PI) / 180;
    parts.push(`${i === 0 ? 'M' : 'L'}${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return parts.join(' ') + ' Z';
}

/** Gear outline with square-ish teeth. */
export function gearPath(cx: number, cy: number, outer: number, inner: number, teeth: number): string {
  const parts: string[] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    const pts: [number, number][] = [
      [inner, a - step * 0.5],
      [inner, a - step * 0.28],
      [outer, a - step * 0.18],
      [outer, a + step * 0.18],
      [inner, a + step * 0.28],
    ];
    pts.forEach(([r, ang], j) => {
      const cmd = i === 0 && j === 0 ? 'M' : 'L';
      parts.push(`${cmd}${(cx + r * Math.cos(ang)).toFixed(2)} ${(cy + r * Math.sin(ang)).toFixed(2)}`);
    });
  }
  return parts.join(' ') + ' Z';
}

/** Scalloped (wax-seal) outline. */
export function scallopPath(cx: number, cy: number, r: number, bumps: number, depth: number): string {
  const parts: string[] = [];
  const n = bumps * 8;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r + depth * Math.cos(a * bumps);
    parts.push(`${i === 0 ? 'M' : 'L'}${(cx + rr * Math.cos(a)).toFixed(2)} ${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return parts.join(' ') + ' Z';
}

/** Common heart path inside a box (x, y, w, h). */
export function heartPath(x: number, y: number, w: number, h: number): string {
  const p = (px: number, py: number) => `${(x + px * w).toFixed(2)} ${(y + py * h).toFixed(2)}`;
  return [
    `M${p(0.5, 1)}`,
    `C${p(0.18, 0.8)} ${p(0, 0.58)} ${p(0, 0.32)}`,
    `C${p(0, 0.12)} ${p(0.14, 0)} ${p(0.28, 0)}`,
    `C${p(0.39, 0)} ${p(0.47, 0.07)} ${p(0.5, 0.17)}`,
    `C${p(0.53, 0.07)} ${p(0.61, 0)} ${p(0.72, 0)}`,
    `C${p(0.86, 0)} ${p(1, 0.12)} ${p(1, 0.32)}`,
    `C${p(1, 0.58)} ${p(0.82, 0.8)} ${p(0.5, 1)}`,
    'Z',
  ].join(' ');
}

/** Skull silhouette path within a box; eye/nose holes are drawn separately. */
export function skullPath(x: number, y: number, w: number, h: number): string {
  const p = (px: number, py: number) => `${(x + px * w).toFixed(2)} ${(y + py * h).toFixed(2)}`;
  return [
    `M${p(0.5, 0)}`,
    `C${p(0.82, 0)} ${p(1, 0.22)} ${p(1, 0.48)}`,
    `C${p(1, 0.64)} ${p(0.92, 0.72)} ${p(0.82, 0.76)}`,
    `L${p(0.8, 0.96)}`,
    `C${p(0.7, 1)} ${p(0.3, 1)} ${p(0.2, 0.96)}`,
    `L${p(0.18, 0.76)}`,
    `C${p(0.08, 0.72)} ${p(0, 0.64)} ${p(0, 0.48)}`,
    `C${p(0, 0.22)} ${p(0.18, 0)} ${p(0.5, 0)}`,
    'Z',
  ].join(' ');
}
