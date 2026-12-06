// The candle (docs/PLAN.md 4.5): a lying candle of `max` notches, a flame at the burning end, burnt notches as a thin wick.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { fmt, UK } from '../../content/uk.ts';

const X0 = 7;
const STEP = 12;

export function Candle({ left, max }: { left: number; max: number }): ReactElement {
  const burnt = max - left;
  const prev = useRef(left);
  const [smoke, setSmoke] = useState<{ at: number; key: number } | null>(null);
  useEffect(() => {
    if (left < prev.current) {
      const key = Date.now();
      setSmoke({ at: max - prev.current, key });           // the notch that has just gone
      const t = setTimeout(() => setSmoke((s) => (s && s.key === key ? null : s)), 700);
      prev.current = left;
      return () => clearTimeout(t);
    }
    prev.current = left;
    return undefined;
  }, [left, max]);
  const fx = X0 + burnt * STEP;                            // where the flame stands
  const low = left <= 2 && left > 0;
  const notches: ReactElement[] = [];
  for (let i = 0; i < max; i++) {
    const gone = i < burnt;
    notches.push(gone
      ? <rect key={i} data-testid={`candle-notch-${i}`} data-burnt="true" className="wick" x={X0 + i * STEP} y={25} width={STEP - 1} height={2.4} rx={1.2} />
      : <rect key={i} data-testid={`candle-notch-${i}`} data-burnt="false" className="wax" x={X0 + i * STEP} y={17} width={STEP - 1} height={12} rx={i === burnt ? 4 : 2.5} />);
  }
  return (
    <svg className={'candle' + (low ? ' low' : '') + (left === 0 ? ' out' : '')} data-testid="candle" data-left={left} viewBox={`0 0 ${X0 * 2 + max * STEP} 40`}
      role="img" aria-label={fmt(UK.candleAria, { n: left, max })}>
      <defs>
        <radialGradient id="flameGlow"><stop offset="0" stopColor="#ffd98a" stopOpacity=".55" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></radialGradient>
        <linearGradient id="waxGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3d4" /><stop offset="1" stopColor="#d9c08a" /></linearGradient>
      </defs>
      {left > 0 ? <circle className="halo" cx={fx + 3} cy={11} r={17} fill="url(#flameGlow)" /> : null}
      {notches}
      {left > 0 ? (
        <g transform={`translate(${fx + 3} 17)`}>
          <g className="flame">
            <path d="M0 -15C5 -9 6 -4 0 0C-6 -4 -5 -9 0 -15Z" className="flame-out" />
            <path d="M0 -9C3 -6 3 -3 0 -1C-3 -3 -3 -6 0 -9Z" className="flame-in" />
          </g>
        </g>
      ) : <circle className="ember" cx={fx + 2} cy={25} r={1.8} />}
      {smoke ? <path key={smoke.key} className="smoke" d={`M${X0 + smoke.at * STEP + 5} 24C${X0 + smoke.at * STEP + 1} 16 ${X0 + smoke.at * STEP + 9} 12 ${X0 + smoke.at * STEP + 5} 3`} /> : null}
    </svg>
  );
}
