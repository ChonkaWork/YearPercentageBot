// The first-move marker (docs/PLAN.md 10.4): a clay whistle seen from the side, in a round token. Drawn after the approved sketch.
import type { ReactElement } from 'react';

export function Rooster({ size }: { size: number }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false" data-testid="rooster-art" style={{ display: 'block', flex: 'none' }}>
      <circle cx="20" cy="20" r="19" fill="#4d3222" stroke="#e8b23a" strokeWidth="1.6" />
      <path fill="#e2a72a" d="M11 14C14 10 18 12 18 16C22 20 26 19 28 12C33 14 33 24 28 28C24 32 15 31 13 26C11 22 12 18 11 14Z" />
      <path fill="none" stroke="#a53f24" strokeWidth="2.2" strokeLinecap="round" d="M28 12L31 8M29.6 14L34 11.4M30.6 17L35 16.4" />
      <path fill="#a53f24" d="M11 12C10 8 13 8 13 9.6C14 7 17 8 16.4 11ZM11 17L8 15.4L11 14.2ZM11.6 18.4C10 20 11.4 22 13 20.4Z" />
      <path fill="none" stroke="#2456a6" strokeWidth="2" strokeLinecap="round" d="M17 22C20 26 25 25 27 21" />
      <circle cx="14" cy="14.6" r="1.1" fill="#2c1a10" />
      <circle cx="31.4" cy="21.4" r=".9" fill="#2c1a10" opacity=".7" />
      <path d="M17 31H25L26 34H16Z" fill="#a53f24" />
    </svg>
  );
}
