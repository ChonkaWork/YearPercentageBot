// Title picture: two little facades on one street with a big butter die between them, steam over the roofs.
import type { ReactElement } from 'react';

const O = '#4e2d14';

function Facade({ x, awning, wall }: { x: number; awning: string; wall: string }): ReactElement {
  return (
    <g transform={`translate(${x} 0)`} stroke={O} strokeWidth="2" strokeLinejoin="round">
      <rect x="0" y="40" width="64" height="58" fill={wall} />
      <path d="M-4 40L32 14l36 26z" fill="#b8622f" />
      <rect x="40" y="18" width="8" height="14" fill="#9a4f22" />
      <path d="M2 56h60l-3 12H5z" fill="#ffffff" />
      <path d="M13 56l-2 12M26 56l-1 12M39 56l1 12M52 56l2 12" stroke={awning} strokeWidth="6" fill="none" />
      <path d="M2 68q5 4.500 10 0t10 0 10 0 10 0 10 0 10 0" fill="none" />
      <rect x="10" y="72" width="16" height="26" rx="2" fill="#7a4a26" />
      <rect x="34" y="73" width="20" height="14" rx="2" fill="#f6e3a8" />
    </g>
  );
}

export function TitleArt(): ReactElement {
  return (
    <svg viewBox="0 0 280 120" className="title-art" role="img" aria-label="" aria-hidden="true" focusable="false">
      <rect x="0" y="98" width="280" height="22" fill="#7a4a26" />
      <path d="M0 106h280M0 113h280" stroke="#b98552" strokeWidth="1.500" />
      <Facade x={14} awning="#c2402a" wall="#fbf3e4" />
      <Facade x={202} awning="#2f7d6d" wall="#f3e4cc" />
      <g className="steam s1"><path d="M60 12c-5-4 5-7 0-12" fill="none" stroke="#cdbfa8" strokeWidth="3" strokeLinecap="round" /></g>
      <g className="steam s2"><path d="M232 12c-5-4 5-7 0-12" fill="none" stroke="#cdbfa8" strokeWidth="3" strokeLinecap="round" /></g>
      <g transform="rotate(-8 140 66)">
        <rect x="108" y="34" width="64" height="64" rx="14" fill="#f6cf5a" stroke={O} strokeWidth="2.500" />
        <path d="M118 42h28a10 10 0 0 0-10 10v8z" fill="#fff3b8" opacity=".55" />
        {[[126, 52], [154, 52], [140, 66], [126, 80], [154, 80]].map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="5.500" fill={O} />)}
        <path d="M148 98c2 6 4 7 8 7 6 0 10-3 10-8 0-3-3-5-6-4z" fill="#f6cf5a" stroke={O} strokeWidth="2" />
      </g>
    </svg>
  );
}
