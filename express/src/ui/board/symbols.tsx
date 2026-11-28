// Colour symbols (PLAN 5.3): every colour always travels with its shape. Drawn in a box centred on 0,0 of radius 10.
import type { Color } from '../../shared/types';

export const COLOR_VAR: Record<Color, string> = { r: 'var(--c-r)', g: 'var(--c-g)', b: 'var(--c-b)', y: 'var(--c-y)' };
export const COLOR_NAME_KEY = { r: 'r', g: 'g', b: 'b', y: 'y' } as const;
export const COLORS: Color[] = ['r', 'g', 'b', 'y'];

const STAR = 'M0 -10 L2.9 -3.6 L9.5 -3.1 L4.6 1.4 L6 8.1 L0 4.7 L-6 8.1 L-4.6 1.4 L-9.5 -3.1 L-2.9 -3.6 Z';

/** The symbol of a colour as SVG children; `fill` is the body colour, `ink` the detail colour. */
export function ColorSymbol({ color, fill, ink }: { color: Color; fill: string; ink: string }) {
  switch (color) {
    case 'r':
      return (
        <g>
          <path d="M0 -10 L9.5 8.5 L-9.5 8.5 Z" fill={fill} stroke={ink} strokeWidth={1.4} strokeLinejoin="round" />
          <path d="M0 -2 Q4.6 3.4 0 7 Q-4.6 3.4 0 -2 Z" fill={ink} opacity={0.55} />
        </g>
      );
    case 'g':
      return (
        <g>
          <path d="M0 -10 Q10 -2 0 10 Q-10 -2 0 -10 Z" fill={fill} stroke={ink} strokeWidth={1.4} strokeLinejoin="round" />
          <path d="M0 -6 L0 8" stroke={ink} strokeWidth={1.2} opacity={0.6} fill="none" />
        </g>
      );
    case 'b':
      return (
        <g>
          <circle r={9} fill={fill} stroke={ink} strokeWidth={1.4} />
          <path d="M2 -6.4 A6.6 6.6 0 1 0 2 6.4 A5 5 0 1 1 2 -6.4 Z" fill={ink} opacity={0.5} />
        </g>
      );
    default:
      return <path d={STAR} fill={fill} stroke={ink} strokeWidth={1.4} strokeLinejoin="round" />;
  }
}

/** A standalone symbol icon for HTML (order chips, score rows). */
export function SymbolIcon({ color, size = 16, plain = false }: { color: Color; size?: number; plain?: boolean }) {
  return (
    <svg className="sym" width={size} height={size} viewBox="-11 -11 22 22" aria-hidden="true">
      <ColorSymbol color={color} fill={plain ? 'currentColor' : COLOR_VAR[color]} ink="var(--ink)" />
    </svg>
  );
}
