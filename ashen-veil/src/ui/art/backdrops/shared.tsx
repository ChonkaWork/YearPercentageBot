import type { ReactNode } from 'react';
import type { ArtProps } from '../types';

export const W = 1600;
export const H = 900;

/** Deterministic PRNG so procedural silhouettes are identical on every render. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n: number) => Math.round(n * 10) / 10;

/** Closed silhouette of a ridge line across [x0, x1], filled down to `bottom`. */
export function ridge(
  seed: number,
  baseY: number,
  amp: number,
  segments: number,
  opts: { jagged?: boolean; x0?: number; x1?: number; bottom?: number } = {},
): string {
  const r = rng(seed);
  const x0 = opts.x0 ?? -20;
  const x1 = opts.x1 ?? W + 20;
  const bottom = opts.bottom ?? H + 20;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= segments; i++) {
    const x = x0 + ((x1 - x0) * i) / segments + (i > 0 && i < segments ? (r() - 0.5) * ((x1 - x0) / segments) * 0.5 : 0);
    const y = baseY + (r() - 0.5) * 2 * amp * (0.4 + 0.6 * r());
    pts.push([x, y]);
  }
  let d = `M${f(x0)} ${bottom} L${f(pts[0][0])} ${f(pts[0][1])}`;
  if (opts.jagged) {
    for (let i = 1; i < pts.length; i++) d += ` L${f(pts[i][0])} ${f(pts[i][1])}`;
  } else {
    for (let i = 1; i < pts.length; i++) {
      const [px, py] = pts[i - 1];
      const [x, y] = pts[i];
      d += ` Q${f(px)} ${f(py)} ${f((px + x) / 2)} ${f((py + y) / 2)}`;
    }
    const last = pts[pts.length - 1];
    d += ` L${f(last[0])} ${f(last[1])}`;
  }
  return `${d} L${f(x1)} ${bottom} Z`;
}

/** Random points inside a box: [x, y, radius, opacity]. */
export function scatter(
  seed: number,
  count: number,
  box: { x0: number; x1: number; y0: number; y1: number },
  r0: number,
  r1: number,
): Array<[number, number, number, number]> {
  const r = rng(seed);
  const out: Array<[number, number, number, number]> = [];
  for (let i = 0; i < count; i++) {
    out.push([
      f(box.x0 + r() * (box.x1 - box.x0)),
      f(box.y0 + r() * (box.y1 - box.y0)),
      f(r0 + r() * r() * (r1 - r0)),
      Math.round((0.25 + r() * 0.75) * 100) / 100,
    ]);
  }
  return out;
}

/** Recursive dead-tree branches, grouped by depth (so each depth gets its own stroke width). */
export function deadTree(seed: number, x: number, y: number, height: number, depth = 5): string[] {
  const r = rng(seed);
  const levels: string[] = Array.from({ length: depth + 1 }, () => '');
  const grow = (sx: number, sy: number, len: number, ang: number, d: number) => {
    const bend = (r() - 0.5) * 0.5;
    const ex = sx + Math.cos(ang) * len;
    const ey = sy + Math.sin(ang) * len;
    const cx = sx + Math.cos(ang + bend) * len * 0.55;
    const cy = sy + Math.sin(ang + bend) * len * 0.55;
    levels[depth - d] += `M${f(sx)} ${f(sy)} Q${f(cx)} ${f(cy)} ${f(ex)} ${f(ey)} `;
    if (d <= 0) return;
    const n = d > 3 ? 2 : 2 + (r() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const spread = 0.35 + r() * 0.55;
      const na = ang + (i === 0 ? -spread : i === 1 ? spread * 0.9 : (r() - 0.5) * 0.4);
      grow(ex, ey, len * (0.62 + r() * 0.18), na, d - 1);
    }
  };
  grow(x, y, height * 0.38, -Math.PI / 2 + (r() - 0.5) * 0.2, depth);
  return levels;
}

/** Pointed (equilateral) gothic arch, apex at (cx, top), sides down to `bottom`. */
export function gothicArch(cx: number, top: number, w: number, bottom: number): string {
  const r = w;
  const spring = top + w * 0.866;
  return `M${f(cx - w / 2)} ${f(bottom)} L${f(cx - w / 2)} ${f(spring)} A${f(r)} ${f(r)} 0 0 1 ${f(cx)} ${f(top)} A${f(r)} ${f(r)} 0 0 1 ${f(cx + w / 2)} ${f(spring)} L${f(cx + w / 2)} ${f(bottom)} Z`;
}

/** Simple spire / pinnacle triangle. */
export function spire(cx: number, base: number, w: number, h: number): string {
  return `M${f(cx - w / 2)} ${f(base)} L${f(cx)} ${f(base - h)} L${f(cx + w / 2)} ${f(base)} Z`;
}

/** Ragged, broken top edge from (x0, y) to (x1, y) — for ruined walls and towers. */
export function brokenTop(seed: number, x0: number, x1: number, y: number, depth: number, steps = 8): string {
  const r = rng(seed);
  let d = '';
  for (let i = 1; i < steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    d += ` L${f(x)} ${f(y + r() * depth)}`;
  }
  return d;
}

/** Wrapper for full-screen backdrops. */
export function BackdropSvg({ className, style, title, children }: ArtProps & { children: ReactNode }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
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

/** Edge-darkening vignette overlay. */
export function Vignette({ gid, strength = 0.75 }: { gid: string; strength?: number }) {
  return (
    <>
      <defs>
        <radialGradient id={gid} cx="0.5" cy="0.45" r="0.75">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity={strength} />
        </radialGradient>
      </defs>
      <rect x={0} y={0} width={W} height={H} fill={`url(#${gid})`} />
    </>
  );
}

/** Soft horizontal fog bank built from layered gradient ellipses (no blur filter). */
export function FogBank({
  gid,
  seed,
  y,
  spread,
  color,
  opacity,
  count = 7,
}: {
  gid: string;
  seed: number;
  y: number;
  spread: number;
  color: string;
  opacity: number;
  count?: number;
}) {
  const r = rng(seed);
  const items = Array.from({ length: count }, (_, i) => ({
    cx: f(-100 + ((W + 200) * (i + r() * 0.8)) / count),
    cy: f(y + (r() - 0.5) * spread),
    rx: f(220 + r() * 260),
    ry: f(28 + r() * spread * 0.6),
  }));
  return (
    <>
      <defs>
        <radialGradient id={gid}>
          <stop offset="0" stopColor={color} stopOpacity={opacity} />
          <stop offset="0.55" stopColor={color} stopOpacity={opacity * 0.45} />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      {items.map((it, i) => (
        <ellipse key={i} cx={it.cx} cy={it.cy} rx={it.rx} ry={it.ry} fill={`url(#${gid})`} />
      ))}
    </>
  );
}

/** Particle field (ash, embers, motes). */
export function Particles({
  points,
  color,
  glow,
}: {
  points: ReadonlyArray<readonly [number, number, number, number]>;
  color: string;
  glow?: string;
}) {
  return (
    <g>
      {glow
        ? points
            .filter((p) => p[2] > 1.4)
            .map(([x, y, rr, o], i) => <circle key={`g${i}`} cx={x} cy={y} r={rr * 3} fill={glow} opacity={o * 0.18} />)
        : null}
      {points.map(([x, y, rr, o], i) => (
        <circle key={i} cx={x} cy={y} r={rr} fill={color} opacity={o} />
      ))}
    </g>
  );
}
