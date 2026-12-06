// The 2026 museum workroom (docs/PLAN.md 11): a work table with the old clock under one cool LED lamp at night. SVG 360 x 420, no text.
import type { ReactElement } from 'react';
import type { Hands } from '../../shared/types';
import { DrawnClock } from './DrawnClock';

export function ScenePresent({ hands }: { hands: Hands }): ReactElement {
  return (
    <svg viewBox="0 0 360 420" className="scene-svg" role="img" aria-hidden="true" data-scene="present" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="sq-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a2430" /><stop offset=".6" stopColor="#222f3b" /><stop offset="1" stopColor="#10171e" /></linearGradient>
        <linearGradient id="sq-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a3540" /><stop offset="1" stopColor="#10161c" /></linearGradient>
        <linearGradient id="sq-cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e8f6ff" stopOpacity=".55" /><stop offset="1" stopColor="#bfe3ff" stopOpacity="0" /></linearGradient>
        <radialGradient id="sq-glow" cx="170" cy="250" r="210" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#d7efff" stopOpacity=".38" /><stop offset=".5" stopColor="#8fc4e6" stopOpacity=".13" /><stop offset="1" stopColor="#8fc4e6" stopOpacity="0" /></radialGradient>
        <linearGradient id="sq-wood" x1="0" x2="1"><stop offset="0" stopColor="#5a4128" /><stop offset=".5" stopColor="#7a5a38" /><stop offset="1" stopColor="#4a331d" /></linearGradient>
        <linearGradient id="sq-box" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8a97a1" /><stop offset="1" stopColor="#5b6872" /></linearGradient>
        <linearGradient id="sq-screen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3aa6d6" /><stop offset="1" stopColor="#1b5f8a" /></linearGradient>
        <radialGradient id="sq-vig" cx=".5" cy=".5" r=".75"><stop offset=".55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".5" /></radialGradient>
        <pattern id="sq-shelf" width="40" height="64" patternUnits="userSpaceOnUse"><rect width="40" height="3" y="60" fill="#0c1218" /></pattern>
      </defs>
      <rect width="360" height="420" fill="url(#sq-wall)" />
      <rect y="300" width="360" height="120" fill="url(#sq-floor)" />
      {/* archive shelving at the back, boxes and binders in cool greys */}
      <g opacity=".85">
        {[0, 1, 2].map((r) => (
          <g key={r} transform={`translate(0 ${26 + r * 64})`}>
            <rect x="0" y="58" width="360" height="5" fill="#0c1218" />
            {Array.from({ length: 12 }, (_, i) => { const w = 18 + ((i * 7 + r * 5) % 5) * 4; const x = 4 + ((i * 29 + r * 11) % 330); return <rect key={i} x={x} y={58 - 28 - ((i + r) % 4) * 4} width={w} height={28 + ((i + r) % 4) * 4} fill={['#7a8794', '#566673', '#8a9aa6', '#3f4e5a', '#a39a86'][(i + r) % 5]} opacity=".55" stroke="#0c1218" strokeWidth=".8" />; })}
          </g>
        ))}
        <rect x="0" y="0" width="360" height="26" fill="#10171e" />
      </g>
      <rect width="360" height="420" fill="#0a1118" opacity=".42" />
      {/* the LED lamp over the table */}
      <g>
        <path d="M30 20 L30 70 Q30 78 44 82 L86 70" stroke="#d9e0e5" strokeWidth="3.4" fill="none" strokeLinecap="round" />
        <rect x="70" y="66" width="62" height="8" rx="4" fill="#f4f8fb" />
        <rect x="76" y="73" width="50" height="3" fill="#fff" />
        <path d="M80 76 L40 270 H300 L124 76Z" fill="url(#sq-cone)" opacity=".6" style={{ mixBlendMode: 'screen' }} className="led-cone" />
      </g>
      {/* the card-index cabinet */}
      <g>
        <rect x="240" y="146" width="112" height="162" fill="#2a1d12" stroke="#0c0804" strokeWidth="2" />
        <rect x="244" y="150" width="104" height="154" fill="url(#sq-wood)" />
        {Array.from({ length: 4 }, (_, r) => Array.from({ length: 3 }, (_, c) => {
          const x = 249 + c * 33; const y = 155 + r * 37;
          return (
            <g key={`${r}${c}`}>
              <rect x={x} y={y} width="30" height="33" rx="1.5" fill="#6a4a2a" stroke="#1a0f06" strokeWidth="1.2" />
              <rect x={x + 6} y={y + 5} width="18" height="9" fill="#e8dfc6" stroke="#8a7a55" strokeWidth=".6" />
              <path d={`M${x + 11} ${y + 24} Q${x + 15} ${y + 20} ${x + 19} ${y + 24}`} stroke="#d1b25a" strokeWidth="2.6" fill="none" strokeLinecap="round" />
              <circle cx={x + 11} cy={y + 24.5} r="1.2" fill="#d1b25a" /><circle cx={x + 19} cy={y + 24.5} r="1.2" fill="#d1b25a" />
            </g>
          );
        }))}
        <rect x="236" y="302" width="120" height="8" fill="#1a0f06" />
      </g>
      {/* the work table with the felt mat */}
      <g>
        <path d="M56 262 H304 L322 300 H38Z" fill="#3d2d1c" /><rect x="38" y="298" width="284" height="10" fill="#2a1d12" />
        <rect x="52" y="308" width="12" height="90" fill="#1c130b" /><rect x="296" y="308" width="12" height="90" fill="#1c130b" />
        <path d="M70 256 H290 L306 284 H54Z" fill="#59656f" /><path d="M70 256 H290 L306 284 H54Z" fill="none" stroke="#2f3a43" strokeWidth="1.6" />
        <path d="M80 262 L90 258 M120 262 L130 258 M200 264 L212 258" stroke="#7b8791" strokeWidth=".8" opacity=".5" />
      </g>
      {/* the old clock on the mat */}
      <g transform="translate(128 146) scale(1.14)"><DrawnClock hands={hands} era="present" uid="sqc" /></g>
      {/* gloves and magnifier on the table */}
      <g>
        <path d="M82 276 Q96 262 112 270 Q104 284 90 282 L80 290 Q74 282 82 276Z" fill="#f1f1ec" stroke="#aab3b8" strokeWidth=".8" />
        <path d="M100 273 q-2 -8 2 -10 M106 271 q-1 -8 3 -9 M111 272 q0 -7 4 -7" stroke="#aab3b8" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <circle cx="250" cy="274" r="13" fill="#bfe3ff" opacity=".28" stroke="#d9e0e5" strokeWidth="2.4" />
        <path d="M259 283 L280 296" stroke="#5a4128" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M244 268 Q250 264 256 268" stroke="#fff" strokeWidth="1.2" fill="none" opacity=".7" />
      </g>
      {/* the open archive box with folders */}
      <g>
        <path d="M14 296 L22 280 H134 L142 296Z" fill="#6c7a85" />
        <path d="M10 296 H146 L138 372 H18Z" fill="url(#sq-box)" /><path d="M10 296 H146" stroke="#c9d3da" strokeWidth="2" />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <path d={`M${26 + i * 22} 296 L${28 + i * 22} 276 H${46 + i * 22} L${44 + i * 22} 296Z`} fill={['#d9c98f', '#b9c3a6', '#d2b48c', '#c9ccd2', '#c9b087'][i]} stroke="#6b5a40" strokeWidth=".8" />
            <rect x={31 + i * 22} y={269 + (i % 2) * 3} width="12" height="7" rx="1" fill={['#d9c98f', '#b9c3a6', '#d2b48c', '#c9ccd2', '#c9b087'][i]} stroke="#6b5a40" strokeWidth=".8" />
          </g>
        ))}
        <rect x="52" y="318" width="52" height="22" rx="2" fill="#dfe6ea" opacity=".85" /><path d="M58 326 H98 M58 332 H90" stroke="#7b8791" strokeWidth="1.4" />
        <path d="M18 372 H138" stroke="#3f4e5a" strokeWidth="3" />
      </g>
      {/* the courier box, test-tube rack, laptop */}
      <g>
        <path d="M214 372 L222 330 H346 L352 372Z" fill="#dfe8ee" /><path d="M214 372 H352 V390 H214Z" fill="#aab9c3" />
        <path d="M222 330 H346" stroke="#fff" strokeWidth="2" />
        <path d="M228 336 L240 300 H328 L338 336Z" fill="#1c2630" /><path d="M233 332 L243 304 H325 L333 332Z" fill="url(#sq-screen)" />
        <g transform="translate(284 318)" opacity=".85"><path d="M0 -10 L9 -5 V5 L0 10 L-9 5 V-5Z" fill="none" stroke="#fff" strokeWidth="2.2" /><path d="M-3 -4 H3 L5 4 H-5Z" fill="#fff" /></g>
        <path d="M224 336 H342 L338 346 H228Z" fill="#9fb0bc" />
        <g>
          <rect x="236" y="348" width="76" height="6" fill="#4a5a66" /><rect x="236" y="356" width="76" height="6" fill="#3a4852" />
          {Array.from({ length: 6 }, (_, i) => (
            <g key={i}>
              <rect x={242 + i * 12} y="338" width="6.4" height="22" rx="3" fill="#cfe6f2" opacity=".75" stroke="#7fa3b8" strokeWidth=".7" />
              <rect x={241.6 + i * 12} y="334" width="7.2" height="6" rx="1.5" fill={['#d0553f', '#e0a03c', '#4aa36a', '#3a8fd0', '#8a63c0', '#d0553f'][i]} />
              <rect x={243.4 + i * 12} y="350" width="3.6" height={i % 3 === 0 ? 9 : 4} fill={i % 3 === 0 ? '#e0a03c' : '#9fd0e8'} opacity=".8" />
            </g>
          ))}
        </g>
      </g>
      <rect width="360" height="420" fill="url(#sq-glow)" style={{ mixBlendMode: 'screen' }} className="led-glow" />
      <rect width="360" height="420" fill="url(#sq-vig)" />
    </svg>
  );
}
