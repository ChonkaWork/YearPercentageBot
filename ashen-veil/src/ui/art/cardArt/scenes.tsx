import type { FC, ReactElement } from 'react';
import type { SceneId } from '../../../content/artIds';
import type { Palette } from './palettes';
import { between, f, makeRng, smoothPath } from './rng';

export interface SceneProps {
  w: number;
  h: number;
  p: Palette;
  seed: number;
  /** url(#...) of a radial fog gradient (fog colour centre, transparent edge). */
  fog: string;
  /** url(#...) of a radial glow gradient (accent centre, transparent edge). */
  glow: string;
}

/** Soft mist band made of overlapping radial-gradient ellipses. */
function Mist({ w, y, h, fog, r, opacity }: { w: number; y: number; h: number; fog: string; r: () => number; opacity: number }) {
  const n = 3;
  const items: ReactElement[] = [];
  for (let i = 0; i < n; i++) {
    const cx = (w / n) * (i + 0.5) + between(r, -w * 0.08, w * 0.08);
    items.push(
      <ellipse
        key={i}
        cx={f(cx)}
        cy={f(y + between(r, -h * 0.3, h * 0.3))}
        rx={f(w * between(r, 0.32, 0.48))}
        ry={f(h)}
        fill={fog}
        opacity={opacity}
      />,
    );
  }
  return <g>{items}</g>;
}

/** Undulating ground band starting near y. */
function ground(w: number, h: number, y: number, r: () => number, bumps = 6, amp = 4): string {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= bumps; i++) pts.push([(w / bumps) * i, y + between(r, -amp, amp)]);
  return `${smoothPath(pts)} L${w} ${h} L0 ${h} Z`;
}

/** x position avoiding the central motif zone. */
function edgeX(w: number, r: () => number): number {
  return r() < 0.5 ? between(r, 0.02, 0.3) * w : between(r, 0.7, 0.98) * w;
}

const Ruins: FC<SceneProps> = ({ w, h, p, seed, fog }) => {
  const r = makeRng(seed);
  const hy = h * 0.74;
  const farPts: Array<[number, number]> = [];
  for (let i = 0; i <= 8; i++) farPts.push([(w / 8) * i, hy - between(r, 4, 16)]);
  const far = `${smoothPath(farPts)} L${w} ${h} L0 ${h} Z`;
  // distant broken towers
  const towers: ReactElement[] = [];
  const tc = 1 + Math.floor(r() * 2);
  for (let i = 0; i < tc; i++) {
    const x = edgeX(w, r);
    const tw = between(r, 6, 10);
    const th = between(r, 22, 40);
    const top = hy - th;
    towers.push(
      <path
        key={i}
        d={`M${f(x - tw / 2)} ${f(hy)} L${f(x - tw / 2)} ${f(top + 4)} L${f(x - tw / 4)} ${f(top)} L${f(x)} ${f(top + 5)} L${f(x + tw / 4)} ${f(top + 1)} L${f(x + tw / 2)} ${f(top + 7)} L${f(x + tw / 2)} ${f(hy)} Z`}
        fill={p.far}
      />,
    );
  }
  // near columns
  const cols: ReactElement[] = [];
  const cc = 2 + Math.floor(r() * 3);
  const gy = hy + 8;
  for (let i = 0; i < cc; i++) {
    const x = edgeX(w, r);
    const cw = between(r, 7, 11);
    const ch = between(r, 18, 46);
    const top = gy - ch;
    const broken = r() < 0.6;
    const d = broken
      ? `M${f(x - cw / 2)} ${f(gy)} L${f(x - cw / 2)} ${f(top + 3)} L${f(x - cw / 6)} ${f(top - 2)} L${f(x + cw / 8)} ${f(top + 4)} L${f(x + cw / 2)} ${f(top)} L${f(x + cw / 2)} ${f(gy)} Z`
      : `M${f(x - cw / 2)} ${f(gy)} L${f(x - cw / 2)} ${f(top + 4)} L${f(x - cw / 2 - 2.5)} ${f(top + 2)} L${f(x - cw / 2 - 2.5)} ${f(top)} L${f(x + cw / 2 + 2.5)} ${f(top)} L${f(x + cw / 2 + 2.5)} ${f(top + 2)} L${f(x + cw / 2)} ${f(top + 4)} L${f(x + cw / 2)} ${f(gy)} Z`;
    cols.push(
      <g key={i}>
        <path d={d} fill={p.near} />
        <rect x={f(x - cw / 2 - 3)} y={f(gy - 3)} width={f(cw + 6)} height={4} fill={p.near} />
        <path d={`M${f(x - cw / 2 + 0.6)} ${f(gy - 2)} L${f(x - cw / 2 + 0.6)} ${f(top + 5)}`} stroke={p.glow} strokeWidth={0.6} opacity={0.35} />
      </g>,
    );
  }
  // broken arch
  const ax = edgeX(w, r);
  const aw = between(r, 26, 36);
  const ah = between(r, 30, 44);
  const dir = ax < w / 2 ? 1 : -1;
  const arch = `M${f(ax)} ${f(gy)} L${f(ax)} ${f(gy - ah)} Q${f(ax)} ${f(gy - ah - aw * 0.55)} ${f(ax + dir * aw * 0.55)} ${f(gy - ah - aw * 0.42)}`;
  const rubble: ReactElement[] = [];
  for (let i = 0; i < 5; i++) {
    const x = between(r, 0, w);
    const s = between(r, 2, 5);
    rubble.push(
      <path key={i} d={`M${f(x - s)} ${f(gy + 2)} L${f(x - s * 0.4)} ${f(gy - s)} L${f(x + s)} ${f(gy - s * 0.3)} L${f(x + s * 0.8)} ${f(gy + 2)} Z`} fill={p.near} />,
    );
  }
  return (
    <g>
      <path d={far} fill={p.far} opacity={0.85} />
      {towers}
      <Mist w={w} y={hy} h={h * 0.12} fog={fog} r={r} opacity={0.45} />
      <path d={arch} stroke={p.near} strokeWidth={7} fill="none" />
      {cols}
      {rubble}
      <path d={ground(w, h, gy, r, 6, 2.5)} fill={p.near} />
    </g>
  );
};

const Cathedral: FC<SceneProps> = ({ w, h, p, seed, fog, glow }) => {
  const r = makeRng(seed);
  const hy = h * 0.76;
  const cx = w * between(r, 0.3, 0.7);
  const s = h / 140;
  const bw = 56 * s;
  const bodyTop = hy - 34 * s;
  const roofTop = hy - 58 * s;
  const tw = 12 * s;
  const towerTop = hy - 54 * s;
  const spireTop = hy - 86 * s;
  const L = cx - bw / 2;
  const R = cx + bw / 2;
  const d = [
    `M${f(L - tw)} ${f(hy)}`,
    `L${f(L - tw)} ${f(towerTop)} L${f(L - tw / 2)} ${f(spireTop)} L${f(L)} ${f(towerTop)}`,
    `L${f(L)} ${f(bodyTop)} L${f(cx)} ${f(roofTop)} L${f(R)} ${f(bodyTop)}`,
    `L${f(R)} ${f(towerTop)} L${f(R + tw / 2)} ${f(spireTop)} L${f(R + tw)} ${f(towerTop)}`,
    `L${f(R + tw)} ${f(hy)} Z`,
  ].join(' ');
  // side chapels / buttresses
  const side = `M${f(L - tw - 18 * s)} ${f(hy)} L${f(L - tw - 18 * s)} ${f(hy - 18 * s)} L${f(L - tw - 9 * s)} ${f(hy - 26 * s)} L${f(L - tw)} ${f(hy - 18 * s)} Z M${f(R + tw)} ${f(hy - 18 * s)} L${f(R + tw + 9 * s)} ${f(hy - 26 * s)} L${f(R + tw + 18 * s)} ${f(hy - 18 * s)} L${f(R + tw + 18 * s)} ${f(hy)} Z`;
  const winY = bodyTop + 6 * s;
  const lancets: ReactElement[] = [];
  for (let i = -1; i <= 1; i += 2) {
    const x = cx + i * 16 * s;
    lancets.push(
      <path
        key={i}
        d={`M${f(x - 2.4 * s)} ${f(winY + 18 * s)} L${f(x - 2.4 * s)} ${f(winY + 6 * s)} Q${f(x)} ${f(winY)} ${f(x + 2.4 * s)} ${f(winY + 6 * s)} L${f(x + 2.4 * s)} ${f(winY + 18 * s)} Z`}
        fill={p.accent}
        opacity={0.5}
      />,
    );
  }
  const farPts: Array<[number, number]> = [];
  for (let i = 0; i <= 6; i++) farPts.push([(w / 6) * i, hy - between(r, 0, 10)]);
  return (
    <g>
      <path d={`${smoothPath(farPts)} L${w} ${h} L0 ${h} Z`} fill={p.far} opacity={0.7} />
      <circle cx={f(cx)} cy={f(bodyTop - 2 * s)} r={f(30 * s)} fill={glow} opacity={0.35} />
      <path d={side} fill={p.far} />
      <path d={d} fill={p.far} />
      <path d={d} fill={p.near} opacity={0.55} />
      <circle cx={f(cx)} cy={f(bodyTop + 2 * s)} r={f(6 * s)} fill={p.accent} opacity={0.55} />
      <circle cx={f(cx)} cy={f(bodyTop + 2 * s)} r={f(6 * s)} fill="none" stroke={p.near} strokeWidth={1.2} />
      <path d={`M${f(cx - 6 * s)} ${f(bodyTop + 2 * s)} L${f(cx + 6 * s)} ${f(bodyTop + 2 * s)} M${f(cx)} ${f(bodyTop - 4 * s)} L${f(cx)} ${f(bodyTop + 8 * s)}`} stroke={p.near} strokeWidth={0.9} />
      {lancets}
      <Mist w={w} y={hy + 2} h={h * 0.1} fog={fog} r={r} opacity={0.5} />
      <path d={ground(w, h, hy + 6, r, 5, 2)} fill={p.near} />
    </g>
  );
};

function tree(x: number, base: number, height: number, r: () => number): string {
  let d = '';
  const branch = (x0: number, y0: number, len: number, ang: number, depth: number) => {
    const x1 = x0 + Math.cos(ang) * len;
    const y1 = y0 + Math.sin(ang) * len;
    const mx = (x0 + x1) / 2 + between(r, -len * 0.15, len * 0.15);
    const my = (y0 + y1) / 2;
    d += `M${f(x0)} ${f(y0)} Q${f(mx)} ${f(my)} ${f(x1)} ${f(y1)} `;
    if (depth <= 0) return;
    const kids = depth > 1 ? 2 : 2 + Math.floor(r() * 2);
    for (let k = 0; k < kids; k++) {
      branch(x1, y1, len * between(r, 0.55, 0.75), ang + between(r, -0.75, 0.75), depth - 1);
    }
  };
  branch(x, base, height * 0.45, -Math.PI / 2 + between(r, -0.15, 0.15), 3);
  return d;
}

const Forest: FC<SceneProps> = ({ w, h, p, seed, fog }) => {
  const r = makeRng(seed);
  const hy = h * 0.72;
  let line = `M0 ${f(hy)}`;
  const n = Math.round(w / 6);
  for (let i = 0; i <= n; i++) {
    const x = (w / n) * i;
    const peak = hy - between(r, 6, 20);
    line += ` L${f(x - 2)} ${f(hy - 3)} L${f(x)} ${f(peak)} L${f(x + 2)} ${f(hy - 3)}`;
  }
  line += ` L${w} ${h} L0 ${h} Z`;
  const trees: ReactElement[] = [];
  const tc = 2 + Math.floor(r() * 3);
  const gy = hy + 10;
  for (let i = 0; i < tc; i++) {
    const x = edgeX(w, r);
    const th = between(r, 40, 70) * (h / 140);
    trees.push(
      <g key={i}>
        <path d={`M${f(x - 3)} ${f(gy)} Q${f(x - 1.5)} ${f(gy - th * 0.3)} ${f(x)} ${f(gy - th * 0.45)} Q${f(x + 1.5)} ${f(gy - th * 0.3)} ${f(x + 3)} ${f(gy)} Z`} fill={p.near} />
        <path d={tree(x, gy - th * 0.4, th, r)} stroke={p.near} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      </g>,
    );
  }
  return (
    <g>
      <path d={line} fill={p.far} opacity={0.8} />
      <Mist w={w} y={hy} h={h * 0.14} fog={fog} r={r} opacity={0.5} />
      {trees}
      <path d={ground(w, h, gy, r, 6, 3)} fill={p.near} />
    </g>
  );
};

const Void: FC<SceneProps> = ({ w, h, p, seed, glow }) => {
  const r = makeRng(seed);
  const stars: ReactElement[] = [];
  for (let i = 0; i < 18; i++) {
    stars.push(
      <circle key={i} cx={f(between(r, 0, w))} cy={f(between(r, 0, h * 0.8))} r={f(between(r, 0.3, 0.9))} fill={p.hot} opacity={f(between(r, 0.25, 0.8))} />,
    );
  }
  const rocks: ReactElement[] = [];
  const rc = 2 + Math.floor(r() * 2);
  for (let i = 0; i < rc; i++) {
    const x = edgeX(w, r);
    const y = between(r, h * 0.3, h * 0.8);
    const s = between(r, 7, 13) * (h / 140);
    const top = `M${f(x - s)} ${f(y)} L${f(x - s * 0.5)} ${f(y - s * 0.28)} L${f(x + s * 0.6)} ${f(y - s * 0.3)} L${f(x + s)} ${f(y)} L${f(x + s * 0.2)} ${f(y + s * 0.18)} Z`;
    const body = `M${f(x - s)} ${f(y)} L${f(x + s * 0.2)} ${f(y + s * 0.18)} L${f(x + s)} ${f(y)} L${f(x + s * 0.55)} ${f(y + s * 0.45)} L${f(x + s * 0.15)} ${f(y + s * 1.25)} L${f(x - s * 0.15)} ${f(y + s * 0.7)} L${f(x - s * 0.6)} ${f(y + s * 0.4)} Z`;
    rocks.push(
      <g key={i}>
        <path d={body} fill={p.far} />
        <path d={top} fill={p.fog} opacity={0.75} />
        <path d={`M${f(x - s)} ${f(y)} L${f(x - s * 0.5)} ${f(y - s * 0.28)} L${f(x + s * 0.6)} ${f(y - s * 0.3)} L${f(x + s)} ${f(y)}`} stroke={p.accent} strokeWidth={0.7} fill="none" opacity={0.55} />
        <path d={`M${f(x + s * 0.15)} ${f(y + s * 1.25)} L${f(x + s * 0.1)} ${f(y + s * 1.7)}`} stroke={p.near} strokeWidth={0.8} opacity={0.6} />
      </g>,
    );
  }
  const cx = w / 2 + between(r, -w * 0.1, w * 0.1);
  const cy = h * 0.52;
  return (
    <g>
      {stars}
      <ellipse cx={f(cx)} cy={f(cy)} rx={f(w * 0.42)} ry={f(h * 0.16)} fill="none" stroke={p.glow} strokeWidth={1.4} opacity={0.3} transform={`rotate(${f(between(r, -14, 14))} ${f(cx)} ${f(cy)})`} />
      <ellipse cx={f(cx)} cy={f(cy)} rx={f(w * 0.32)} ry={f(h * 0.1)} fill="none" stroke={p.accent} strokeWidth={0.8} opacity={0.25} strokeDasharray="6 4" transform={`rotate(${f(between(r, -20, 20))} ${f(cx)} ${f(cy)})`} />
      <circle cx={f(cx)} cy={f(cy)} r={f(h * 0.3)} fill={glow} opacity={0.25} />
      {rocks}
    </g>
  );
};

const Mountains: FC<SceneProps> = ({ w, h, p, seed, fog, glow }) => {
  const r = makeRng(seed);
  const range = (base: number, amp: number, n: number): string => {
    let d = `M0 ${f(base)}`;
    for (let i = 0; i <= n; i++) {
      const x = (w / n) * i;
      d += ` L${f(x - w / n / 2)} ${f(base - between(r, amp * 0.2, amp * 0.5))} L${f(x)} ${f(base - between(r, amp * 0.6, amp))}`;
    }
    return `${d} L${w} ${h} L0 ${h} Z`;
  };
  const hy = h * 0.74;
  // rim-lit ridge on the far range
  const ridge = range(hy - 4, h * 0.36, 4);
  return (
    <g>
      <circle cx={f(w * between(r, 0.2, 0.8))} cy={f(h * 0.3)} r={f(h * 0.22)} fill={glow} opacity={0.3} />
      <path d={ridge} fill={p.far} opacity={0.75} />
      <path d={ridge} fill="none" stroke={p.glow} strokeWidth={0.7} opacity={0.35} />
      <Mist w={w} y={hy - 4} h={h * 0.12} fog={fog} r={r} opacity={0.5} />
      <path d={range(hy + 4, h * 0.2, 6)} fill={p.near} opacity={0.75} />
      <path d={ground(w, h, hy + 12, r, 5, 3)} fill={p.near} />
    </g>
  );
};

const Graveyard: FC<SceneProps> = ({ w, h, p, seed, fog }) => {
  const r = makeRng(seed);
  const hy = h * 0.74;
  const gy = hy + 8;
  const farPts: Array<[number, number]> = [];
  for (let i = 0; i <= 6; i++) farPts.push([(w / 6) * i, hy - between(r, 0, 8)]);
  const stones: ReactElement[] = [];
  const sc = 4 + Math.floor(r() * 3);
  const s = h / 140;
  for (let i = 0; i < sc; i++) {
    const x = edgeX(w, r);
    const kind = Math.floor(r() * 3);
    const tilt = between(r, -12, 12);
    const sh = between(r, 10, 18) * s;
    const sw = between(r, 6, 9) * s;
    let d: string;
    if (kind === 0) {
      d = `M${f(x - sw / 2)} ${f(gy)} L${f(x - sw / 2)} ${f(gy - sh + sw / 2)} Q${f(x - sw / 2)} ${f(gy - sh - sw / 3)} ${f(x)} ${f(gy - sh - sw / 3)} Q${f(x + sw / 2)} ${f(gy - sh - sw / 3)} ${f(x + sw / 2)} ${f(gy - sh + sw / 2)} L${f(x + sw / 2)} ${f(gy)} Z`;
    } else if (kind === 1) {
      const t = 1.6 * s;
      d = `M${f(x - t)} ${f(gy)} L${f(x - t)} ${f(gy - sh * 0.62)} L${f(x - sw * 0.6)} ${f(gy - sh * 0.62)} L${f(x - sw * 0.6)} ${f(gy - sh * 0.62 - 2 * t)} L${f(x - t)} ${f(gy - sh * 0.62 - 2 * t)} L${f(x - t)} ${f(gy - sh * 1.1)} L${f(x + t)} ${f(gy - sh * 1.1)} L${f(x + t)} ${f(gy - sh * 0.62 - 2 * t)} L${f(x + sw * 0.6)} ${f(gy - sh * 0.62 - 2 * t)} L${f(x + sw * 0.6)} ${f(gy - sh * 0.62)} L${f(x + t)} ${f(gy - sh * 0.62)} L${f(x + t)} ${f(gy)} Z`;
    } else {
      d = `M${f(x - sw / 2)} ${f(gy)} L${f(x - sw / 2)} ${f(gy - sh)} L${f(x)} ${f(gy - sh - sw / 2)} L${f(x + sw / 2)} ${f(gy - sh)} L${f(x + sw / 2)} ${f(gy)} Z`;
    }
    stones.push(<path key={i} d={d} fill={p.near} transform={`rotate(${f(tilt)} ${f(x)} ${f(gy)})`} />);
  }
  // iron fence
  const fx = between(r, 0, w * 0.6);
  const fw = w * 0.35;
  let fence = `M${f(fx)} ${f(gy - 6 * s)} L${f(fx + fw)} ${f(gy - 6 * s)} M${f(fx)} ${f(gy - 12 * s)} L${f(fx + fw)} ${f(gy - 12 * s)}`;
  for (let x = fx; x <= fx + fw; x += 5 * s) {
    fence += ` M${f(x)} ${f(gy)} L${f(x)} ${f(gy - 16 * s)} M${f(x - 1.2)} ${f(gy - 15 * s)} L${f(x)} ${f(gy - 18 * s)} L${f(x + 1.2)} ${f(gy - 15 * s)}`;
  }
  const tx = r() < 0.5 ? w * 0.08 : w * 0.92;
  const th = 64 * s;
  return (
    <g>
      <path d={`${smoothPath(farPts)} L${w} ${h} L0 ${h} Z`} fill={p.far} opacity={0.75} />
      <Mist w={w} y={hy} h={h * 0.12} fog={fog} r={r} opacity={0.55} />
      <path d={fence} stroke={p.near} strokeWidth={0.9} fill="none" opacity={0.9} />
      <path d={`M${f(tx - 3)} ${f(gy)} Q${f(tx - 1)} ${f(gy - th * 0.3)} ${f(tx)} ${f(gy - th * 0.45)} Q${f(tx + 1)} ${f(gy - th * 0.3)} ${f(tx + 3)} ${f(gy)} Z`} fill={p.near} />
      <path d={tree(tx, gy - th * 0.4, th, r)} stroke={p.near} strokeWidth={1.3} fill="none" strokeLinecap="round" />
      {stones}
      <path d={ground(w, h, gy, r, 6, 2)} fill={p.near} />
    </g>
  );
};

const Shrine: FC<SceneProps> = ({ w, h, p, seed, fog, glow }) => {
  const r = makeRng(seed);
  const hy = h * 0.76;
  const s = h / 140;
  const cx = w / 2;
  const stones: ReactElement[] = [];
  for (let i = 0; i < 4; i++) {
    const x = edgeX(w, r);
    const sh = between(r, 18, 34) * s;
    const sw = between(r, 6, 10) * s;
    stones.push(
      <path key={i} d={`M${f(x - sw / 2)} ${f(hy)} L${f(x - sw / 2 + 1)} ${f(hy - sh)} Q${f(x)} ${f(hy - sh - 3)} ${f(x + sw / 2 - 1)} ${f(hy - sh)} L${f(x + sw / 2)} ${f(hy)} Z`} fill={p.far} />,
    );
  }
  const step = (y: number, half: number) => `M${f(cx - half)} ${f(y)} L${f(cx + half)} ${f(y)} L${f(cx + half)} ${f(y + 5 * s)} L${f(cx - half)} ${f(y + 5 * s)} Z`;
  const candles: ReactElement[] = [];
  for (const dx of [-30, -22, 22, 30]) {
    const x = cx + dx * s;
    const ch = (Math.abs(dx) === 30 ? 8 : 12) * s;
    const top = hy - ch - 1;
    candles.push(
      <g key={dx}>
        <rect x={f(x - 1.4 * s)} y={f(top)} width={f(2.8 * s)} height={f(ch)} fill={p.light} opacity={0.75} />
        <circle cx={f(x)} cy={f(top - 3 * s)} r={f(5 * s)} fill={glow} opacity={0.9} />
        <path d={`M${f(x)} ${f(top - 5 * s)} Q${f(x + 1.4 * s)} ${f(top - 2 * s)} ${f(x)} ${f(top - 0.6)} Q${f(x - 1.4 * s)} ${f(top - 2 * s)} ${f(x)} ${f(top - 5 * s)} Z`} fill={p.hot} />
      </g>,
    );
  }
  return (
    <g>
      {stones}
      <Mist w={w} y={hy - 2} h={h * 0.1} fog={fog} r={r} opacity={0.45} />
      <path d={step(hy - 1, 40 * s)} fill={p.near} />
      <path d={step(hy + 4 * s, 50 * s)} fill={p.near} />
      <path d={`M${f(cx - 40 * s)} ${f(hy - 1)} L${f(cx + 40 * s)} ${f(hy - 1)}`} stroke={p.glow} strokeWidth={0.7} opacity={0.5} />
      {candles}
      <path d={ground(w, h, hy + 9 * s, r, 5, 1.5)} fill={p.near} />
    </g>
  );
};

const Cavern: FC<SceneProps> = ({ w, h, p, seed, fog, glow }) => {
  const r = makeRng(seed);
  // ceiling with stalactites
  let top = `M0 0 L0 ${f(h * 0.12)}`;
  const n = Math.round(w / 14);
  for (let i = 0; i <= n; i++) {
    const x = (w / n) * i;
    const drop = r() < 0.45 ? between(r, h * 0.12, h * 0.3) : between(r, h * 0.04, h * 0.12);
    top += ` L${f(x - 4)} ${f(h * 0.08)} L${f(x)} ${f(drop)} L${f(x + 4)} ${f(h * 0.08)}`;
  }
  top += ` L${w} 0 Z`;
  // side walls
  const wallL = `M0 0 L${f(w * 0.12)} 0 Q${f(w * 0.04)} ${f(h * 0.4)} ${f(w * 0.1)} ${f(h * 0.75)} L${f(w * 0.14)} ${h} L0 ${h} Z`;
  const wallR = `M${w} 0 L${f(w * 0.88)} 0 Q${f(w * 0.96)} ${f(h * 0.45)} ${f(w * 0.9)} ${f(h * 0.75)} L${f(w * 0.86)} ${h} L${w} ${h} Z`;
  let floor = `M0 ${h}`;
  const m = Math.round(w / 20);
  const gy = h * 0.84;
  for (let i = 0; i <= m; i++) {
    const x = (w / m) * i;
    const rise = r() < 0.4 ? between(r, h * 0.1, h * 0.2) : between(r, 0, h * 0.04);
    floor += ` L${f(x - 5)} ${f(gy)} L${f(x)} ${f(gy - rise)} L${f(x + 5)} ${f(gy)}`;
  }
  floor += ` L${w} ${h} Z`;
  return (
    <g>
      <circle cx={f(w * between(r, 0.35, 0.65))} cy={f(h * 0.62)} r={f(h * 0.38)} fill={glow} opacity={0.3} />
      <Mist w={w} y={gy - 6} h={h * 0.12} fog={fog} r={r} opacity={0.4} />
      <path d={top} fill={p.near} />
      <path d={wallL} fill={p.near} />
      <path d={wallR} fill={p.near} />
      <path d={floor} fill={p.near} />
    </g>
  );
};

const NoScene: FC<SceneProps> = ({ w, h, seed, fog }) => {
  const r = makeRng(seed);
  return <Mist w={w} y={h * 0.82} h={h * 0.14} fog={fog} r={r} opacity={0.45} />;
};

export const SCENES: Record<SceneId, FC<SceneProps>> = {
  ruins: Ruins,
  cathedral: Cathedral,
  forest: Forest,
  void: Void,
  mountains: Mountains,
  graveyard: Graveyard,
  shrine: Shrine,
  cavern: Cavern,
  none: NoScene,
};
