// Inline SVG icons (docs/PLAN.md 9.5). 24x24, they take their colour from `currentColor`. No emoji in the UI.
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import type { PowerId } from '../../shared/types.ts';

interface IconProps { size?: number; className?: string; style?: CSSProperties; title?: string }

function Svg({ size = 24, className, style, title, children }: IconProps & { children: ReactNode }): ReactElement {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={style} fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false">
      {children}
    </svg>
  );
}

export const ResetViewIcon = (p: IconProps): ReactElement => (
  <Svg {...p}><path d="M4 12a8 8 0 1 0 2.6-5.9" /><path d="M4 4v4.5h4.5" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /></Svg>
);
export const TopViewIcon = (p: IconProps): ReactElement => (
  <Svg {...p}><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16" strokeWidth="1.2" /></Svg>
);
export const SideViewIcon = (p: IconProps): ReactElement => (
  <Svg {...p}><path d="M3 19h18M6 19v-5h4v5M10 19v-9h4v9M14 19v-13h4v13" /></Svg>
);
export const LogIcon = (p: IconProps): ReactElement => (
  <Svg {...p}><path d="M5 6h14M5 12h14M5 18h9" /></Svg>
);
export const MenuIcon = (p: IconProps): ReactElement => (
  <Svg {...p}><circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" /></Svg>
);
export const UndoIcon = (p: IconProps): ReactElement => (
  <Svg {...p}><path d="M9 7L4 12l5 5" /><path d="M4 12h10a6 6 0 0 1 0 8h-3" /></Svg>
);
export const CheckIcon = (p: IconProps): ReactElement => (
  <Svg {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>
);
export const HatIcon = (p: IconProps): ReactElement => (
  <Svg {...p}><path d="M3 18.5c4-1.2 14-1.2 18 0M7.5 17.2L12 3l4.5 14.2" fill="currentColor" fillOpacity=".25" /></Svg>
);
export const PumpkinIcon = (p: IconProps): ReactElement => (
  <Svg {...p}><ellipse cx="12" cy="14" rx="8" ry="6.5" fill="currentColor" fillOpacity=".25" /><path d="M12 7.5c-2 2-2 10 0 13M12 7.5c2 2 2 10 0 13M12 7.5V4.5l2-1.5" /></Svg>
);

const BroomIcon = (p: IconProps): ReactElement => (<Svg {...p}><path d="M3 5l11 11" /><path d="M13 14l7 7M12 17l4 4M16 13l4 4" /><path d="M13 14l-2 3 3 3 3-2" fill="currentColor" fillOpacity=".25" /></Svg>);
const CatIcon = (p: IconProps): ReactElement => (<Svg {...p}><path d="M5 20V8l3.5 3h7L19 8v12z" fill="currentColor" fillOpacity=".2" /><circle cx="9.5" cy="14" r="1" fill="currentColor" stroke="none" /><circle cx="14.5" cy="14" r="1" fill="currentColor" stroke="none" /><path d="M11 17h2" /></Svg>);
const ToadIcon = (p: IconProps): ReactElement => (<Svg {...p}><path d="M4 18c0-5 3-7 8-7s8 2 8 7z" fill="currentColor" fillOpacity=".2" /><circle cx="8" cy="9.5" r="2.4" /><circle cx="16" cy="9.5" r="2.4" /><circle cx="8" cy="9.5" r=".8" fill="currentColor" stroke="none" /><circle cx="16" cy="9.5" r=".8" fill="currentColor" stroke="none" /><path d="M8 15c2.5 1.4 5.5 1.4 8 0" /></Svg>);
const GoatIcon = (p: IconProps): ReactElement => (<Svg {...p}><path d="M8 11C6 8 6 5 8.5 3.5M16 11c2-3 2-6-.5-7.5" /><path d="M8 11h8l-1.5 8h-5z" fill="currentColor" fillOpacity=".2" /><path d="M12 19v2.5" /><circle cx="10.2" cy="14" r=".8" fill="currentColor" stroke="none" /><circle cx="13.8" cy="14" r=".8" fill="currentColor" stroke="none" /></Svg>);
const SpiderIcon = (p: IconProps): ReactElement => (<Svg {...p}><ellipse cx="12" cy="14" rx="3.4" ry="4.2" fill="currentColor" fillOpacity=".4" /><circle cx="12" cy="8.8" r="2.2" fill="currentColor" stroke="none" /><path d="M9 12.5L4 9.5L3 5M9 14.5L3.5 14.5M9.3 16.5L4.5 20M15 12.5L20 9.5L21 5M15 14.5L20.5 14.5M14.7 16.5L19.5 20" strokeWidth="1.4" /></Svg>);
const RavenIcon = (p: IconProps): ReactElement => (<Svg {...p}><path d="M3 9c4-2 8 0 10 3l6-1-4 3c-1 4-5 6-9 5l3-4C8 14 5 12 3 9z" fill="currentColor" fillOpacity=".3" /><circle cx="15.6" cy="12" r=".7" fill="currentColor" stroke="none" /></Svg>);
const ImpIcon = (p: IconProps): ReactElement => (<Svg {...p}><path d="M7 6L5 3M17 6l2-3" /><circle cx="12" cy="13" r="7" fill="currentColor" fillOpacity=".2" /><path d="M9 12l2 1M15 12l-2 1M9.5 16.5c1.5 1.2 3.5 1.2 5 0" /></Svg>);
const MoleIcon = (p: IconProps): ReactElement => (<Svg {...p}><path d="M3 19h18" /><path d="M5 19c0-6 3-9 8-9 3 0 6 2 6 5 0 2-2 4-4 4" fill="currentColor" fillOpacity=".2" /><path d="M17 11l4 1.5-3 1.5" /><circle cx="16" cy="12.5" r=".7" fill="currentColor" stroke="none" /></Svg>);
const HenIcon = (p: IconProps): ReactElement => (<Svg {...p}><path d="M5 17c0-5 3-8 7-8 3 0 5 2 5 5l3-2-1 5c-1 3-4 4-7 4-4 0-7-1-7-4z" fill="currentColor" fillOpacity=".2" /><path d="M10 6.5c1-1.5 2.5-1.5 3 0" /><path d="M17 11.5l3 1" /><circle cx="14.5" cy="11.5" r=".7" fill="currentColor" stroke="none" /></Svg>);
const PokerIcon = (p: IconProps): ReactElement => (<Svg {...p}><path d="M4 20L17 7" /><path d="M17 7c1-2 3-2 4-1M17 7c0-2-1-4-2-4" /><path d="M3.5 20.5l2-.5" /></Svg>);

const CHARM_ICONS: Record<PowerId, (p: IconProps) => ReactElement> = {
  mitla: BroomIcon, kit: CatIcon, zhaba: ToadIcon, tsap: GoatIcon, pavuk: SpiderIcon, voron: RavenIcon, chort: ImpIcon, krit: MoleIcon, kvochka: HenIcon, kocherha: PokerIcon,
};
export function CharmIcon({ id, ...p }: IconProps & { id: PowerId }): ReactElement {
  const Icon = CHARM_ICONS[id];
  return <Icon {...p} />;
}

/** The witch token of the flat board: a pointed hat over a robe; the colour is the seat's (currentColor). */
export const WitchGlyph = (p: IconProps): ReactElement => (
  <svg viewBox="0 0 24 40" width={p.size} height={p.size} className={p.className} aria-hidden="true" focusable="false">
    <path d="M12 1l5.5 15H6.5z" fill="currentColor" />
    <ellipse cx="12" cy="16.5" rx="9.5" ry="2.2" fill="currentColor" />
    <circle cx="12" cy="21" r="3.6" fill="#f0e6d6" />
    <path d="M12 23.5l8 14H4z" fill="currentColor" opacity=".85" />
  </svg>
);

export const LeaveIcon = (p: IconProps): ReactElement => (
  <Svg {...p}><path d="M10 4H5v16h5" /><path d="M10 12h10M16 8l4 4-4 4" /></Svg>
);
