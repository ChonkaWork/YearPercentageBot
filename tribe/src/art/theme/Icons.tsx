// Every icon of the game: filled, one colour, on a 24 x 24 grid.
import type { ReactElement } from 'react';
import type { Role } from '../../shared/types.ts';
import { HIDE, PINE, ROLE_LOOK } from './colors.ts';

const STROKE = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const CRAFT_SHAPES: Record<Role, ReactElement> = {
  r1: (
    <>
      <path d="M2 12H22C20.5 17.5 16 19.5 12 19.5S3.5 17.5 2 12Z" />
      <path d="M8 4.5L15 13" {...STROKE} strokeWidth="2.4" />
      <ellipse cx="7" cy="4.2" rx="2.4" ry="3.8" transform="rotate(-42 7 4.2)" />
    </>
  ),
  r2: (
    <>
      <path fillRule="evenodd" d="M12 2L22 12L12 22L2 12ZM12 7L7 12L12 17L17 12Z" />
      <circle cx="12" cy="12" r="2" />
    </>
  ),
  r3: (
    <>
      <path d="M3 11H21A9 9 0 0 1 3 11ZM9 19.5H15V21.5H9Z" />
      <path d="M9 8.4C7.5 6.8 10.5 5.2 9 3M14.5 8.4C13 6.8 16 5.2 14.5 3" {...STROKE} strokeWidth="2" />
    </>
  ),
  r4: (
    <>
      <path d="M14 3A9.4 9.4 0 1 0 21.4 14.6A7.6 7.6 0 0 1 14 3Z" />
      <path d="M18.4 3L19.3 5.8L22 6.7L19.3 7.6L18.4 10.4L17.5 7.6L14.8 6.7L17.5 5.8Z" />
    </>
  ),
  r5: <path fillRule="evenodd" d="M12 2C13 6 18.5 8.5 18.5 14.6A6.5 6.5 0 0 1 5.5 14.6C5.5 11.5 7.6 10 8.3 7C10 8 11.5 6.5 12 2ZM12 12C10.5 14 9.4 15 9.4 16.6A2.6 2.6 0 0 0 14.6 16.6C14.6 15 13.5 14 12 12Z" />,
};

export type IconName = 'cake' | 'spark' | 'log' | 'question' | 'cross' | 'tick' | 'undo' | 'eye' | 'back' | 'people';

const SHAPES: Record<IconName, ReactElement> = {
  // A round cake with a bite out of it and three seeds.
  cake: <path fillRule="evenodd" d="M15.67 3.79A9 9 0 1 0 20.69 9.63A4 4 0 0 1 15.67 3.79ZM6.9 10a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0ZM11 14a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0ZM7.6 16.4a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0Z" />,
  spark: <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8Z" />,
  log: (
    <>
      <rect x="3" y="4" width="18" height="3.6" rx="1.8" />
      <rect x="3" y="10.2" width="18" height="3.6" rx="1.8" />
      <rect x="3" y="16.4" width="12" height="3.6" rx="1.8" />
    </>
  ),
  question: (
    <>
      <path d="M7.5 8.5C7.5 2.5 16.8 2.8 16.8 8.4C16.8 12 12 11.8 12 15.4" {...STROKE} strokeWidth="3.4" />
      <circle cx="12" cy="20.3" r="2.2" />
    </>
  ),
  cross: <path d="M6 6L18 18M18 6L6 18" {...STROKE} strokeWidth="3.6" />,
  tick: <path d="M4.5 12.5L10 18L19.5 6.5" {...STROKE} strokeWidth="3.6" />,
  undo: (
    <>
      <path d="M8 8.5H14.5A5.5 5.5 0 0 1 14.5 19.5H8" {...STROKE} strokeWidth="3.2" />
      <path d="M2.5 8.5L10 2.6V14.4Z" />
    </>
  ),
  eye: <path fillRule="evenodd" d="M1.5 12C5 6.5 8.5 5 12 5S19 6.5 22.5 12C19 17.5 15.5 19 12 19S5 17.5 1.5 12ZM7.8 12a4.2 4.2 0 1 0 8.4 0a4.2 4.2 0 1 0-8.4 0ZM10 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0Z" />,
  back: <path d="M15 4.5L7.5 12L15 19.5" {...STROKE} strokeWidth="3.8" />,
  people: (
    <>
      <circle cx="8.5" cy="7.5" r="4" />
      <path d="M1.5 21C1.5 11 15.5 11 15.5 21Z" />
      <circle cx="17" cy="8.5" r="3.2" />
      <path d="M15.6 13.3C20 12 23 15.5 23 20H17.4C17.4 17.3 16.8 15 15.6 13.3Z" />
    </>
  ),
};

function Glyph({ size, color, children }: { size: number; color?: string; children: ReactElement }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" style={{ color, display: 'block', flex: 'none' }}>
      {children}
    </svg>
  );
}

export function CraftIcon({ role, size, color }: { role: Role; size: number; color?: string }): ReactElement {
  return <Glyph size={size} color={color}>{CRAFT_SHAPES[role]}</Glyph>;
}

export function Icon({ name, size, color }: { name: IconName; size: number; color?: string }): ReactElement {
  return <Glyph size={size} color={color}>{SHAPES[name]}</Glyph>;
}

/** A craft icon at (x, y) inside another SVG. */
export function CraftMark({ role, x, y, size, color }: { role: Role; x: number; y: number; size: number; color: string }): ReactElement {
  return <svg x={x} y={y} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={{ color }}>{CRAFT_SHAPES[role]}</svg>;
}

/** The craft as a round chip; the dark storytellers' chip gets a light rim so it shows on the night. */
export function CraftChip({ role, size }: { role: Role; size: number }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block', flex: 'none' }}>
      <circle cx="12" cy="12" r="11.2" fill={ROLE_LOOK[role].color} stroke={role === 'r4' ? HIDE : PINE} strokeWidth="1.5" />
      <CraftMark role={role} x={4.4} y={4.4} size={15.2} color={ROLE_LOOK[role].on} />
    </svg>
  );
}

