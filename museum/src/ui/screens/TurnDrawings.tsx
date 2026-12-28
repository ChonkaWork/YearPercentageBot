// The four 40 px drawings beside the steps of a turn on the first night (docs/PLAN.md 4.4): an eye opening, a hand of cards,
// an exhibit under a glass dome, a stack of cards. WS-B owns this file.
import type { ReactElement } from 'react';
import { Exhibit } from '../../art/index.ts';

const card = (x: number, y: number, turn: number): ReactElement => (
  <rect x={x} y={y} width="15" height="21" rx="2.500" fill="var(--cream)" stroke="var(--brassLo)" strokeWidth="1.500" transform={`rotate(${turn} ${x + 7.5} ${y + 24})`} />
);

export const TURN_DRAWINGS: readonly (() => ReactElement)[] = [
  () => (
    <svg width="40" height="40" viewBox="0 0 40 40">
      <path d="M4 22Q20 6 36 22Q20 34 4 22Z" fill="var(--cream)" />
      <circle cx="20" cy="22" r="6" fill="var(--ink)" /><circle cx="18" cy="20" r="2" fill="var(--cream)" />
      <path d="M3 22Q20 3 37 22Q20 15 3 22Z" fill="var(--brass)" />
      <path d="M8 10L6 6M20 8V3M32 10L34 6" stroke="var(--lamp)" strokeWidth="2.500" strokeLinecap="round" />
    </svg>
  ),
  () => <svg width="40" height="40" viewBox="0 0 40 40">{card(8, 11, -24)}{card(12.500, 9, 0)}{card(17, 11, 24)}</svg>,
  () => <Exhibit id="boar" state="back" size={44} />,
  () => (
    <svg width="40" height="40" viewBox="0 0 40 40">
      {[26, 20, 14, 8].map((y) => <rect key={y} x="9" y={y} width="22" height="8" rx="2.500" fill="var(--cream)" stroke="var(--brassLo)" strokeWidth="1.500" />)}
      <path d="M20 9.500v5M17.500 12l2.500 3 2.500-3" stroke="var(--ink)" strokeWidth="1.500" fill="none" />
    </svg>
  ),
];
