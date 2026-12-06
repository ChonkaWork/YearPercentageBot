// The picture of the Title and Lobby (docs/PLAN.md 3.1): an attic window with the moon behind it, a candle on the sill and a
// sheet-ghost peeking in from the right. Built from the given motif paths `window`, `candle`, `moon`; nothing else is drawn but the ghost.
import { memo, type ReactElement } from 'react';
import { motifSvg } from '../../art/motifs';

const WOOD = '#6b5a52';
const NIGHT = '#17131c';
const GLOW = '#ffd98a';

const WINDOW = motifSvg('window', { fig: WOOD, cut: NIGHT, glow: GLOW });
const MOON = motifSvg('moon', { fig: '#f3ead6', cut: NIGHT, glow: GLOW });
const CANDLE = motifSvg('candle', { fig: '#f3ead6', cut: NIGHT, glow: GLOW });

export const TitleArt = memo(function TitleArt({ compact = false }: { compact?: boolean }): ReactElement {
  return (
    <svg className={'title-art' + (compact ? ' compact' : '')} viewBox="-100 -62 200 124" role="img" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="ta-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor={GLOW} stopOpacity=".5" /><stop offset="1" stopColor={GLOW} stopOpacity="0" /></radialGradient>
        <linearGradient id="ta-sheet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f1ecf7" /><stop offset="1" stopColor="#b9aecb" /></linearGradient>
      </defs>
      {/* the night behind the panes: the moon */}
      <g transform="translate(0 -8) scale(1.4)">
        <rect x="-26" y="-34" width="52" height="66" fill="#241d2c" />
        <g transform="translate(6 -14) scale(.42)" dangerouslySetInnerHTML={{ __html: MOON }} />
      </g>
      {/* the window itself */}
      <g transform="translate(0 -8) scale(1.4)" dangerouslySetInnerHTML={{ __html: WINDOW }} />
      {/* the candle on the sill, to the left */}
      <circle className="ta-halo" cx="-70" cy="14" r="34" fill="url(#ta-glow)" />
      <g transform="translate(-70 24) scale(.62)" dangerouslySetInnerHTML={{ __html: CANDLE }} />
      <rect x="-100" y="52" width="200" height="10" rx="2" fill="#241d2c" />
      {/* the ghost: a sheet with a wavy hem and two round eyes, looking at the flame */}
      <g className="ta-ghost" transform="translate(68 8)">
        <path d="M-17 50 L-17 -6 Q-17 -34 0 -34 Q17 -34 17 -6 L17 50 Q12 44 8 50 Q4 44 0 50 Q-4 44 -8 50 Q-12 44 -17 50 Z" fill="url(#ta-sheet)" />
        <ellipse cx="-8" cy="-12" rx="3.6" ry="5" fill="#17131c" />
        <ellipse cx="3" cy="-12" rx="3.6" ry="5" fill="#17131c" />
        <circle cx="-9" cy="-13.5" r="1.1" fill="#f3ead6" />
        <circle cx="2" cy="-13.5" r="1.1" fill="#f3ead6" />
        <ellipse cx="-3" cy="2" rx="2.6" ry="3.2" fill="#17131c" opacity=".75" />
      </g>
    </svg>
  );
});
