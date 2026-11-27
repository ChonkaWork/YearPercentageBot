import type { FC, ReactNode } from 'react';
import type { NodeIconId } from '../../../content/artIds';
import type { IconProps } from '../types';
import { useSvgId } from '../useSvgId';

const INK = '#140e0a';
const GOLD_HI = '#f6dc98';
const GOLD = '#d4ae62';
const GOLD_LO = '#8a6428';

interface Ids {
  gold: string;
  goldV: string;
  bone: string;
  ember: string;
  glow: string;
  crimson: string;
  veil: string;
  back: string;
}

/** Shared frame: sets up gradients and sizing, delegates drawing to `draw`. */
function makeIcon(draw: (u: Ids) => ReactNode): FC<IconProps> {
  return function NodeIcon({ size, className, style, title }: IconProps) {
    const sid = useSvgId();
    const u: Ids = {
      gold: `url(#${sid('gold')})`,
      goldV: `url(#${sid('goldV')})`,
      bone: `url(#${sid('bone')})`,
      ember: `url(#${sid('ember')})`,
      glow: `url(#${sid('glow')})`,
      crimson: `url(#${sid('crimson')})`,
      veil: `url(#${sid('veil')})`,
      back: `url(#${sid('back')})`,
    };
    const s = size ?? 64;
    return (
      <svg
        viewBox="0 0 64 64"
        width={s}
        height={s}
        className={className}
        style={style}
        role={title ? 'img' : undefined}
        aria-hidden={title ? undefined : true}
      >
        {title && <title>{title}</title>}
        <defs>
          <linearGradient id={sid('gold')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={GOLD_HI} />
            <stop offset="0.5" stopColor={GOLD} />
            <stop offset="1" stopColor={GOLD_LO} />
          </linearGradient>
          <linearGradient id={sid('goldV')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={GOLD_HI} />
            <stop offset="0.55" stopColor={GOLD} />
            <stop offset="1" stopColor={GOLD_LO} />
          </linearGradient>
          <linearGradient id={sid('bone')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fbf4e2" />
            <stop offset="0.55" stopColor="#d6c9ac" />
            <stop offset="1" stopColor="#8a7d62" />
          </linearGradient>
          <linearGradient id={sid('ember')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff8a2a" stopOpacity="0.4" />
            <stop offset="0.35" stopColor="#f08a30" />
            <stop offset="0.8" stopColor="#ffc860" />
            <stop offset="1" stopColor="#fff2c0" />
          </linearGradient>
          <radialGradient id={sid('glow')}>
            <stop offset="0" stopColor="#ffd890" stopOpacity="0.85" />
            <stop offset="1" stopColor="#ffb050" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={sid('crimson')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e2564e" />
            <stop offset="0.55" stopColor="#a3222c" />
            <stop offset="1" stopColor="#4a0a10" />
          </linearGradient>
          <radialGradient id={sid('back')}>
            <stop offset="0" stopColor="#e8c87a" stopOpacity="0.28" />
            <stop offset="0.7" stopColor="#c9a35b" stopOpacity="0.1" />
            <stop offset="1" stopColor="#c9a35b" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={sid('veil')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4a3a66" />
            <stop offset="1" stopColor="#1a1226" />
          </linearGradient>
        </defs>
        <circle cx={32} cy={32} r={31} fill={u.back} />
        {draw(u)}
      </svg>
    );
  };
}

const ink = (w = 2.2) => ({ stroke: INK, strokeWidth: w, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const });

function blade(u: Ids, rot: number) {
  return (
    <g transform={`rotate(${rot} 32 32)`}>
      <path d="M32 2 L37 10 L37 40 L27 40 L27 10 Z" fill={u.goldV} {...ink(2)} />
      <path d="M33.5 8 L33.5 38" stroke={GOLD_HI} strokeWidth={1} opacity={0.8} />
      <path d="M20 41 Q22 38 26 39.5 L38 39.5 Q42 38 44 41 Q42 44.5 38 43 L26 43 Q22 44.5 20 41 Z" fill={u.gold} {...ink(1.8)} />
      <rect x={29.5} y={43} width={5} height={11} rx={1.2} fill="#5a3a20" {...ink(1.6)} />
      <circle cx={32} cy={57.5} r={3.6} fill={u.gold} {...ink(1.6)} />
    </g>
  );
}

const Combat = makeIcon((u) => (
  <g transform="translate(32 32) scale(1.06) translate(-32 -32)">
    {blade(u, 40)}
    {blade(u, -40)}
  </g>
));

const Elite = makeIcon((u) => (
  <g>
    <path d="M17 26 Q6 22 4 8 Q12 16 20 17 Z" fill={u.bone} {...ink(2)} />
    <path d="M47 26 Q58 22 60 8 Q52 16 44 17 Z" fill={u.bone} {...ink(2)} />
    <path d="M15 31 Q14 12 32 11 Q50 12 49 31 Q49 39 44 42 L43 48 Q39 51 32 51 Q25 51 21 48 L20 42 Q15 39 15 31 Z" fill={u.bone} {...ink(2.2)} />
    <path d="M23 48 L23 55 Q32 61 41 55 L41 48" fill={u.bone} {...ink(2)} />
    <path d="M27 51 L27 56.5 M32 52 L32 58 M37 51 L37 56.5" stroke={INK} strokeWidth={1.4} />
    <path d="M19 30 Q21 24 28 26 Q30 29 28.5 34 Q24 37 20.5 34.5 Z" fill={INK} />
    <path d="M45 30 Q43 24 36 26 Q34 29 35.5 34 Q40 37 43.5 34.5 Z" fill={INK} />
    <circle cx={24.5} cy={30.5} r={2.4} fill="#ff4a3a" />
    <circle cx={39.5} cy={30.5} r={2.4} fill="#ff4a3a" />
    <path d="M32 37 L29.5 42.5 L34.5 42.5 Z" fill={INK} />
    <path d="M19 22 Q22 15 30 14" stroke="#fff" strokeWidth={1.2} fill="none" opacity={0.55} />
  </g>
));

const EventIcon = makeIcon((u) => (
  <g>
    <path d="M32 4 Q52 6 54 28 L56 58 Q48 54 44 58 Q38 53 32 58 Q26 53 20 58 Q16 54 8 58 L10 28 Q12 6 32 4 Z" fill={u.veil} {...ink(2.2)} />
    <path d="M32 4 Q52 6 54 28 L56 58" stroke={GOLD} strokeWidth={1.6} fill="none" />
    <path d="M32 4 Q12 6 10 28 L8 58" stroke={GOLD} strokeWidth={1.6} fill="none" />
    <ellipse cx={32} cy={33} rx={15} ry={17} fill="#06040a" />
    <circle cx={32} cy={32} r={13} fill="#3fb6a8" opacity={0.25} />
    <path d="M25 26 Q25 19 32 19 Q39 19 39 26 Q39 31 32 33 L32 38" stroke="#bff6ec" strokeWidth={4} fill="none" strokeLinecap="round" />
    <path d="M25 26 Q25 19 32 19 Q39 19 39 26 Q39 31 32 33 L32 38" stroke="#3fb6a8" strokeWidth={1.4} fill="none" strokeLinecap="round" opacity={0.6} />
    <circle cx={32} cy={44} r={2.6} fill="#bff6ec" />
    <path d="M22 14 L24 16 M42 14 L40 16" stroke={GOLD_HI} strokeWidth={1.2} />
  </g>
));

const Shop = makeIcon((u) => (
  <g transform="translate(32 32) scale(1.1) translate(-32 -32)">
    <path d="M24 16 Q20 10 26 8 Q32 12 38 8 Q44 10 40 16 Z" fill={u.gold} {...ink(2)} />
    <path d="M24 17 Q10 26 10 42 Q10 58 32 58 Q54 58 54 42 Q54 26 40 17 Z" fill="#8a5a32" {...ink(2.2)} />
    <path d="M24 17 Q10 26 10 42 Q10 58 32 58" stroke="#c08a50" strokeWidth={1.6} fill="none" opacity={0.8} />
    <path d="M22 17.5 Q32 21 42 17.5" stroke={GOLD} strokeWidth={3.2} fill="none" {...{ strokeLinecap: 'round' as const }} />
    <path d="M22 17.5 Q32 21 42 17.5" stroke={INK} strokeWidth={1} fill="none" opacity={0.6} />
    <path d="M40 19 Q46 24 44 30" stroke={GOLD} strokeWidth={1.6} fill="none" />
    <circle cx={32} cy={40} r={10.5} fill={u.gold} {...ink(2)} />
    <circle cx={32} cy={40} r={7} fill="none" stroke={GOLD_LO} strokeWidth={1.4} />
    <path d="M28.5 43 L27.5 36.5 L30.5 39 L32 35 L33.5 39 L36.5 36.5 L35.5 43 Z" fill={GOLD_LO} />
    <path d="M25 35 A9 9 0 0 1 31 30.5" stroke="#fff6d8" strokeWidth={1.2} fill="none" opacity={0.8} />
  </g>
));

const Rest = makeIcon((u) => (
  <g>
    <circle cx={32} cy={36} r={22} fill={u.glow} />
    <path d="M32 6 C36 15 46 20 46 34 C46 44 40 50 32 51 C24 50 18 44 18 34 C18 26 23 22 24 15 C27 20 28 23 30 24 C29 16 30 11 32 6 Z" fill={u.ember} />
    <path d="M32 26 C35 31 39 35 39 41 C39 46 36 49 32 49 C28 49 25 46 25 41 C25 36 29 33 30 28 C31 30 32 31 33 32 C33 30 32.5 28 32 26 Z" fill="#ffe08a" />
    <path d="M32 38 C34 41 35 44 33.5 46.5 C32.5 48 31.5 48 30.5 46.5 C29 44 30 41 32 38 Z" fill="#fff8e0" />
    <rect x={8} y={49} width={48} height={7} rx={3.5} transform="rotate(14 32 52.5)" fill="#6a4426" {...ink(2)} />
    <rect x={8} y={49} width={48} height={7} rx={3.5} transform="rotate(-14 32 52.5)" fill="#7a5230" {...ink(2)} />
    <circle cx={10.5} cy={47} r={2.6} fill="#c99a62" {...ink(1.2)} />
    <circle cx={53.5} cy={47} r={2.6} fill="#c99a62" {...ink(1.2)} />
  </g>
));

const Treasure = makeIcon((u) => (
  <g transform="translate(32 32) scale(1.08) translate(-32 -32)">
    <path d="M8 30 Q8 12 32 11 Q56 12 56 30 Z" fill="#8a5a34" {...ink(2.2)} />
    <rect x={8} y={30} width={48} height={26} rx={2} fill="#74492a" {...ink(2.2)} />
    <path d="M8 30 L56 30" stroke={INK} strokeWidth={2.4} />
    <path d="M8 30.5 L56 30.5" stroke="#ffd27a" strokeWidth={1.2} opacity={0.9} />
    <path d="M18 12.5 L18 56 M46 12.5 L46 56" stroke={INK} strokeWidth={6} />
    <path d="M18 12.5 L18 56 M46 12.5 L46 56" stroke={u.goldV} strokeWidth={4} />
    <path d="M8 43 L56 43" stroke={INK} strokeWidth={4.4} />
    <path d="M8 43 L56 43" stroke={GOLD} strokeWidth={2.6} />
    <rect x={27} y={32} width={10} height={12} rx={2} fill={u.gold} {...ink(1.8)} />
    <path d="M32 35.5 A1.6 1.6 0 1 1 31.9 35.5 Z M31.2 37.5 L30.6 41 L33.4 41 L32.8 37.5 Z" fill={INK} />
    <path d="M12 26 Q14 16 28 14" stroke="#c99a62" strokeWidth={1.3} fill="none" opacity={0.8} />
  </g>
));

const Boss = makeIcon((u) => (
  <g>
    <circle cx={32} cy={36} r={24} fill="none" stroke={INK} strokeWidth={5} />
    <circle cx={32} cy={36} r={24} fill="none" stroke={u.gold} strokeWidth={2.6} />
    <circle cx={32} cy={36} r={19} fill="none" stroke={GOLD_LO} strokeWidth={1} strokeDasharray="2.5 2" />
    <path d="M16 22 Q8 14 9 4 Q15 12 22 14 Z" fill={u.crimson} {...ink(1.8)} />
    <path d="M48 22 Q56 14 55 4 Q49 12 42 14 Z" fill={u.crimson} {...ink(1.8)} />
    <path d="M18 24 L16 10 L24 17 L28 7 L32 15 L36 7 L40 17 L48 10 L46 24 Z" fill={u.gold} {...ink(2)} />
    <path d="M20 30 Q20 22 32 22 Q44 22 44 30 L43 44 Q38 52 32 52 Q26 52 21 44 Z" fill={u.crimson} {...ink(2.2)} />
    <path d="M23 33 L29.5 35.5 L28.5 38 Z" fill="#ffe08a" />
    <path d="M41 33 L34.5 35.5 L35.5 38 Z" fill="#ffe08a" />
    <path d="M26 44 L29 42 L32 45 L35 42 L38 44" stroke="#ffe08a" strokeWidth={1.5} fill="none" />
    <path d="M23 27 Q25 23.5 30 23.5" stroke="#ff9a8a" strokeWidth={1.1} fill="none" opacity={0.8} />
  </g>
));

export const NODE_ICONS: Record<NodeIconId, FC<IconProps>> = {
  combat: Combat,
  elite: Elite,
  event: EventIcon,
  shop: Shop,
  rest: Rest,
  treasure: Treasure,
  boss: Boss,
};
