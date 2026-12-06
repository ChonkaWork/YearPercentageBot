// `bottle` (docs/PLAN.md 4.4): 1260 x 1500. A brown dropper bottle on a tray edge with a cream printed label. No text literals: every string is a label.
import type { ReactElement } from 'react';
import type { ArtProps } from './index';

const BODY = 'M290 1250 Q290 1320 360 1320 L900 1320 Q970 1320 970 1250 L970 700 Q970 600 880 540 Q745 480 745 400 L745 345 L515 345 L515 400 Q515 480 380 540 Q290 600 290 700 Z';

export function Bottle({ labels }: ArtProps): ReactElement {
  return (
    <svg viewBox="0 0 1260 1500" width="100%" role="img" aria-hidden="true" className="art-svg" data-art="bottle">
      <defs>
        <radialGradient id="bt-bg" cx="50%" cy="46%" r="75%"><stop offset="0" stopColor="#4a3626" /><stop offset=".55" stopColor="#1f160e" /><stop offset="1" stopColor="#090503" /></radialGradient>
        <linearGradient id="bt-glass" x1="0" x2="1"><stop offset="0" stopColor="#1c0b04" /><stop offset=".12" stopColor="#4d2410" /><stop offset=".28" stopColor="#7d4219" /><stop offset=".5" stopColor="#4a210c" /><stop offset=".82" stopColor="#2d1308" /><stop offset="1" stopColor="#120602" /></linearGradient>
        <linearGradient id="bt-liquid" x1="0" x2="1"><stop offset="0" stopColor="#3b1503" /><stop offset=".3" stopColor="#8b4a0e" /><stop offset=".6" stopColor="#5e2c08" /><stop offset="1" stopColor="#240c02" /></linearGradient>
        <linearGradient id="bt-rubber" x1="0" x2="1"><stop offset="0" stopColor="#0b0b0c" /><stop offset=".35" stopColor="#3a3a3d" /><stop offset=".7" stopColor="#141415" /><stop offset="1" stopColor="#050505" /></linearGradient>
        <linearGradient id="bt-metal" x1="0" x2="1"><stop offset="0" stopColor="#6c6a63" /><stop offset=".3" stopColor="#d8d4c6" /><stop offset=".55" stopColor="#8a867a" /><stop offset="1" stopColor="#4c4a44" /></linearGradient>
        <linearGradient id="bt-wrap" x1="0" x2="1"><stop offset="0" stopColor="#000" stopOpacity=".42" /><stop offset=".16" stopColor="#000" stopOpacity=".04" /><stop offset=".8" stopColor="#000" stopOpacity=".02" /><stop offset="1" stopColor="#000" stopOpacity=".5" /></linearGradient>
        <linearGradient id="bt-tray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5a3a1f" /><stop offset=".06" stopColor="#2a180a" /><stop offset="1" stopColor="#0f0804" /></linearGradient>
        <clipPath id="bt-clip"><path d={BODY} /></clipPath>
        <filter id="bt-blur"><feGaussianBlur stdDeviation="9" /></filter>
        <filter id="bt-paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n" /><feColorMatrix in="n" type="matrix" values="0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .1  0 0 0 .55 -.2" /><feComposite in2="SourceGraphic" operator="in" /></filter>
      </defs>
      <rect width="1260" height="1500" fill="url(#bt-bg)" />
      {/* the tray edge */}
      <rect x="0" y="1318" width="1260" height="182" fill="url(#bt-tray)" />
      <rect x="0" y="1314" width="1260" height="10" fill="#b99557" opacity=".75" />
      <rect x="0" y="1322" width="1260" height="3" fill="#000" opacity=".5" />
      <ellipse cx="640" cy="1326" rx="420" ry="26" fill="#000" opacity=".55" filter="url(#bt-blur)" />
      {/* the teat */}
      <path d="M560 250 Q545 150 585 85 Q630 30 675 85 Q715 150 700 250 Z" fill="url(#bt-rubber)" />
      <path d="M590 215 Q585 140 610 100" stroke="#fff" strokeOpacity=".22" strokeWidth="12" fill="none" strokeLinecap="round" />
      {/* the collar */}
      <rect x="528" y="238" width="204" height="78" rx="12" fill="url(#bt-metal)" />
      <rect x="528" y="262" width="204" height="6" fill="#000" opacity=".25" />
      <rect x="528" y="288" width="204" height="5" fill="#000" opacity=".2" />
      <rect x="505" y="316" width="250" height="40" rx="10" fill="url(#bt-glass)" />
      {/* the glass */}
      <path d={BODY} fill="url(#bt-glass)" />
      <g clipPath="url(#bt-clip)">
        <rect x="280" y="660" width="700" height="680" fill="url(#bt-liquid)" opacity=".92" />
        <ellipse cx="630" cy="662" rx="350" ry="34" fill="#a9631b" opacity=".6" />
        <ellipse cx="630" cy="662" rx="350" ry="34" fill="none" stroke="#e8b46a" strokeOpacity=".45" strokeWidth="4" />
        <path d="M296 700 Q296 600 380 545" stroke="#000" strokeOpacity=".35" strokeWidth="18" fill="none" />
        <rect x="318" y="580" width="26" height="700" rx="13" fill="#fff" opacity=".2" />
        <rect x="352" y="600" width="8" height="620" rx="4" fill="#fff" opacity=".13" />
        <rect x="900" y="620" width="16" height="620" rx="8" fill="#fff" opacity=".1" />
        <path d="M545 345 L545 430 Q545 470 500 500" stroke="#fff" strokeOpacity=".14" strokeWidth="14" fill="none" />
      </g>
      <path d={BODY} fill="none" stroke="#000" strokeOpacity=".55" strokeWidth="5" />
      {/* the label */}
      <g>
        <rect x="324" y="706" width="620" height="548" rx="5" fill="#00000066" transform="translate(7 9)" />
        <rect x="320" y="700" width="620" height="548" rx="4" fill="#ecdfbf" />
        <rect x="320" y="700" width="620" height="548" rx="4" fill="#caa86a" opacity=".18" filter="url(#bt-paper)" />
        <circle cx="838" cy="1160" r="70" fill="#a88d4a" opacity=".08" />
        <path d="M320 1246 Q420 1233 520 1243 T760 1240 T940 1246 L940 1248 L320 1248Z" fill="#7a5d2a" opacity=".12" />
        <rect x="340" y="720" width="580" height="508" fill="none" stroke="#35261a" strokeWidth="5" />
        <rect x="350" y="730" width="560" height="488" fill="none" stroke="#35261a" strokeWidth="1.6" />
        {[[350, 730], [910, 730], [350, 1218], [910, 1218]].map(([x, y]) => <rect key={`${x}-${y}`} x={x - 7} y={y - 7} width="14" height="14" fill="#35261a" />)}
        <text x="368" y="754" className="art-t-print" fontSize="13" fill="#2b2118" data-tiny="">{labels.no}</text>
        <text x="892" y="754" textAnchor="end" className="art-t-print" fontSize="13" fill="#2b2118" data-tiny="">{labels.date}</text>
        <text x="630" y="820" textAnchor="middle" className="art-t-print" fontSize="40" fontWeight="700" fill="#2b2118">{labels.pharmacy}</text>
        <text x="630" y="872" textAnchor="middle" className="art-t-print" fontSize="40" fill="#2b2118">{labels.town}</text>
        <path d="M400 900 H590 M670 900 H860" stroke="#35261a" strokeWidth="2" />
        <path d="M630 888 L642 900 L630 912 L618 900Z" fill="#35261a" />
        <text x="630" y="1008" textAnchor="middle" className="art-t-loz" fontSize="58" fill="#1f2342">{labels.name}</text>
        <text x="630" y="1078" textAnchor="middle" className="art-t-loz" fontSize="40" fill="#1f2342">{labels.dose}</text>
        <path d="M410 1112 Q630 1096 850 1114" stroke="#35261a" strokeOpacity=".5" strokeWidth="1.4" fill="none" />
        <text x="890" y="1172" textAnchor="end" className="art-t-loz" fontSize="40" fill="#1f2342">{labels.sign}</text>
        <rect x="320" y="700" width="620" height="548" rx="4" fill="url(#bt-wrap)" />
      </g>
      <ellipse cx="630" cy="1306" rx="350" ry="16" fill="#000" opacity=".4" />
    </svg>
  );
}
