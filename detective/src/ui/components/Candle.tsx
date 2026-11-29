// The header candle: body height follows the remaining budget; after dawn it is a stub without a flame.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';

export function Candle({ budget, spent }: { budget: number; spent: number }): ReactElement {
  const left = Math.max(0, budget - spent);
  const dawn = spent > budget;
  const frac = budget > 0 ? left / budget : 0;
  const h = dawn ? 5 : Math.max(5, 22 * frac);
  const top = 42 - h;
  return (
    <svg className="candle-svg" viewBox="0 0 28 44" role="img" data-testid="candle"
      data-left={left} aria-label={fmt(UK.candleAria, { left, budget })}>
      <ellipse cx="14" cy="42" rx="11" ry="2.4" fill="#6b5a3a" />
      <rect x="9" y={top} width="10" height={h} rx="1.5" fill={dawn ? '#cdbb92' : '#f1e4c2'} />
      <rect x="9" y={top} width="3" height={h} fill="rgba(0,0,0,.08)" />
      {dawn ? null : (
        <g transform={`translate(0 ${top - 14})`}>
          <path className="flame" d="M14 0c3 4 5 7 5 10a5 5 0 0 1-10 0c0-3 2-6 5-10z" fill="#f2a24a" />
          <path className="flame-in" d="M14 5c1.6 2.2 2.6 3.8 2.6 5.4a2.6 2.6 0 0 1-5.2 0c0-1.6 1-3.2 2.6-5.4z" fill="#ffe7a8" />
        </g>
      )}
      <line x1="14" y1={top} x2="14" y2={top - 2.5} stroke="#3a2a22" strokeWidth="1.2" />
    </svg>
  );
}
