// The title picture: an evening river, two banks, a fire and people on each, a plank bridge between them.
import type { ReactElement } from 'react';
import { EMBER, HIDE, PALETTE, PINE, RED } from './colors.ts';

const fire = (x: number, y: number, s: number): ReactElement => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle cy="-2" r="30" fill={EMBER} opacity=".18" />
    <path transform="translate(-17 -24) scale(1.42)" fill={RED} d="M12 2C13 6 18.5 8.5 18.5 14.6A6.5 6.5 0 0 1 5.5 14.6C5.5 11.5 7.6 10 8.3 7C10 8 11.5 6.5 12 2Z" />
    <path fill={EMBER} d="M0 -6C3 -1.4 6 0 6 4A6 6 0 0 1 -6 4C-6 1.4 -4 0 -3.4 -2C-2 -1 -.6 -3 0 -6Z" />
    <path d="M-13 10L13 15M13 10L-13 15" stroke="#6E4A2B" strokeWidth="4" strokeLinecap="round" />
  </g>
);
const pine = (x: number, y: number, s: number): ReactElement => (
  <path key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`} d="M0 -34L10 -20H-10ZM0 -26L12 -10H-12ZM0 -18L14 0H-14Z" fill={PINE} />
);
/** A figure sitting by a fire, rim-lit on the side that faces it. */
const sitter = (x: number, y: number, side: 1 | -1, s = 1): ReactElement => (
  <g key={x} transform={`translate(${x} ${y}) scale(${side * s} ${s})`}>
    <g stroke={EMBER} strokeWidth="2.4"><path d="M-8 6C-8 -7 8 -7 8 6Z" /><circle cy="-9" r="5" /></g>
    <g fill={PINE}><path transform="translate(-1.1 0)" d="M-8 6C-8 -7 8 -7 8 6Z" /><circle cx="-1.1" cy="-9" r="5" /></g>
  </g>
);

export function TitleArt({ width }: { width: number }): ReactElement {
  return (
    <svg width={width} height={Math.round(width * 150 / 328)} viewBox="0 0 328 150" aria-hidden="true" style={{ display: 'block', flex: 'none', borderRadius: 12 }}>
      <rect width="328" height="150" fill={PALETTE.night0} />
      <g fill={HIDE}>{[[24, 18, 1.4], [70, 34, 1], [118, 14, 1.2], [178, 30, 1], [222, 12, 1.4], [306, 56, 1.1], [150, 52, .9], [40, 52, .9]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>
      <circle cx="270" cy="30" r="14" fill={HIDE} />
      <circle cx="264" cy="26" r="3" fill={PALETTE.hide2} /><circle cx="275" cy="35" r="2" fill={PALETTE.hide2} />
      <path d="M0 84Q50 66 100 78T206 76Q270 62 328 80V150H0Z" fill={PALETTE.night2} />
      <path d="M120 150C150 110 190 100 200 78H212C214 104 230 116 250 150Z" fill="#1D5A8E" />
      <path d="M172 134q6-4 12 0t12 0M206 112q5-3 10 0t10 0M190 96q4-3 8 0t8 0" fill="none" stroke="#8FC0E8" strokeWidth="2" strokeLinecap="round" />
      <path d="M0 96C50 88 120 98 150 118C140 130 126 140 122 150H0Z" fill="#132A24" />
      <path d="M328 94C290 88 240 96 217 112C228 126 244 138 248 150H328Z" fill="#132A24" />
      {[pine(18, 100, 1.5), pine(40, 94, 1.05), pine(120, 90, .72), pine(236, 92, .72), pine(292, 94, 1.1), pine(314, 104, 1.6)]}
      {fire(78, 116, .95)}
      {fire(268, 116, .95)}
      {[sitter(42, 128, 1, 1.05), sitter(110, 124, -1), sitter(70, 141, 1, .9), sitter(236, 128, 1), sitter(302, 130, -1, 1.05)]}
      <path d="M100 134Q120 130 140 126M232 122Q240 128 256 134" fill="none" stroke="#C9B48A" strokeWidth="3" strokeLinecap="round" strokeDasharray="0 8" />
      <path d="M138 124Q183 108 232 120" fill="none" stroke="#8A5A33" strokeWidth="6" />
      <path d="M138 124Q183 108 232 120" fill="none" stroke="#5B3517" strokeWidth="6" strokeDasharray="1.6 8" />
      <path d="M140 124V134M183 116V128M228 120V130" stroke="#5B3517" strokeWidth="3" />
    </svg>
  );
}
