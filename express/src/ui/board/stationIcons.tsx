// Little ink icons of the twelve places (PLAN 5.3). Each is drawn in a box -30..30 centred on 0,0.
// `stationIcon(icon)` returns the SVG children, so the board, the expanded view and the how-to share them.
import type { ReactNode } from 'react';
import type { IconId } from '../../content/places';

const I = 'var(--ink)';
const W = 1.7;
const common = { stroke: I, strokeWidth: W, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

const stone = '#cfc4d6', roof = '#6a5a99', wall = '#f3e7cf', wood = '#b48a58', red = '#b8553f', gold = '#e9b44c', green = '#7aa56a';

const ICONS: Record<IconId, () => ReactNode> = {
  castle: () => (
    <g {...common}>
      <ellipse cx={0} cy={26} rx={26} ry={4} fill="rgba(43,33,64,.18)" stroke="none" />
      <rect x={-18} y={-4} width={36} height={30} fill={stone} />
      <rect x={-27} y={-14} width={12} height={40} fill={stone} />
      <rect x={15} y={-14} width={12} height={40} fill={stone} />
      <path d="M-29 -14 L-21 -30 L-13 -14 Z" fill={roof} />
      <path d="M13 -14 L21 -30 L29 -14 Z" fill={roof} />
      <rect x={-6} y={-24} width={12} height={22} fill={stone} />
      <path d="M-8 -24 L0 -38 L8 -24 Z" fill={roof} />
      <path d="M-5 26 V14 A5 5 0 0 1 5 14 V26 Z" fill={wood} />
      <rect x={-24} y={-6} width={4} height={7} fill={gold} />
      <rect x={20} y={-6} width={4} height={7} fill={gold} />
      <rect x={-2} y={-18} width={4} height={6} fill={gold} />
      <path d="M0 -38 V-44 L7 -41.5 L0 -39" fill={red} />
    </g>
  ),
  village: () => (
    <g {...common}>
      <ellipse cx={0} cy={26} rx={26} ry={4} fill="rgba(43,33,64,.18)" stroke="none" />
      <rect x={-27} y={4} width={22} height={22} fill={wall} />
      <path d="M-30 5 L-16 -10 L-2 5 Z" fill={roof} />
      <rect x={-3} y={10} width={20} height={16} fill={wall} />
      <path d="M-5 11 L7 -3 L19 11 Z" fill={red} />
      <rect x={10} y={-2} width={18} height={28} fill={wall} />
      <path d="M8 -1 L19 -16 L30 -1 Z" fill={roof} />
      <rect x={-20} y={14} width={6} height={12} fill={wood} />
      <rect x={1} y={16} width={5} height={5} fill={gold} />
      <rect x={16} y={8} width={5} height={6} fill={gold} />
      <path d="M-30 5 L-16 -10 L-2 5" fill="none" stroke="#fff" strokeWidth={2.2} opacity={0.7} />
    </g>
  ),
  street: () => (
    <g {...common}>
      <ellipse cx={0} cy={26} rx={27} ry={4} fill="rgba(43,33,64,.18)" stroke="none" />
      <path d="M-28 26 V-4 L-18 -14 L-8 -4 V26 Z" fill="#e6c9a8" />
      <path d="M-8 26 V-12 L2 -24 L12 -12 V26 Z" fill="#d6b7d8" />
      <path d="M12 26 V0 L21 -8 L30 0 V26 Z" fill="#c4d9c0" />
      <rect x={-23} y={2} width={6} height={7} fill={gold} />
      <rect x={-3} y={-6} width={6} height={7} fill={gold} />
      <rect x={17} y={8} width={6} height={7} fill={gold} />
      <path d="M-5 26 V14 H8 V26" fill={wood} />
      <path d="M2 -24 V-33" />
      <path d="M2 -33 L9 -30 L2 -28" fill={red} />
    </g>
  ),
  burrow: () => (
    <g {...common}>
      <ellipse cx={0} cy={27} rx={25} ry={4} fill="rgba(43,33,64,.18)" stroke="none" />
      <rect x={-18} y={6} width={30} height={21} fill="#ecc9a0" />
      <path d="M-21 7 L-4 -6 L15 7 Z" fill={red} />
      <rect x={-10} y={-18} width={24} height={16} fill="#e6bd92" transform="rotate(-5 0 -10)" />
      <path d="M-12 -17 L2 -28 L16 -19 Z" fill={roof} transform="rotate(-5 0 -10)" />
      <rect x={-2} y={-34} width={9} height={11} fill="#b8553f" transform="rotate(8 2 -28)" />
      <rect x={-22} y={-2} width={13} height={11} fill="#f0d3a8" transform="rotate(6 -15 3)" />
      <rect x={-12} y={14} width={7} height={13} fill={wood} />
      <rect x={3} y={12} width={6} height={6} fill={gold} />
      <rect x={-4} y={-14} width={5} height={6} fill={gold} transform="rotate(-5 0 -10)" />
    </g>
  ),
  hut: () => (
    <g {...common}>
      <ellipse cx={0} cy={26} rx={25} ry={4} fill="rgba(43,33,64,.18)" stroke="none" />
      <path d="M-22 26 V6 A22 22 0 0 1 22 6 V26 Z" fill="#d8b98a" />
      <path d="M-24 8 A24 24 0 0 1 24 8 Z" fill="#8a6f4e" />
      <rect x={10} y={-16} width={8} height={14} fill={stone} />
      <path d="M-6 26 V15 A6 6 0 0 1 6 15 V26 Z" fill={wood} />
      <circle cx={-13} cy={14} r={4} fill={gold} />
      <path d="M14 -20 Q20 -26 14 -32 Q10 -37 15 -42" fill="none" stroke="#9a8fb0" strokeWidth={2.2} opacity={0.8} />
    </g>
  ),
  shack: () => (
    <g {...common}>
      <ellipse cx={0} cy={27} rx={26} ry={4} fill="rgba(43,33,64,.18)" stroke="none" />
      <path d="M-20 27 L-23 0 L8 -4 L22 27 Z" fill="#a99a86" />
      <path d="M-26 1 L-6 -20 L14 -5 L-2 -5 Z" fill="#5d5470" />
      <path d="M-14 12 L-6 10 L-4 18 L-12 20 Z" fill="#2b2140" />
      <path d="M5 8 L13 6 M6 14 L15 12 M-18 23 L18 21" fill="none" />
      <path d="M-24 14 L-17 6 M-24 6 L-17 14" fill="none" stroke="#2b2140" />
      <path d="M12 27 L8 13 L17 12 L20 27 Z" fill="#3b3050" />
    </g>
  ),
  valley: () => (
    <g {...common}>
      <ellipse cx={0} cy={27} rx={27} ry={4} fill="rgba(43,33,64,.18)" stroke="none" />
      <rect x={-8} y={-2} width={18} height={29} fill={stone} />
      <path d="M-10 -2 L1 -16 L12 -2 Z" fill={roof} />
      <path d="M1 -16 V-30 M-4 -24 H6" fill="none" />
      <path d="M-3 27 V14 A4 4 0 0 1 5 14 V27 Z" fill={wood} />
      <rect x={-28} y={10} width={19} height={17} fill={wall} />
      <path d="M-30 11 L-18 0 L-7 11 Z" fill={red} />
      <rect x={12} y={13} width={16} height={14} fill={wall} />
      <path d="M10 14 L20 5 L30 14 Z" fill={roof} />
      <circle cx={1} cy={4} r={3.4} fill={gold} />
    </g>
  ),
  bank: () => (
    <g {...common}>
      <ellipse cx={0} cy={27} rx={27} ry={4} fill="rgba(43,33,64,.18)" stroke="none" />
      <path d="M-28 -6 L0 -24 L28 -6 Z" fill="#e9dcc2" />
      <rect x={-26} y={-6} width={52} height={5} fill="#e9dcc2" />
      {[-21, -9, 3, 15].map((x) => (<rect key={x} x={x} y={-1} width={7} height={22} fill="#f6efe0" />))}
      <rect x={-28} y={21} width={56} height={6} fill="#cbbd9f" />
      <circle cx={0} cy={-12} r={4.4} fill={gold} />
      <path d="M-2 -12 H2 M0 -14 V-10" fill="none" strokeWidth={1.2} />
    </g>
  ),
  pub: () => (
    <g {...common}>
      <ellipse cx={0} cy={27} rx={26} ry={4} fill="rgba(43,33,64,.18)" stroke="none" />
      <rect x={-24} y={2} width={46} height={25} fill="#d9c0a0" />
      <path d="M-27 3 L-1 -12 L25 3 Z" fill="#6a5a99" />
      <path d="M-8 27 V15 A6 6 0 0 1 4 15 V27 Z" fill={wood} />
      <path d="M12 2 V-20 H27" fill="none" />
      <path d="M17 -18 Q17 -9 25 -9 Q33 -9 33 -18 Z" fill="#3b3050" transform="translate(-6 0)" />
      <path d="M12 -18 H31" fill="none" strokeWidth={2.2} />
      <path d="M17 -23 Q20 -29 17 -33" fill="none" stroke={green} strokeWidth={2} />
      <rect x={-20} y={9} width={7} height={7} fill={gold} />
    </g>
  ),
  pitch: () => (
    <g {...common}>
      <ellipse cx={0} cy={27} rx={27} ry={4} fill="rgba(43,33,64,.18)" stroke="none" />
      <path d="M-30 27 H30" fill="none" />
      <path d="M-20 27 V-6" /><circle cx={-20} cy={-14} r={9} fill="none" stroke={gold} strokeWidth={3} />
      <path d="M0 27 V-14" /><circle cx={0} cy={-22} r={9} fill="none" stroke={gold} strokeWidth={3} />
      <path d="M20 27 V-6" /><circle cx={20} cy={-14} r={9} fill="none" stroke={gold} strokeWidth={3} />
      <circle cx={-6} cy={14} r={3.6} fill={red} />
    </g>
  ),
  sweets: () => (
    <g {...common}>
      <ellipse cx={0} cy={27} rx={25} ry={4} fill="rgba(43,33,64,.18)" stroke="none" />
      <path d="M-14 -10 H14 L18 10 Q18 26 0 26 Q-18 26 -18 10 Z" fill="#f3f0ff" opacity={0.95} />
      <rect x={-12} y={-18} width={24} height={8} rx={3} fill={red} />
      <circle cx={-6} cy={8} r={4.4} fill="#e36f8c" /><circle cx={5} cy={12} r={4.4} fill={gold} />
      <circle cx={-2} cy={19} r={4.4} fill={green} /><circle cx={8} cy={3} r={3.6} fill="#79b0e0" />
      <path d="M-28 -2 L-18 -14 M28 -2 L18 -14" fill="none" strokeWidth={1.4} />
      <path d="M-30 -8 H-22 M30 -8 H22" fill="none" stroke={red} strokeWidth={3} />
    </g>
  ),
  house: () => (
    <g {...common}>
      <ellipse cx={0} cy={27} rx={25} ry={4} fill="rgba(43,33,64,.18)" stroke="none" />
      <rect x={-22} y={0} width={44} height={27} fill="#e8d3b2" />
      <path d="M-26 1 L0 -22 L26 1 Z" fill="#8b6a58" />
      <rect x={-18} y={7} width={11} height={10} fill="#bfe0ea" />
      <rect x={7} y={7} width={11} height={10} fill="#bfe0ea" />
      <path d="M-5 27 V13 H5 V27 Z" fill={wood} />
      <text x={0} y={-4} textAnchor="middle" fontSize={11} fontFamily="var(--font-body)" fontWeight={700} fill={I} stroke="none">4</text>
    </g>
  ),
};

export function stationIcon(icon: IconId): ReactNode {
  return ICONS[icon]();
}

/** The depot: a brick arch with a clock and 9 3/4. */
export function depotIcon(): ReactNode {
  return (
    <g {...common}>
      <ellipse cx={0} cy={27} rx={27} ry={4} fill="rgba(43,33,64,.18)" stroke="none" />
      <path d="M-26 27 V-4 A26 26 0 0 1 26 -4 V27 Z" fill="#b8553f" />
      <path d="M-18 27 V0 A18 18 0 0 1 18 0 V27 Z" fill="#3b3050" />
      <circle cx={0} cy={-13} r={7.5} fill="#f6efe0" />
      <path d="M0 -13 V-18 M0 -13 L4 -11" fill="none" strokeWidth={1.4} />
      <text x={0} y={19} textAnchor="middle" fontSize={15} fontFamily="var(--font-display)" fontWeight={700} fill="#f6d98a" stroke="none">9¾</text>
      <path d="M-26 8 H-18 M18 8 H26 M-26 16 H-18 M18 16 H26" fill="none" strokeWidth={1.1} opacity={0.6} />
    </g>
  );
}
