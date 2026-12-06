// `choir` (docs/PLAN.md 4.4): 620 x 420, one news column. A halftone-looking sepia photograph: four men behind, four women in front with sheet music,
// the conductor from behind, a banner (`labels.banner`) and a wall clock (46 px across) whose hands show `labels.time`. No text literals.
import type { ReactElement } from 'react';
import type { ArtProps } from './index';

/** "8:50" -> hour hand and minute hand angles in degrees clockwise from 12. */
export function handAngles(time: string): { h: number; m: number } {
  const [hs, ms] = time.split(':');
  const h = Number(hs) % 12; const m = Number(ms);
  if (Number.isNaN(h) || Number.isNaN(m)) return { h: 0, m: 0 };
  return { h: h * 30 + m * 0.5, m: m * 6 };
}

const MEN = [118, 232, 346, 460];
const WOMEN = [96, 206, 316, 426];

function Man({ x, i }: { x: number; i: number }): ReactElement {
  const hair = ['#1c130c', '#3d2c1e', '#1a1009', '#52402f'][i];
  return (
    <g>
      <path d={`M${x - 62} 300 Q${x - 60} 232 ${x - 24} 226 L${x + 24} 226 Q${x + 60} 232 ${x + 62} 300Z`} fill="#241a12" />
      <path d={`M${x - 14} 226 L${x} 262 L${x + 14} 226Z`} fill="#efe2c8" />
      <path d={`M${x - 4} 240 L${x} 300 L${x + 4} 240Z`} fill="#17100a" />
      <rect x={x - 9} y="208" width="18" height="22" fill="#a37f58" />
      <ellipse cx={x} cy="190" rx="21" ry="26" fill="#c19c72" />
      <path d={`M${x - 22} 188 Q${x - 24} 160 ${x} 160 Q${x + 24} 160 ${x + 22} 188 Q${x + 14} 172 ${x} 172 Q${x - 14} 172 ${x - 22} 188Z`} fill={hair} />
      {i === 2 ? <path d={`M${x - 14} 204 Q${x} 224 ${x + 14} 204 Q${x} 212 ${x - 14} 204Z`} fill="#2c2016" /> : null}
      <ellipse cx={x - 8} cy="190" rx="2.6" ry="1.8" fill="#2a1d12" /><ellipse cx={x + 8} cy="190" rx="2.6" ry="1.8" fill="#2a1d12" />
    </g>
  );
}

function Woman({ x, i }: { x: number; i: number }): ReactElement {
  const hair = ['#2b1f15', '#5d4531', '#1f150d', '#47372a'][i];
  const dress = ['#d6c8aa', '#4a3b2c', '#c5b594', '#6b5a46'][i];
  return (
    <g>
      <path d={`M${x - 56} 372 Q${x - 54} 302 ${x - 22} 296 L${x + 22} 296 Q${x + 54} 302 ${x + 56} 372Z`} fill={dress} />
      <rect x={x - 8} y="276" width="16" height="22" fill="#b38e66" />
      <path d={`M${x - 24} 252 Q${x - 26} 214 ${x} 212 Q${x + 26} 214 ${x + 24} 252 Q${x + 16} 282 ${x} 284 Q${x - 16} 282 ${x - 24} 252Z`} fill="#cba67c" />
      <path d={`M${x - 29} 262 Q${x - 34} 208 ${x} 204 Q${x + 34} 208 ${x + 29} 262 Q${x + 26} 238 ${x + 20} 230 Q${x + 4} 222 ${x - 14} 232 Q${x - 24} 240 ${x - 29} 262Z`} fill={hair} />
      <ellipse cx={x - 8} cy="250" rx="2.4" ry="1.7" fill="#2a1d12" /><ellipse cx={x + 8} cy="250" rx="2.4" ry="1.7" fill="#2a1d12" />
      <path d={`M${x - 5} 270 Q${x} 273 ${x + 5} 270`} stroke="#7a4a3a" strokeWidth="2" fill="none" />
      {i === 2 ? (
        <g>
          <path d={`M${x - 26} 300 Q${x} 330 ${x + 26} 300 L${x + 18} 292 Q${x} 312 ${x - 18} 292Z`} fill="#fbf5e6" />
          <path d={`M${x - 26} 300 Q${x} 330 ${x + 26} 300`} stroke="#b9ab8c" strokeWidth="1.4" fill="none" />
          <circle cx={x} cy="322" r="5" fill="#e8dcc0" stroke="#5c4a2c" strokeWidth="1.6" />
          <circle cx={x} cy="322" r="1.8" fill="#4b3a22" />
        </g>
      ) : <path d={`M${x - 14} 298 Q${x} 312 ${x + 14} 298`} stroke="#8a7a60" strokeWidth="2" fill="none" />}
      {/* the sheet music held in front */}
      <g transform={`rotate(${(i - 1.5) * -2.5} ${x} 350)`}>
        <rect x={x - 26} y="336" width="52" height="36" rx="1.5" fill="#f4ecd8" />
        {[345, 352, 359, 366].map((y) => <path key={y} d={`M${x - 22} ${y} H${x + 22}`} stroke="#6b5c44" strokeWidth=".9" />)}
        {[-14, -4, 8, 16].map((dx, k) => <circle key={k} cx={x + dx} cy={348 + k * 5 % 12} r="1.6" fill="#33281c" />)}
      </g>
    </g>
  );
}

export function Choir({ labels }: ArtProps): ReactElement {
  const a = handAngles(labels.time ?? '');
  const rad = (d: number): number => (d - 90) * Math.PI / 180;
  const hx = 565 + Math.cos(rad(a.h)) * 11.5; const hy = 62 + Math.sin(rad(a.h)) * 11.5;
  const mx = 565 + Math.cos(rad(a.m)) * 17.5; const my = 62 + Math.sin(rad(a.m)) * 17.5;
  return (
    <svg viewBox="0 0 620 420" width="100%" role="img" aria-hidden="true" className="art-svg" data-art="choir">
      <defs>
        <linearGradient id="ch-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b79a74" /><stop offset=".7" stopColor="#8a6f4e" /><stop offset="1" stopColor="#4a3822" /></linearGradient>
        <radialGradient id="ch-vig" cx="50%" cy="48%" r="70%"><stop offset=".5" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#1e1006" stopOpacity=".62" /></radialGradient>
        <pattern id="ch-dots" width="3.6" height="3.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="1.8" cy="1.8" r="1.05" fill="#2a1a0a" /></pattern>
        <filter id="ch-soft"><feGaussianBlur stdDeviation=".7" /></filter>
        <filter id="ch-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="3" /><feColorMatrix type="matrix" values="0 0 0 0 .2  0 0 0 0 .12  0 0 0 0 .05  0 0 0 .8 -.28" /></filter>
        <clipPath id="ch-photo"><rect x="4" y="4" width="612" height="412" /></clipPath>
      </defs>
      <rect width="620" height="420" fill="#f1e8d2" />
      <g clipPath="url(#ch-photo)">
        <g filter="url(#ch-soft)">
          <rect x="4" y="4" width="612" height="412" fill="url(#ch-wall)" />
          <rect x="4" y="150" width="612" height="6" fill="#5d4527" opacity=".5" />
          <rect x="4" y="156" width="612" height="260" fill="#6e5538" opacity=".25" />
          {/* the banner */}
          <path d="M150 28 H470 V108 Q310 122 150 108Z" fill="#e9dcc0" />
          <path d="M150 28 H470 V36 H150Z" fill="#3d2c18" />
          <path d="M150 28 V108 M470 28 V108" stroke="#3d2c18" strokeWidth="3" />
          <path d="M160 102 Q310 114 460 102" stroke="#8b6f45" strokeWidth="2" fill="none" />
          <path d="M150 28 q-10 40 -4 80 M470 28 q10 40 4 80" stroke="#3d2c18" strokeWidth="2" fill="none" />
          <text x="310" y="88" textAnchor="middle" className="art-t-print" fontSize="46" fontWeight="700" fill="#2c1d0e" letterSpacing="6">{labels.banner}</text>
          {/* the wall clock */}
          <circle cx="565" cy="62" r="27" fill="#2d2012" />
          <circle cx="565" cy="62" r="23" fill="#f1e6cc" data-clock-face="46" />
          {Array.from({ length: 12 }, (_, i) => { const t = (i * 30 - 90) * Math.PI / 180; const l = i % 3 === 0 ? 4 : 2.4; return <path key={i} d={`M${565 + Math.cos(t) * 20.5} ${62 + Math.sin(t) * 20.5} L${565 + Math.cos(t) * (20.5 - l)} ${62 + Math.sin(t) * (20.5 - l)}`} stroke="#2a1d10" strokeWidth={i % 3 === 0 ? 1.8 : 1} />; })}
          <path d={`M565 62 L${hx.toFixed(2)} ${hy.toFixed(2)}`} stroke="#1c120a" strokeWidth="2.6" strokeLinecap="round" data-hand="hour" />
          <path d={`M565 62 L${mx.toFixed(2)} ${my.toFixed(2)}`} stroke="#1c120a" strokeWidth="1.7" strokeLinecap="round" data-hand="minute" />
          <circle cx="565" cy="62" r="2" fill="#1c120a" />
          {/* back row */}
          {MEN.map((x, i) => <Man key={x} x={x} i={i} />)}
          {/* front row */}
          {WOMEN.map((x, i) => <Woman key={x} x={x} i={i} />)}
          {/* the conductor from behind */}
          <g>
            <path d="M200 420 Q200 372 258 360 L362 360 Q420 372 420 420Z" fill="#17100a" />
            <path d="M258 360 Q310 378 362 360" stroke="#32261a" strokeWidth="3" fill="none" />
            <path d="M376 372 Q404 340 424 300" stroke="#17100a" strokeWidth="20" strokeLinecap="round" fill="none" />
            <path d="M424 300 L452 252" stroke="#efe2c8" strokeWidth="2.2" strokeLinecap="round" />
            <ellipse cx="310" cy="352" rx="28" ry="32" fill="#2b2016" />
            <path d="M284 352 Q310 372 336 352 Q336 380 310 386 Q284 380 284 352Z" fill="#a98558" opacity=".7" />
            <ellipse cx="310" cy="336" rx="25" ry="20" fill="#1b130b" />
          </g>
        </g>
        <rect width="620" height="420" fill="url(#ch-vig)" />
        <rect width="620" height="420" fill="url(#ch-dots)" opacity=".34" />
        <rect width="620" height="420" fill="#5b3d1a" opacity=".5" filter="url(#ch-grain)" />
      </g>
      <rect x="4" y="4" width="612" height="412" fill="none" stroke="#2a1d10" strokeWidth="2" />
    </svg>
  );
}
