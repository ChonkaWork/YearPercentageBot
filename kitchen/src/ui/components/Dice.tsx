// A butter die: a rounded square, a gloss at the top left, wood-dark pips.
import type { ReactElement } from 'react';

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[30, 30], [70, 70]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[30, 30], [70, 30], [30, 70], [70, 70]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[30, 26], [70, 26], [30, 50], [70, 50], [30, 74], [70, 74]],
};

export function Die({ face, className, style }: { face: number; className?: string; style?: React.CSSProperties }): ReactElement {
  return (
    <svg viewBox="0 0 100 100" className={'die' + (className ? ' ' + className : '')} style={style} role="img" aria-hidden="true" focusable="false" data-face={face}>
      <rect x="4" y="4" width="92" height="92" rx="22" fill="#f6cf5a" stroke="#d9a520" strokeWidth="4" />
      <path d="M20 12h34c-18 2-32 12-40 34V26a14 14 0 0 1 6-14z" fill="#fff3b8" opacity=".6" />
      {(PIPS[face] ?? PIPS[1]).map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="8.500" fill="#4e2d14" />)}
    </svg>
  );
}
