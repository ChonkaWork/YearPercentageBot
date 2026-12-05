// The coin: a butter disc with a copper-gold rim and the hryvnia sign drawn as a path (no font glyph).
import type { ReactElement } from 'react';

export function Coin({ size = 18, className }: { size?: number; className?: string }): ReactElement {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={'coin' + (className ? ' ' + className : '')} aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="11" fill="#d9a520" />
      <circle cx="12" cy="12" r="9" fill="#f6cf5a" />
      <path d="M15.200 8.200C14.600 6.800 13.200 6.300 12 6.300c-1.800 0-3 1-3 2.300 0 1.500 1.600 2 3 2.400 1.600.4 3.200 1.100 3.200 2.800 0 1.500-1.400 2.600-3.200 2.600-1.500 0-2.800-.7-3.300-1.900" fill="none" stroke="#4e2d14" strokeWidth="1.700" strokeLinecap="round" />
      <path d="M7 10.800h10M7 13.400h10" stroke="#4e2d14" strokeWidth="1.300" strokeLinecap="round" fill="none" />
    </svg>
  );
}
