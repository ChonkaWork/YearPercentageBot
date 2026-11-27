import { memo, type ReactElement } from 'react';
import type { MotifId, PaletteId, SceneId } from '../../../content/artIds';
import { useSvgId } from '../useSvgId';
import { MOTIFS, type MotifGrads } from './motifs';
import { PALETTES } from './palettes';
import { between, f, hashString, makeRng } from './rng';
import { SCENES } from './scenes';

export interface CardArtProps {
  motif: MotifId;
  secondary?: MotifId;
  palette: PaletteId;
  scene: SceneId;
  /** Any stable string (usually the card id); drives all procedural variation. */
  seed: string;
  /** 'card' = 200x140 art window, 'wide' = 320x180 event illustration. */
  aspect?: 'card' | 'wide';
  className?: string;
  title?: string;
}

/**
 * Procedural painted vignette: sky, scene silhouettes, fog, light, a symbolic motif and particles.
 * Fully deterministic for a given set of props.
 */
export const CardArt = memo(function CardArt({ motif, secondary, palette, scene, seed, aspect = 'card', className, title }: CardArtProps) {
  const sid = useSvgId();
  const p = PALETTES[palette];
  const wide = aspect === 'wide';
  const W = wide ? 320 : 200;
  const H = wide ? 180 : 140;
  const r = makeRng(hashString(`${seed}|${motif}|${palette}`));

  const u = (n: string) => `url(#${sid(n)})`;
  const g: MotifGrads = {
    metal: u('metal'),
    metalV: u('metalV'),
    blade: u('blade'),
    bone: u('bone'),
    flesh: u('flesh'),
    fire: u('fire'),
    fireCore: u('fireCore'),
    glow: u('glow'),
    wood: u('wood'),
    cloth: u('cloth'),
    stone: u('stone'),
    glass: u('glass'),
    liquid: u('liquid'),
    gold: u('gold'),
    shadow: u('shadow'),
  };

  // --- composition parameters (all seeded) ---
  const size = wide ? 132 : 104;
  const cx = wide ? W * between(r, 0.4, 0.6) : W / 2 + between(r, -7, 7);
  const cy = H * 0.5 + between(r, -3, 4);
  const scale = (size / 100) * between(r, 0.95, 1.04);
  const rot = between(r, -6, 6);
  const haloR = size * between(r, 0.62, 0.78);
  const lightX = cx + between(r, -W * 0.25, W * 0.25);
  const rayCount = 4 + Math.floor(r() * 4);
  const rays: ReactElement[] = [];
  for (let i = 0; i < rayCount; i++) {
    const spread = between(r, -0.55, 0.55);
    const len = H * between(r, 1.0, 1.4);
    const wdt = between(r, 4, 12);
    const ex = lightX + Math.sin(spread) * len;
    const ey = -10 + Math.cos(spread) * len;
    rays.push(
      <path
        key={i}
        d={`M${f(lightX - 2)} -10 L${f(lightX + 2)} -10 L${f(ex + wdt)} ${f(ey)} L${f(ex - wdt)} ${f(ey)} Z`}
        fill={u('ray')}
        opacity={f(between(r, 0.06, 0.16))}
      />,
    );
  }
  const sceneSeed = Math.floor(r() * 1e9);
  const ringOn = r() < 0.4;
  const ringR = size * between(r, 0.46, 0.56);
  const secSide = r() < 0.5 ? -1 : 1;
  const secX = cx + secSide * (wide ? W * 0.25 : W * 0.31);
  const secY = cy + between(r, -6, 14);
  const secScale = (size / 100) * (wide ? 0.5 : 0.4);
  const secRot = between(r, -18, 18);
  const particles: ReactElement[] = [];
  const pc = 9 + Math.floor(r() * 8);
  for (let i = 0; i < pc; i++) {
    const x = between(r, 0, W);
    const y = between(r, H * 0.05, H * 0.95);
    const pr = between(r, 0.4, 1.5);
    const glowP = r() < 0.3;
    particles.push(
      <g key={i}>
        {glowP && <circle cx={f(x)} cy={f(y)} r={f(pr * 4)} fill={u('glow')} opacity={0.6} />}
        <circle cx={f(x)} cy={f(y)} r={f(pr)} fill={r() < 0.75 ? p.ember : p.light} opacity={f(between(r, 0.35, 0.95))} />
      </g>,
    );
  }

  const Scene = SCENES[scene];
  const Main = MOTIFS[motif];
  const Sec = secondary ? MOTIFS[secondary] : null;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={className}
      preserveAspectRatio="xMidYMid slice"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      style={{ display: 'block', width: '100%', height: '100%' }}
    >
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={sid('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.sky[0]} />
          <stop offset="0.55" stopColor={p.sky[1]} />
          <stop offset="1" stopColor={p.sky[2]} />
        </linearGradient>
        <radialGradient id={sid('halo')}>
          <stop offset="0" stopColor={p.glow} stopOpacity="0.75" />
          <stop offset="0.45" stopColor={p.glow} stopOpacity="0.28" />
          <stop offset="1" stopColor={p.glow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={sid('ray')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.accent} stopOpacity="1" />
          <stop offset="1" stopColor={p.accent} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={sid('fog')}>
          <stop offset="0" stopColor={p.fog} stopOpacity="0.85" />
          <stop offset="0.6" stopColor={p.fog} stopOpacity="0.3" />
          <stop offset="1" stopColor={p.fog} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={sid('vig')} cx="0.5" cy="0.46" r="0.72">
          <stop offset="0.5" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.88" />
        </radialGradient>
        <linearGradient id={sid('metal')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.45" stopColor={p.mid} />
          <stop offset="1" stopColor={p.dark} />
        </linearGradient>
        <linearGradient id={sid('metalV')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.5" stopColor={p.mid} />
          <stop offset="1" stopColor={p.dark} />
        </linearGradient>
        <linearGradient id={sid('blade')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={p.dark} />
          <stop offset="0.42" stopColor={p.light} />
          <stop offset="0.55" stopColor={p.mid} />
          <stop offset="1" stopColor={p.dark} />
        </linearGradient>
        <linearGradient id={sid('bone')} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#f4ecda" />
          <stop offset="0.5" stopColor="#c8bca2" />
          <stop offset="1" stopColor="#5e5444" />
        </linearGradient>
        <linearGradient id={sid('flesh')} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#e65a50" />
          <stop offset="0.5" stopColor="#9a1e26" />
          <stop offset="1" stopColor="#3a060b" />
        </linearGradient>
        <linearGradient id={sid('fire')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.glow} stopOpacity="0.15" />
          <stop offset="0.3" stopColor={p.glow} stopOpacity="0.95" />
          <stop offset="0.75" stopColor={p.accent} />
          <stop offset="1" stopColor={p.hot} />
        </linearGradient>
        <radialGradient id={sid('fireCore')}>
          <stop offset="0" stopColor={p.hot} />
          <stop offset="0.5" stopColor={p.accent} />
          <stop offset="1" stopColor={p.glow} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={sid('glow')}>
          <stop offset="0" stopColor={p.accent} stopOpacity="0.95" />
          <stop offset="0.4" stopColor={p.glow} stopOpacity="0.45" />
          <stop offset="1" stopColor={p.glow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={sid('wood')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7a5636" />
          <stop offset="0.5" stopColor="#4a2f1c" />
          <stop offset="1" stopColor="#1e120a" />
        </linearGradient>
        <linearGradient id={sid('cloth')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.cloth[0]} />
          <stop offset="1" stopColor={p.cloth[1]} />
        </linearGradient>
        <linearGradient id={sid('stone')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7c7682" />
          <stop offset="0.5" stopColor="#403b46" />
          <stop offset="1" stopColor="#16141a" />
        </linearGradient>
        <linearGradient id={sid('glass')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="0.5" stopColor={p.light} stopOpacity="0.08" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.18" />
        </linearGradient>
        <radialGradient id={sid('liquid')} cx="0.42" cy="0.4" r="0.65">
          <stop offset="0" stopColor={p.hot} />
          <stop offset="0.35" stopColor={p.accent} />
          <stop offset="0.75" stopColor={p.glow} />
          <stop offset="1" stopColor={p.dark} />
        </radialGradient>
        <linearGradient id={sid('gold')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbe7a6" />
          <stop offset="0.45" stopColor="#c9a35b" />
          <stop offset="1" stopColor="#5a3e14" />
        </linearGradient>
        <linearGradient id={sid('shadow')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.mid} />
          <stop offset="0.35" stopColor={p.dark} />
          <stop offset="1" stopColor={p.outline} />
        </linearGradient>
        <pattern id={sid('grain')} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
          <path d="M0 0 L0 3" stroke="#ffffff" strokeWidth="0.7" />
        </pattern>
      </defs>

      <rect width={W} height={H} fill={u('sky')} />
      <circle cx={f(cx)} cy={f(cy)} r={f(haloR * 1.6)} fill={u('halo')} opacity={0.75} />
      <g>{rays}</g>
      <Scene w={W} h={H} p={p} seed={sceneSeed} fog={u('fog')} glow={u('glow')} />
      <circle cx={f(cx)} cy={f(cy)} r={f(haloR)} fill={u('halo')} opacity={0.7} />
      {ringOn && (
        <g opacity={0.5}>
          <circle cx={f(cx)} cy={f(cy)} r={f(ringR)} fill="none" stroke={p.accent} strokeWidth={0.8} strokeDasharray="3 2 1 2" />
          <circle cx={f(cx)} cy={f(cy)} r={f(ringR + 5)} fill="none" stroke={p.accent} strokeWidth={0.5} opacity={0.6} />
        </g>
      )}
      <ellipse cx={f(cx)} cy={f(cy + size * 0.52)} rx={f(size * 0.42)} ry={f(size * 0.07)} fill="#000" opacity={0.35} />
      {Sec && (
        <g transform={`translate(${f(secX)} ${f(secY)}) rotate(${f(secRot)}) scale(${f(secScale * 100) / 100}) translate(-50 -50)`} opacity={0.82}>
          <Sec p={p} g={g} />
        </g>
      )}
      <g transform={`translate(${f(cx)} ${f(cy)}) rotate(${f(rot)}) scale(${f(scale * 100) / 100}) translate(-50 -50)`}>
        <Main p={p} g={g} />
      </g>
      <ellipse cx={f(cx)} cy={f(H * 0.96)} rx={f(W * 0.6)} ry={f(H * 0.14)} fill={u('fog')} opacity={0.35} />
      <g>{particles}</g>
      <rect width={W} height={H} fill={u('grain')} opacity={0.035} />
      <rect width={W} height={H} fill={u('vig')} />
    </svg>
  );
});
