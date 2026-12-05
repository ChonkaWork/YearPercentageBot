// Procedural pictures of the 14 cards (docs/PLAN.md 8.3): a 48x48 viewBox, flat fills, a 1.5 px outline, at most 8 shapes each.
import type { ReactElement, ReactNode } from 'react';

const O = '#4e2d14';       // --wood-dark: the outline
const W = { stroke: O, strokeWidth: 1.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

const PICTURES: Record<string, () => ReactNode> = {
  herbs: () => (<>
    <path d="M15 31V19M24 31V12M33 31V19" stroke="#3f7a25" strokeWidth="2" strokeLinecap="round" fill="none" />
    <circle cx="15" cy="16" r="5" fill="#c6df72" {...W} />
    <circle cx="24" cy="9.5" r="5.5" fill="#d3e883" {...W} />
    <circle cx="33" cy="16" r="5" fill="#c6df72" {...W} />
    <rect x="7" y="30" width="34" height="13" rx="2" fill="#b98552" {...W} />
    <path d="M7 36.5h34" fill="none" {...W} />
  </>),
  hens: () => (<>
    <ellipse cx="24" cy="39" rx="19" ry="5.5" fill="#e3b75a" {...W} />
    <ellipse cx="22" cy="29" rx="14" ry="10" fill="#ffffff" {...W} />
    <path d="M9 24l-4-6 8 3z" fill="#ffffff" {...W} />
    <circle cx="33" cy="17" r="6" fill="#ffffff" {...W} />
    <circle cx="33" cy="10.5" r="2.4" fill="#c2402a" {...W} />
    <path d="M38.5 16.5l5 2-5 2z" fill="#e8a02a" {...W} />
    <ellipse cx="11" cy="38" rx="3.3" ry="4" fill="#f6e7c8" {...W} />
    <ellipse cx="37.5" cy="38" rx="3.3" ry="4" fill="#f6e7c8" {...W} />
  </>),
  cheese: () => (<>
    <rect x="4" y="36" width="40" height="7" rx="2" fill="#b98552" {...W} />
    <path d="M7 36L41 36 41 16z" fill="#f4c542" {...W} />
    <path d="M41 16L7 36" stroke="#d9a520" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    <circle cx="31" cy="30" r="3.2" fill="#e7a91e" {...W} />
    <circle cx="21" cy="32.5" r="2.2" fill="#e7a91e" {...W} />
    <circle cx="35.5" cy="23.5" r="2.2" fill="#e7a91e" {...W} />
  </>),
  apiary: () => (<>
    <path d="M9 42C9 22 15 9 24 9s15 13 15 33z" fill="#e8c05a" {...W} />
    <path d="M11.5 30h25M9.8 37h28.4M14.5 22h19" fill="none" {...W} />
    <path d="M20 42v-6a4 4 0 018 0v6z" fill="#4e2d14" {...W} />
    <ellipse cx="38" cy="14" rx="4" ry="2.8" fill="#f6cf5a" {...W} />
    <path d="M36 11.5q1.5-3 3.5-1.5" fill="#ffffff" {...W} />
    <path d="M10 8c2 3 3 4.5 3 6a3 3 0 01-6 0c0-1.500 1-3 3-6z" fill="#e8a02a" {...W} />
  </>),
  bakery: () => (<>
    <path d="M17 14c-3-3 3-4 0-8M26 14c-3-3 3-4 0-8" fill="none" stroke="#cdbfa8" strokeWidth="2" strokeLinecap="round" />
    <ellipse cx="24" cy="30" rx="19" ry="13" fill="#d8914a" {...W} />
    <path d="M13 26l6 6M22 23l6 7M31 25l5 6" stroke="#f3d9a6" strokeWidth="2.600" strokeLinecap="round" fill="none" />
    <path d="M7 36q17 8 34 0" fill="none" stroke="#a96a2c" strokeWidth="1.600" strokeLinecap="round" />
  </>),
  coffee: () => (<>
    <path d="M13 8c-2-2 2-3 0-6M20 8c-2-2 2-3 0-6" fill="none" stroke="#cdbfa8" strokeWidth="2" strokeLinecap="round" />
    <rect x="5" y="14" width="27" height="28" rx="3" fill="#b8622f" {...W} />
    <rect x="9" y="9" width="19" height="7" rx="2" fill="#e0935a" {...W} />
    <rect x="12" y="24" width="13" height="9" rx="1.500" fill="#4e2d14" {...W} />
    <path d="M32 30h11v6a5 5 0 01-5 5h-1a5 5 0 01-5-5z" fill="#ffffff" {...W} />
    <path d="M43 32h2a3 3 0 010 6h-2" fill="none" {...W} />
  </>),
  varenyky: () => (<>
    <ellipse cx="24" cy="32" rx="21" ry="10" fill="#ffffff" {...W} />
    <ellipse cx="24" cy="31" rx="15" ry="6.500" fill="#f4ecdd" stroke="#e2cfae" strokeWidth="1" />
    <path d="M8 33a6 6 0 0112 0z" fill="#f3d9a6" {...W} />
    <path d="M22 35a6 6 0 0112 0z" fill="#f3d9a6" {...W} />
    <path d="M15 28a6 6 0 0112 0z" fill="#f3d9a6" {...W} />
    <circle cx="34" cy="26" r="4.500" fill="#ffffff" {...W} />
  </>),
  borshch: () => (<>
    <path d="M17 11c-2-2 2-3 0-6M25 11c-2-2 2-3 0-6" fill="none" stroke="#cdbfa8" strokeWidth="2" strokeLinecap="round" />
    <path d="M7 20h34v6a17 15 0 01-34 0z" fill="#b8622f" {...W} />
    <ellipse cx="24" cy="20" rx="17" ry="4.500" fill="#b3261e" {...W} />
    <path d="M7 24H3M41 24h4" fill="none" {...W} />
    <path d="M30 6l9 14" stroke="#4e2d14" strokeWidth="2" strokeLinecap="round" fill="none" />
    <circle cx="29" cy="5.500" r="3" fill="#d9a520" {...W} />
  </>),
  kiosk: () => (<>
    <path d="M10 22v20M38 22v20" fill="none" {...W} />
    <rect x="6" y="33" width="36" height="9" rx="1.500" fill="#b98552" {...W} />
    <ellipse cx="24" cy="31" rx="7" ry="3.500" fill="#e8b66a" {...W} />
    <path d="M5 11h38l3 11H2z" fill="#ffffff" {...W} />
    <path d="M10 11l-1.500 11M20 11l-.8 11M28 11l.8 11M38 11l1.500 11" fill="none" stroke="#c2402a" strokeWidth="5" />
    <path d="M2 22q4.500 4 9 0t9 0 9 0 9 0 9 0" fill="none" {...W} />
  </>),
  truck: () => (<>
    <path d="M4 36V16a3 3 0 013-3h22a3 3 0 013 3v20z" fill="#f6efe0" {...W} />
    <path d="M32 20h8l5 7v9H32z" fill="#7fc0d6" {...W} />
    <rect x="9" y="19" width="17" height="10" rx="1.500" fill="#4e2d14" {...W} />
    <path d="M7 19h21l-2 5H9z" fill="#c2402a" {...W} />
    <circle cx="14" cy="37" r="5" fill="#2b1a0e" {...W} />
    <circle cx="36" cy="37" r="5" fill="#2b1a0e" {...W} />
  </>),
  sweets: () => (<>
    <rect x="5" y="39" width="38" height="4" rx="1.500" fill="#b98552" {...W} />
    <rect x="12" y="31" width="24" height="8" rx="1.500" fill="#7a4a26" {...W} />
    <rect x="12" y="24" width="24" height="7" rx="1.500" fill="#f8d9c8" {...W} />
    <rect x="12" y="18" width="24" height="6" rx="1.500" fill="#e8708a" {...W} />
    <circle cx="24" cy="15" r="3" fill="#c2402a" {...W} />
    <path d="M7 39C7 14 14 6 24 6s17 8 17 33z" fill="#cfe8f0" fillOpacity=".45" {...W} />
  </>),
  blogger: () => (<>
    <circle cx="22" cy="23" r="16" fill="none" stroke="#f6cf5a" strokeWidth="5" />
    <circle cx="22" cy="23" r="16" fill="none" {...W} strokeWidth="1" />
    <rect x="14" y="10" width="16" height="27" rx="3" fill="#2b1a0e" {...W} />
    <rect x="16.500" y="14" width="11" height="17" rx="1" fill="#f6ead7" />
    <path d="M22 37v6M15 43h14" fill="none" {...W} />
    <path d="M40 8c-4-4-9 1-4 5l4 3 4-3c5-4 0-9-4-5z" fill="#e8506a" {...W} />
  </>),
  inspector: () => (<>
    <rect x="8" y="7" width="30" height="36" rx="3" fill="#b98552" {...W} />
    <rect x="12" y="12" width="22" height="27" rx="1.500" fill="#ffffff" {...W} />
    <rect x="17" y="4" width="12" height="6" rx="2" fill="#4e2d14" {...W} />
    <path d="M15 19l2.500 3 4-5M15 29l2.500 3 4-5" fill="none" stroke="#3f8f3a" strokeWidth="2.200" strokeLinecap="round" />
    <path d="M25 20h6M25 30h6" fill="none" stroke="#6a4a33" strokeWidth="1.600" strokeLinecap="round" />
    <circle cx="35" cy="35" r="7.500" fill="#c2402a" fillOpacity=".85" {...W} />
  </>),
  banquet: () => (<>
    <ellipse cx="24" cy="30" rx="20" ry="11" fill="#e0a550" {...W} />
    <path d="M8 31l6-8 6 14 6-14 6 14 6-8" fill="none" stroke="#a96a2c" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M24 18l-9-8 1 9zM24 18l9-8-1 9z" fill="#c2402a" {...W} />
    <path d="M24 18l-4 12M24 18l4 12" fill="none" stroke="#c2402a" strokeWidth="3" strokeLinecap="round" />
    <circle cx="24" cy="18" r="2.600" fill="#e8506a" {...W} />
  </>),
};

const MARKS: Record<string, () => ReactNode> = {
  stove: () => (<>
    <rect x="4" y="27" width="40" height="15" rx="3" fill="#6b6b73" {...W} />
    <path d="M9 31h30" fill="none" stroke="#9a9aa2" strokeWidth="2" />
    <path d="M13 26c-4-3-2-8 1-11 1 3 5 4 2 11z" fill="#4aa3df" {...W} />
    <path d="M13.500 25c-2-2-1-4 .5-6 .5 2 2 3 .5 6z" fill="#f08a2c" strokeWidth="0" />
    <path d="M33 26c-4-3-2-8 1-11 1 3 5 4 2 11z" fill="#4aa3df" {...W} />
    <path d="M33.500 25c-2-2-1-4 .5-6 .5 2 2 3 .5 6z" fill="#f08a2c" strokeWidth="0" />
    <path d="M7 36.500h6M35 36.500h6" stroke="#d6d6dc" strokeWidth="2.200" strokeLinecap="round" fill="none" />
  </>),
  terrace: () => (<>
    <path d="M24 12v26" fill="none" {...W} />
    <path d="M4 22C5 12 14 6 24 6s19 6 20 16z" fill="#ffffff" {...W} />
    <path d="M24 6c-4 4-7 9-8 16h8zM24 6c4 4 7 9 8 16h-8zM4 22c3-6 5-10 9-13 0 6-1 9-3 13z" fill="#c2402a" {...W} />
    <path d="M44 22c-3-6-5-10-9-13 0 6 1 9 3 13z" fill="#c2402a" {...W} />
    <ellipse cx="24" cy="38" rx="11" ry="3" fill="#b98552" {...W} />
    <path d="M24 41v4M18 45h12" fill="none" {...W} />
  </>),
  recipe: () => (<>
    <rect x="7" y="8" width="32" height="32" rx="2" fill="#fbf3e4" transform="rotate(-5 23 24)" {...W} />
    <path d="M13 17h18M13 23h20M13 29h12" stroke="#6a4a33" strokeWidth="1.600" strokeLinecap="round" fill="none" transform="rotate(-5 23 24)" />
    <circle cx="30" cy="30" r="5.500" fill="#b98552" fillOpacity=".45" />
    <path d="M26 44L44 26v18z" fill="#c2402a" {...W} />
    <circle cx="38" cy="38" r="1.500" fill="#ffffff" />
    <circle cx="33" cy="41" r="1.200" fill="#ffffff" />
  </>),
  table: () => (<>
    <ellipse cx="24" cy="30" rx="20" ry="6" fill="#b98552" {...W} />
    <path d="M24 35v8M15 44h18" fill="none" {...W} />
    <path d="M12 28a12 12 0 0124 0z" fill="#dfe3e8" {...W} />
    <circle cx="24" cy="14.500" r="2.200" fill="#9aa1aa" {...W} />
    <path d="M36 28l4-10 4 10z" fill="#f6cf5a" {...W} />
    <path d="M40 18v10" fill="none" {...W} />
  </>),
  star: () => (<>
    <path d="M16 30l-6 14 7-3 3 5 4-13zM32 30l6 14-7-3-3 5-4-13z" fill="#c2402a" {...W} />
    <circle cx="24" cy="22" r="17" fill="#d9a520" {...W} />
    <circle cx="24" cy="22" r="13" fill="#f6cf5a" {...W} />
    <path d={starPath(24, 22.500, 9.500, 4)} fill="#c2402a" {...W} />
  </>),
};

function starPath(cx: number, cy: number, R: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)} ${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join('L')}z`;
}

function Svg({ size, label, children }: { size: number; label?: string; children: ReactNode }): ReactElement {
  return <svg viewBox="0 0 48 48" width={size} height={size} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false" className="art">{children}</svg>;
}

export function CardArt({ art, size = 40, label }: { art: string; size?: number; label?: string }): ReactElement {
  return <Svg size={size} label={label}>{(PICTURES[art] ?? PICTURES.herbs)()}</Svg>;
}

export function MarkArt({ art, size = 40, label }: { art: string; size?: number; label?: string }): ReactElement {
  return <Svg size={size} label={label}>{(MARKS[art] ?? MARKS.star)()}</Svg>;
}

export const CARD_ART_KEYS = Object.keys(PICTURES);
export const MARK_ART_KEYS = Object.keys(MARKS);
