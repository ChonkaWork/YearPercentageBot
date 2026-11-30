// Dye signs and the small inline icons (docs/PLAN.md 10.3). No emoji, no icon font.
import type { ReactNode } from 'react';
import type { Token } from '../shared/types.ts';
import { DYE, GOLD, INK, SIGN_INK } from './palette.ts';

/** The sign of a dye in a 24x24 box, drawn in `ink`: sun, rhombus, leaf, drop, cross; wax is a honeycomb hexagon. */
export function SignShape({ token, ink }: { token: Token; ink: string }): ReactNode {
  switch (token) {
    case 'yellow':
      return (
        <g fill={ink} stroke={ink} strokeLinecap="round">
          <circle cx={12} cy={12} r={4.6} stroke="none" />
          {Array.from({ length: 8 }, (_, k) => <line key={k} x1={12} y1={2.6} x2={12} y2={5.4} strokeWidth={2.2} transform={`rotate(${k * 45} 12 12)`} />)}
        </g>
      );
    case 'red':
      return <polygon points="12,2.5 21,12 12,21.5 3,12" fill={ink} />;
    case 'green':
      return (
        <g>
          <path d="M12 2.5 C20 7 20 16 12 21.5 C4 16 4 7 12 2.5 Z" fill={ink} />
          <path d="M12 7 L12 24" stroke={DYE.green} strokeWidth={1.6} strokeLinecap="round" transform="translate(0 -4)" />
        </g>
      );
    case 'blue':
      return <path d="M12 2.5 C15.5 8 19 11.5 19 15.2 A7 7 0 0 1 5 15.2 C5 11.5 8.5 8 12 2.5 Z" fill={ink} />;
    case 'black':
      return <path d="M9.6 3 H14.4 V9.6 H21 V14.4 H14.4 V21 H9.6 V14.4 H3 V9.6 H9.6 Z" fill={ink} />;
    case 'wax':
      return (
        <g>
          <polygon points="12,2.5 20.2,7.25 20.2,16.75 12,21.5 3.8,16.75 3.8,7.25" fill="#f4dfa0" stroke="#a9812a" strokeWidth={1.6} strokeLinejoin="round" />
          <path d="M12 7 L16 9.3 V14.7 L12 17 L8 14.7 V9.3 Z M12 7 V2.5 M16 9.3 L20 7.2 M16 14.7 L20 16.8 M12 17 V21.5 M8 14.7 L4 16.8 M8 9.3 L4 7.2" fill="none" stroke="#a9812a" strokeWidth={1.1} strokeLinejoin="round" />
        </g>
      );
  }
}

/** A sign on its own (inline in text, on a pip, in a cell). `ink` defaults to the sign colour of the dye. */
export function Sign({ token, size = 12, ink, className }: { token: Token; size?: number; ink?: string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <SignShape token={token} ink={ink ?? (token === 'wax' ? INK : DYE[token] === DYE.black ? '#f6ead0' : DYE[token])} />
    </svg>
  );
}

export { SIGN_INK };

/** The renown star: eight points in gold with the number inside. */
export function Star({ n, size = 20, className }: { n?: number; size?: number; className?: string }) {
  const pts = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8; const r = i % 2 ? 7.6 : 11.6;
    return `${(12 + Math.sin(a) * r).toFixed(2)},${(12 - Math.cos(a) * r).toFixed(2)}`;
  }).join(' ');
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon points={pts} fill={GOLD} stroke="#8a5f10" strokeWidth={0.9} strokeLinejoin="round" />
      {n !== undefined ? <text x={12} y={12.2} textAnchor="middle" dominantBaseline="central" fontSize={n > 9 ? 9 : 11} fontWeight={800} fill={INK} fontFamily="Nunito, sans-serif">{n}</text> : null}
    </svg>
  );
}

const ico = (size: number, children: ReactNode, className?: string) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

export const BasketIcon = ({ size = 20, className }: { size?: number; className?: string }) => ico(size, <><path d="M3 10 H21 L19 20 H5 Z" /><path d="M7.5 10 C7.5 4 16.5 4 16.5 10" /><path d="M9 13.5 V17 M12 13.5 V17 M15 13.5 V17" strokeWidth={1.5} /></>, className);
export const LogIcon = ({ size = 22, className }: { size?: number; className?: string }) => ico(size, <><path d="M4 6 H20 M4 12 H20 M4 18 H20" /></>, className);
export const HelpIcon = ({ size = 22, className }: { size?: number; className?: string }) => ico(size, <><circle cx={12} cy={12} r={9} /><path d="M9.2 9.3 C9.4 7.6 10.6 6.8 12 6.8 C13.6 6.8 14.8 7.8 14.8 9.2 C14.8 11.4 12 11.2 12 14" /><circle cx={12} cy={17.2} r={0.6} fill="currentColor" /></>, className);
export const CloseIcon = ({ size = 22, className }: { size?: number; className?: string }) => ico(size, <path d="M6 6 L18 18 M18 6 L6 18" />, className);
export const TickIcon = ({ size = 12, className }: { size?: number; className?: string }) => ico(size, <path d="M4.5 12.5 L10 18 L19.5 6.5" strokeWidth={3.2} />, className);
export const HandIcon = ({ size = 22, className }: { size?: number; className?: string }) => ico(size, <><path d="M7 12 V6 a1.5 1.5 0 0 1 3 0 V11 M10 11 V4.5 a1.5 1.5 0 0 1 3 0 V11 M13 11 V5.5 a1.5 1.5 0 0 1 3 0 V12 M16 12 V8.5 a1.5 1.5 0 0 1 3 0 V15 C19 19 16.5 21 13 21 C9.5 21 8 19.5 6 16 L4.5 13.2 a1.4 1.4 0 0 1 2.4 -1.4 L7 12" strokeWidth={1.6} /></>, className);
export const HourglassIcon = ({ size = 20, className }: { size?: number; className?: string }) => ico(size, <><path d="M6 3 H18 M6 21 H18 M7 3 C7 9 12 10 12 12 C12 14 7 15 7 21 M17 3 C17 9 12 10 12 12 C12 14 17 15 17 21" /></>, className);
export const PeekIcon = ({ size = 20, className }: { size?: number; className?: string }) => ico(size, <><path d="M2.5 12 C5 7 8.5 5.5 12 5.5 C15.5 5.5 19 7 21.5 12 C19 17 15.5 18.5 12 18.5 C8.5 18.5 5 17 2.5 12 Z" /><circle cx={12} cy={12} r={3} /></>, className);
