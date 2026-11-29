// Inline SVG icons (docs/PLAN.md 8.4). 24x24, they take their colour from `currentColor`.
import type { CSSProperties, ReactElement, ReactNode } from 'react';

interface IconProps { size?: number; className?: string; style?: CSSProperties; title?: string }

function Svg({ size = 16, className, style, title, children }: IconProps & { children: ReactNode }): ReactElement {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={style} fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false">
      {children}
    </svg>
  );
}

export const Spool = (p: IconProps): ReactElement => (
  <Svg {...p}>
    <rect x="5" y="3" width="14" height="3.5" rx="1" fill="currentColor" stroke="none" opacity=".9" />
    <rect x="5" y="17.5" width="14" height="3.5" rx="1" fill="currentColor" stroke="none" opacity=".9" />
    <path d="M7.5 7.5h9v9h-9z" fill="currentColor" fillOpacity=".25" />
    <path d="M7.5 10l9-1.5M7.5 13l9-1.5M7.5 16l9-1.5" strokeWidth="1.4" />
  </Svg>
);
export const Hourglass = (p: IconProps): ReactElement => (
  <Svg {...p}>
    <path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9" />
    <path d="M9.5 18.5h5L12 15.5z" fill="currentColor" stroke="none" />
  </Svg>
);
export const Spider = (p: IconProps): ReactElement => (
  <Svg {...p}>
    <ellipse cx="12" cy="14" rx="3.6" ry="4.4" fill="currentColor" stroke="none" />
    <circle cx="12" cy="8.6" r="2.3" fill="currentColor" stroke="none" />
    <path d="M9 12.5L4 9.5L3 5M9 14.5L3.5 14.5M9.3 16.5L4.5 20M9.8 18L7.5 22M15 12.5L20 9.5L21 5M15 14.5L20.5 14.5M14.7 16.5L19.5 20M14.2 18L16.5 22" strokeWidth="1.5" />
  </Svg>
);
export const Bell = (p: IconProps): ReactElement => (
  <Svg {...p}>
    <path d="M12 3.5c-4 0-6 3-6 7 0 4-2 5-2.5 6.5h17C20 15.5 18 14.5 18 10.5c0-4-2-7-6-7z" fill="currentColor" fillOpacity=".3" />
    <path d="M10 19.5a2 2 0 004 0M12 2v1.5" />
  </Svg>
);
export const LatkaIcon = (p: IconProps): ReactElement => (
  <Svg {...p}>
    <rect x="4" y="4" width="16" height="16" rx="2.5" fill="currentColor" fillOpacity=".3" />
    <path d="M8.5 8.5l7 7M15.5 8.5l-7 7" strokeDasharray="2 2" />
  </Svg>
);
export const Hat = (p: IconProps): ReactElement => (
  <Svg {...p}>
    <path d="M2.5 19.5c4 1.2 15 1.2 19 0M6.5 18.6L10.5 6c.8-3 3.7-3.4 5.2-1.4M9 18.9c2.2-3 5-9 6.5-13.5" fill="currentColor" strokeWidth="1.6" />
    <path d="M7 15.2c3 1 7 1 10 0" stroke="#0f0b16" strokeWidth="1.6" />
  </Svg>
);
export const Moth = (p: IconProps): ReactElement => (
  <Svg {...p}>
    <path d="M12 8.5C10 4 5 3 2.5 6c-1 3 .5 6.5 4 8L12 13zM12 8.5C14 4 19 3 21.5 6c1 3-.5 6.5-4 8L12 13z" fill="currentColor" fillOpacity=".35" />
    <path d="M12 13c-3 0-6 2-7 5.5 3 .5 5.5-.5 7-3 1.5 2.5 4 3.5 7 3-1-3.5-4-5.5-7-5.5z" fill="currentColor" fillOpacity=".5" />
    <path d="M12 7.5v10M10.5 5C10 3.5 9 3 8 3M13.5 5C14 3.5 15 3 16 3" />
  </Svg>
);
export const Cat = (p: IconProps): ReactElement => (
  <Svg {...p}>
    <path d="M5 4l3.5 3.5a8 8 0 018 0L20 4v9a8 8 0 01-15 0z" fill="currentColor" fillOpacity=".35" />
    <path d="M9 12.5h.01M15 12.5h.01M12 15v1.5M10 17c1 .8 3 .8 4 0M3 14l3-.8M3 17l3-1M21 14l-3-.8M21 17l-3-1" />
  </Svg>
);
export const Rooster = (p: IconProps): ReactElement => (
  <Svg {...p}>
    <path d="M4 9c0 6 3 10 8 10 3.5 0 6-2 6-5l-3.5 1.5C13 14 14 11 14 8.5l-1.2-1.2V5.8L11 4.5 9.5 6 8.3 5 7.4 7.2 5.5 6.8 6 8.5z" fill="currentColor" fillOpacity=".4" />
    <path d="M14.2 8.5l3.3 1.5-3 1M9 8.3h.01M18 14c1.5-1 2.5-3 2.5-5.5M18.5 14c2-.5 3-2 3.5-4M11 19v3M14 19v3" />
  </Svg>
);
export const Rotate = (p: IconProps): ReactElement => (
  <Svg {...p}>
    <path d="M19.5 12a7.5 7.5 0 11-2.4-5.5" />
    <path d="M19.5 3.5v5h-5" />
  </Svg>
);
export const Flip = (p: IconProps): ReactElement => (
  <Svg {...p}>
    <path d="M12 3v18" strokeDasharray="2.5 2.5" />
    <path d="M10 6L3.5 18H10zM14 6l6.5 12H14z" fill="currentColor" fillOpacity=".3" />
  </Svg>
);
export const Cross = (p: IconProps): ReactElement => (<Svg {...p}><path d="M6 6l12 12M18 6L6 18" strokeWidth="2.4" /></Svg>);
export const Check = (p: IconProps): ReactElement => (<Svg {...p}><path d="M5 12.5l4.5 4.5L19 7.5" strokeWidth="2.6" /></Svg>);
export const Question = (p: IconProps): ReactElement => (
  <Svg {...p}><path d="M8.5 9a3.5 3.5 0 117 .3c0 2.5-3.5 2.7-3.5 5.2M12 18.5h.01" strokeWidth="2.4" /></Svg>
);
export const Moon = (p: IconProps): ReactElement => (
  <Svg {...p}><path d="M19.5 14.5A8 8 0 019.5 4.5a8 8 0 1010 10z" fill="currentColor" fillOpacity=".4" /></Svg>
);
