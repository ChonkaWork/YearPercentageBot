// Small flat glyphs: departments, keyword pips, interface icons. 24x24 boxes, 2 px strokes, no faces.
import type { ReactElement, ReactNode } from 'react';
import type { Dept, Keyword } from '../../shared/types';

export const INK = '#22303c';
export const PAPER = '#fbf4e2';

const S = { stroke: INK, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

export function Glyph({ children, size = 16, title }: { children: ReactNode; size?: number; title?: string }): ReactElement {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden={title ? undefined : true} role={title ? 'img' : undefined} focusable="false" className="glyph">
      {title ? <title>{title}</title> : null}
      <g fill="none" {...S}>{children}</g>
    </svg>
  );
}

/** Department glyphs: briefcase, calculator, tie, box, folder, phone, question mark. */
const DEPT_GLYPH: Record<Dept, ReactElement> = {
  sales: <><rect x="3.5" y="8" width="17" height="11.5" rx="2" fill="currentColor" /><path d="M9 8V5.5h6V8M3.5 13.5h17" /></>,
  acc: <><rect x="5" y="3.5" width="14" height="17" rx="2" fill="currentColor" /><path d="M8 7.5h8M8.5 12h1.5M13.5 12h2M8.5 16h1.5M13.5 16h2" stroke={PAPER} /></>,
  mgmt: <><path d="M9 3.5h6l-1.2 3 2.7 12.5L12 21.5 7.5 19l2.7-12.5z" fill="currentColor" /></>,
  wh: <><path d="M3.5 8 12 4l8.5 4v9L12 21l-8.5-4z" fill="currentColor" /><path d="M3.5 8 12 12l8.5-4M12 12v9" /></>,
  hr: <><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" fill="currentColor" /></>,
  rec: <><path d="M5 17.5c-1.5-5.5 0-11 7-11s8.500 5.500 7 11l-3-1.500-.5-3h-7l-.5 3z" fill="currentColor" /></>,
  misc: <><circle cx="12" cy="12" r="9" fill="currentColor" /><path d="M9.200 9.500a2.800 2.800 0 1 1 4.200 2.400c-.9.600-1.400 1-1.400 2M12 17v.2" stroke={PAPER} /></>,
};

export function DeptGlyph({ dept, size = 14, color }: { dept: Dept; size?: number; color?: string }): ReactElement {
  return <span className="dglyph" style={{ color: color ?? `var(--d-${dept})`, display: 'inline-flex' }}><Glyph size={size}>{DEPT_GLYPH[dept]}</Glyph></span>;
}

/** The six keyword pips (docs/PLAN.md 3.3): taunt outline, plaster cross, green drop, double chevron, loop, fan. */
const KW_GLYPH: Record<Keyword, ReactElement> = {
  taunt: <path d="M12 3 4.500 6v6c0 4.500 3 7.500 7.500 9 4.500-1.500 7.500-4.500 7.500-9V6z" fill="#e9dfc5" />,
  shield: <><rect x="3.500" y="3.500" width="17" height="17" rx="4" fill="#fff" /><path d="M12 7.500v9M7.500 12h9" stroke="#c8433a" strokeWidth={3} /></>,
  toxic: <path d="M12 3c3 4.500 6 7.500 6 11a6 6 0 0 1-12 0c0-3.500 3-6.500 6-11z" fill="#4cb860" />,
  overtime: <><path d="m5 6 6 6-6 6M12 6l6 6-6 6" stroke={INK} strokeWidth={2.600} /></>,
  reborn: <><path d="M19.500 12a7.500 7.500 0 1 1-2.500-5.600" /><path d="M18.500 3v4.500H14" /></>,
  cleave: <><path d="M12 20.500 4 6.500a12 12 0 0 1 16 0z" fill="#8fc7e8" /><path d="M12 20.500V8" /></>,
};
export function KwGlyph({ kw, size = 14 }: { kw: Keyword; size?: number }): ReactElement {
  return <Glyph size={size}>{KW_GLYPH[kw]}</Glyph>;
}

// Interface icons (currentColor).
export const IconCoin = ({ size = 16 }: { size?: number }): ReactElement => (
  <Glyph size={size}><circle cx="12" cy="12" r="8.500" fill="#e2a400" /><path d="M12 7.500v9M9.500 10a2.500 1.800 0 0 1 5 0c0 2-5 1.500-5 3.500a2.500 1.800 0 0 0 5 0" strokeWidth={1.600} /></Glyph>
);
export const IconHeart = ({ size = 16 }: { size?: number }): ReactElement => (
  <Glyph size={size}><path d="M12 20.500C5 15.500 3 12 3 8.800A4.800 4.800 0 0 1 12 6.500a4.800 4.800 0 0 1 9 2.300c0 3.200-2 6.700-9 11.700z" fill="#c8433a" /></Glyph>
);
export const IconFloor = ({ size = 16 }: { size?: number }): ReactElement => (
  <Glyph size={size}><rect x="4" y="3.500" width="16" height="17" rx="1.500" fill="#e7dcc5" /><path d="M8 8h2M14 8h2M8 12.500h2M14 12.500h2M10.500 20.500v-4h3v4" /></Glyph>
);
export const IconRefresh = ({ size = 16 }: { size?: number }): ReactElement => (
  <Glyph size={size}><path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300" /><path d="M19 3.500v4.500h-4.500" /></Glyph>
);
export const IconFreeze = ({ size = 16 }: { size?: number }): ReactElement => (
  <Glyph size={size}><path d="M12 3v18M4.500 7.500l15 9M19.500 7.500l-15 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500" /></Glyph>
);
export const IconShred = ({ size = 16 }: { size?: number }): ReactElement => (
  <Glyph size={size}><circle cx="6.500" cy="6.500" r="2.500" /><circle cx="6.500" cy="17.500" r="2.500" /><path d="m8.500 8 11.500 9.500M8.500 16 20 6.500" /></Glyph>
);
export const IconMenu = ({ size = 18 }: { size?: number }): ReactElement => (
  <Glyph size={size}><path d="M4 7h16M4 12h16M4 17h16" /></Glyph>
);
export const IconClose = ({ size = 18 }: { size?: number }): ReactElement => (
  <Glyph size={size}><path d="m6 6 12 12M18 6 6 18" /></Glyph>
);
export const IconSkip = ({ size = 18 }: { size?: number }): ReactElement => (
  <Glyph size={size}><path d="M5 5.500v13l8-6.500zM14 5.500v13l8-6.500z" fill="currentColor" strokeWidth={1.500} /><path d="M21 5v14" /></Glyph>
);
export const IconReplay = ({ size = 18 }: { size?: number }): ReactElement => <IconRefresh size={size} />;
export const IconStar = ({ size = 12 }: { size?: number }): ReactElement => (
  <Glyph size={size}><path d="m12 3 2.700 5.600 6.100.8-4.500 4.200 1.100 6.100L12 16.800 6.600 19.700l1.100-6.100L3.200 9.400l6.100-.8z" fill="#d9a514" strokeWidth={1.600} /></Glyph>
);
export const IconBolt = ({ size = 12 }: { size?: number }): ReactElement => (
  <Glyph size={size}><path d="M13 3 5.500 13.500H11L10 21l8-11h-5.500z" fill="#e2a400" strokeWidth={1.600} /></Glyph>
);
export const IconTarget = ({ size = 12 }: { size?: number }): ReactElement => (
  <Glyph size={size}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" fill="currentColor" /></Glyph>
);
export const IconChevron = ({ size = 16 }: { size?: number }): ReactElement => (
  <Glyph size={size}><path d="m9 5 7 7-7 7" /></Glyph>
);
export const IconLeft = ({ size = 16 }: { size?: number }): ReactElement => (
  <Glyph size={size}><path d="m15 5-7 7 7 7" /></Glyph>
);
export const IconRight = ({ size = 16 }: { size?: number }): ReactElement => <IconChevron size={size} />;
export const IconCheck = ({ size = 14 }: { size?: number }): ReactElement => (
  <Glyph size={size}><path d="m5 12.500 4.500 4.500L19 7" strokeWidth={3} /></Glyph>
);
