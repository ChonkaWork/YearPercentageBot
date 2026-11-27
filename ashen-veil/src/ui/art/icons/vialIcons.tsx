import type { FC, ReactElement } from 'react';
import type { PaletteId } from '../../../content/artIds';
import type { VialShape } from '../../../engine/types';
import { PALETTES } from '../cardArt/palettes';
import type { IconProps } from '../types';
import { INK, IconSvg, LG, useDefs } from './iconBase';

/**
 * Vial icons: one parametric glass bottle (viewBox 64x64) in four silhouettes.
 * The liquid is a gradient built from the palette; glass, cork and highlights are shared.
 */

interface ShapeDef {
  /** Glass body outline (closed path). */
  body: string;
  /** Y of the liquid surface. */
  level: number;
  /** Stopper / lid drawing. */
  cap: (cork: string) => ReactElement;
  /** Highlight streak on the glass. */
  glint: string;
  /** Contact shadow half-width. */
  shadowRx: number;
}

const SHAPES: Record<VialShape, ShapeDef> = {
  round: {
    body: 'M27 11 H37 V22 C48 25 53 33 53 41 C53 52 44 59 32 59 C20 59 11 52 11 41 C11 33 16 25 27 22 Z',
    level: 33,
    cap: (cork) => (
      <>
        <path d="M25 4.5 H39 L38 11.5 H26 Z" fill={cork} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M27 7 H37" stroke="#fff" strokeOpacity=".25" strokeWidth="1" />
      </>
    ),
    glint: 'M17 38 C17 33 20 29 25 27',
    shadowRx: 17,
  },
  tall: {
    body: 'M26 10 H38 V15 C42 17 43 19 43 24 V53 C43 58 39 60 32 60 C25 60 21 58 21 53 V24 C21 19 22 17 26 15 Z',
    level: 28,
    cap: (cork) => (
      <>
        <path d="M24 3.5 H40 L39 11 H25 Z" fill={cork} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M26 6.5 H38" stroke="#fff" strokeOpacity=".25" strokeWidth="1" />
      </>
    ),
    glint: 'M26 26 V50',
    shadowRx: 12,
  },
  flask: {
    body: 'M27 10 H37 V26 L53 52 C55.5 56.5 52.5 60 47 60 H17 C11.5 60 8.5 56.5 11 52 L27 26 Z',
    level: 42,
    cap: (cork) => (
      <>
        <path d="M25 4 H39 L38 11 H26 Z" fill={cork} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M27 7 H37" stroke="#fff" strokeOpacity=".25" strokeWidth="1" />
      </>
    ),
    glint: 'M18 52 L26 38',
    shadowRx: 21,
  },
  jar: {
    body: 'M16 20 H48 C52 22 53 26 53 30 V52 C53 57 49 60 44 60 H20 C15 60 11 57 11 52 V30 C11 26 12 22 16 20 Z',
    level: 34,
    cap: (cork) => (
      <>
        <rect x="13" y="10" width="38" height="10" rx="2.5" fill={cork} stroke={INK} strokeWidth="1.5" />
        <path d="M16 14 H48" stroke="#fff" strokeOpacity=".22" strokeWidth="1" />
        <path d="M13 17 H51" stroke={INK} strokeOpacity=".4" strokeWidth="1" />
      </>
    ),
    glint: 'M17 33 V50',
    shadowRx: 21,
  },
};

export interface VialIconProps extends IconProps {
  shape: VialShape;
  palette: PaletteId;
}

export const VialIcon: FC<VialIconProps> = ({ shape, palette, ...p }) => {
  const { id, u } = useDefs();
  const pal = PALETTES[palette];
  const s = SHAPES[shape];
  return (
    <IconSvg p={p} viewBox="0 0 64 64" defaultSize={44}>
      <defs>
        <LG id={id('liquid')} stops={[[0, pal.accent], [0.45, pal.glow], [1, pal.dark]]} />
        <LG id={id('cork')} x2={1} y2={0} stops={[[0, '#8a6034'], [0.5, '#c28f52'], [1, '#5a3a1c']]} />
        <clipPath id={id('clip')}>
          <path d={s.body} />
        </clipPath>
      </defs>
      <ellipse cx="32" cy="61" rx={s.shadowRx} ry="2.4" fill="#000" opacity=".5" />
      <path d={s.body} fill="#d8e8ee" fillOpacity=".12" />
      <g clipPath={u('clip')}>
        <rect x="0" y={s.level} width="64" height="64" fill={u('liquid')} />
        <path
          d={`M0 ${s.level + 1.5} Q 16 ${s.level - 2} 32 ${s.level + 1.5} T 64 ${s.level + 1.5}`}
          fill="none"
          stroke={pal.hot}
          strokeOpacity=".75"
          strokeWidth="1.6"
        />
        <circle cx="26" cy={s.level + 12} r="1.6" fill={pal.hot} fillOpacity=".55" />
        <circle cx="38" cy={s.level + 8} r="1.1" fill={pal.hot} fillOpacity=".5" />
        <circle cx="33" cy={s.level + 15} r=".9" fill={pal.hot} fillOpacity=".45" />
      </g>
      <path d={s.body} fill="none" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d={s.glint} fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2" strokeLinecap="round" />
      {s.cap(u('cork'))}
    </IconSvg>
  );
};
