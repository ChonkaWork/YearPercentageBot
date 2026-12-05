// Inline icons: menu, close, back, question, die and the four family glyphs (no emoji anywhere in the UI).
import type { ReactElement } from 'react';
import type { Kind } from '../../shared/types';

interface P { size?: number; className?: string }
const base = (size: number, className?: string) => ({ viewBox: '0 0 24 24', width: size, height: size, className, 'aria-hidden': true as const, focusable: 'false' as const });
const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const IconMenu = ({ size = 24, className }: P): ReactElement => <svg {...base(size, className)}><path d="M4 7h16M4 12h16M4 17h16" {...stroke} /></svg>;
export const IconClose = ({ size = 24, className }: P): ReactElement => <svg {...base(size, className)}><path d="M6 6l12 12M18 6L6 18" {...stroke} /></svg>;
export const IconBack = ({ size = 24, className }: P): ReactElement => <svg {...base(size, className)}><path d="M15 5l-7 7 7 7" {...stroke} /></svg>;
export const IconQuestion = ({ size = 24, className }: P): ReactElement => <svg {...base(size, className)}><path d="M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400" {...stroke} /><circle cx="12" cy="18" r="1.300" fill="currentColor" /></svg>;
export const IconDie = ({ size = 24, className }: P): ReactElement => (
  <svg {...base(size, className)}><rect x="3.500" y="3.500" width="17" height="17" rx="4" {...stroke} /><circle cx="8.500" cy="8.500" r="1.400" fill="currentColor" /><circle cx="15.500" cy="8.500" r="1.400" fill="currentColor" /><circle cx="12" cy="12" r="1.400" fill="currentColor" /><circle cx="8.500" cy="15.500" r="1.400" fill="currentColor" /><circle cx="15.500" cy="15.500" r="1.400" fill="currentColor" /></svg>
);
export const IconDown = ({ size = 10, className }: P): ReactElement => <svg {...base(size, className)}><path d="M12 4v15M5 12l7 7 7-7" {...stroke} strokeWidth="3.600" /></svg>;

/** basket / pot / awning / raisin drop */
export function KindGlyph({ kind, size = 12, className }: { kind: Kind; size?: number; className?: string }): ReactElement {
  const p = base(size, className);
  switch (kind) {
    case 'supplier': return <svg {...p}><path d="M8 9l4-6 4 6" {...stroke} strokeWidth="2" /><path d="M2.500 9h19l-2 11h-15z" fill="currentColor" /></svg>;
    case 'station': return <svg {...p}><path d="M3 9h18v3a9 9 0 0 1-18 0z" fill="currentColor" /><path d="M1 10h3M20 10h3M8 5c-1-1 1-2 0-3M13 5c-1-1 1-2 0-3" {...stroke} strokeWidth="2" /></svg>;
    case 'lure': return <svg {...p}><path d="M2 6h20l2 6H0z" fill="currentColor" /><path d="M2 12q2.500 3.500 5 0t5 0 5 0 5 0" fill="currentColor" /><path d="M5 15v6M19 15v6" {...stroke} strokeWidth="2" /></svg>;
    case 'special': return <svg {...p}><path d="M12 2C8 8 5 11.500 5 15.500a7 7 0 0 0 14 0C19 11.500 16 8 12 2z" fill="currentColor" /></svg>;
  }
}
