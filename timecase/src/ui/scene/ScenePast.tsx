// The 1936 study (docs/PLAN.md 11): a dark room lit by one green-shaded desk lamp. SVG 360 x 420, no text. Hotspots are buttons laid over it by SceneTab.
import type { ReactElement } from 'react';
import type { Hands } from '../../shared/types';
import { DrawnClock } from './DrawnClock';

export function ScenePast({ hands }: { hands: Hands }): ReactElement {
  return (
    <svg viewBox="0 0 360 420" className="scene-svg" role="img" aria-hidden="true" data-scene="past" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="sp-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2c1f15" /><stop offset=".7" stopColor="#1b130c" /><stop offset="1" stopColor="#0f0a06" /></linearGradient>
        <pattern id="sp-paper" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 0V24" stroke="#4a3220" strokeWidth="1" opacity=".35" /><path d="M12 6 l4 6 -4 6 -4 -6z" fill="#4a3220" opacity=".22" /></pattern>
        <radialGradient id="sp-lamp" cx="231" cy="296" r="230" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#ffd48a" stopOpacity=".62" /><stop offset=".35" stopColor="#e0a03c" stopOpacity=".26" /><stop offset="1" stopColor="#e0a03c" stopOpacity="0" /></radialGradient>
        <radialGradient id="sp-ember" cx=".5" cy=".9" r=".8"><stop offset="0" stopColor="#ff8a2a" stopOpacity=".85" /><stop offset=".5" stopColor="#b33a10" stopOpacity=".5" /><stop offset="1" stopColor="#2a0c04" stopOpacity="0" /></radialGradient>
        <linearGradient id="sp-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5a3b20" /><stop offset="1" stopColor="#2e1d0f" /></linearGradient>
        <linearGradient id="sp-desk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4e301a" /><stop offset=".25" stopColor="#3a2412" /><stop offset="1" stopColor="#1e1209" /></linearGradient>
        <linearGradient id="sp-glass" x1="0" x2="1"><stop offset="0" stopColor="#3a1608" /><stop offset=".3" stopColor="#7a3a12" /><stop offset="1" stopColor="#2a0f05" /></linearGradient>
        <linearGradient id="sp-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c1a2b" /><stop offset="1" stopColor="#1f3a52" /></linearGradient>
        <linearGradient id="sp-shade" x1="0" x2="1"><stop offset="0" stopColor="#0f3a24" /><stop offset=".4" stopColor="#2a7a4c" /><stop offset="1" stopColor="#0a2a1a" /></linearGradient>
        <linearGradient id="sp-curt" x1="0" x2="1"><stop offset="0" stopColor="#3b0f10" /><stop offset=".25" stopColor="#6e1f1c" /><stop offset=".5" stopColor="#4a1413" /><stop offset=".75" stopColor="#6e1f1c" /><stop offset="1" stopColor="#35100f" /></linearGradient>
        <radialGradient id="sp-vig" cx=".5" cy=".5" r=".75"><stop offset=".55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".6" /></radialGradient>
        <clipPath id="sp-win"><rect x="22" y="26" width="74" height="134" /></clipPath>
        <filter id="sp-blur"><feGaussianBlur stdDeviation="3" /></filter>
      </defs>
      <rect width="360" height="420" fill="url(#sp-wall)" />
      <rect width="360" height="420" fill="url(#sp-paper)" />
      {/* the window and the rain */}
      <g>
        <rect x="14" y="16" width="90" height="152" fill="#1a0f08" />
        <rect x="22" y="26" width="74" height="134" fill="url(#sp-night)" />
        <g clipPath="url(#sp-win)" className="rain">
          {Array.from({ length: 22 }, (_, i) => <path key={i} d={`M${20 + (i * 17) % 80} ${(i * 29) % 150 - 20} l-3 14`} stroke="#9ec1dd" strokeWidth=".8" opacity={0.25 + (i % 3) * 0.1} />)}
          <circle cx="78" cy="52" r="9" fill="#cfe0ee" opacity=".16" />
        </g>
        <path d="M22 26 V160 M96 26 V160 M22 93 H96 M59 26 V160" stroke="#1a0f08" strokeWidth="5" />
        <path d="M22 26 V160 M96 26 V160" stroke="#4a301c" strokeWidth="1" opacity=".5" />
        <rect x="10" y="12" width="22" height="160" fill="url(#sp-curt)" /><rect x="86" y="12" width="22" height="160" fill="url(#sp-curt)" />
        <rect x="8" y="10" width="102" height="6" rx="3" fill="#7a5a2c" />
        <rect x="12" y="166" width="94" height="6" fill="#2e1d0f" />
      </g>
      {/* the round table, carafe, two glasses */}
      <g>
        <ellipse cx="52" cy="250" rx="30" ry="6" fill="#000" opacity=".45" />
        <path d="M46 204 H58 L60 244 H44Z" fill="url(#sp-wood)" /><ellipse cx="52" cy="246" rx="22" ry="5" fill="#2e1d0f" />
        <ellipse cx="52" cy="200" rx="40" ry="9" fill="#4a301a" /><ellipse cx="52" cy="198" rx="40" ry="8" fill="#66431f" />
        <path d="M24 197 h-1" />
        <path d="M33 196 L36 176 L36 170 H44 V176 L47 196Z" fill="url(#sp-glass)" opacity=".95" /><rect x="35" y="164" width="10" height="7" rx="1.5" fill="#8a1d2a" opacity=".85" />
        <path d="M34 190 H46 L47 196 H33Z" fill="#a82a3a" opacity=".7" />
        <path d="M60 197 L61 186 H69 L70 197Z" fill="#c9d6dd" opacity=".35" stroke="#dbe7ee" strokeWidth=".6" />
        <path d="M74 198 L75 187 H83 L84 198Z" fill="#c9d6dd" opacity=".35" stroke="#dbe7ee" strokeWidth=".6" /><path d="M74.6 194 H83.6 L84 198 H74Z" fill="#a82a3a" opacity=".85" />
      </g>
      {/* the mantel with the clock, the fireplace */}
      <g>
        <rect x="100" y="38" width="160" height="170" fill="#150d07" opacity=".8" />
        <rect x="110" y="48" width="140" height="150" fill="none" stroke="#3a2614" strokeWidth="2" />
        <rect x="96" y="208" width="168" height="16" rx="2" fill="url(#sp-wood)" /><rect x="92" y="206" width="176" height="5" rx="2" fill="#7a5530" />
        <rect x="108" y="224" width="14" height="100" fill="#3a2414" /><rect x="238" y="224" width="14" height="100" fill="#3a2414" />
        <path d="M122 324 V252 Q180 214 238 252 V324Z" fill="#070403" />
        <path d="M122 324 V252 Q180 214 238 252 V324Z" fill="url(#sp-ember)" className="ember" />
        <path d="M140 324 L152 304 L166 324 M172 324 L184 300 L198 324 M202 324 L214 310 L226 324" stroke="#ffb04a" strokeWidth="2" fill="none" opacity=".6" className="ember" />
        <rect x="100" y="322" width="160" height="8" fill="#2a1a0e" />
        <g transform="translate(136 108)"><DrawnClock hands={hands} era="past" uid="spc" /></g>
      </g>
      {/* the portrait with the black ribbon */}
      <g>
        <ellipse cx="296" cy="95" rx="39" ry="51" fill="#b8903a" /><ellipse cx="296" cy="95" rx="35" ry="47" fill="#5a3d18" />
        <ellipse cx="296" cy="95" rx="31" ry="43" fill="#8a6a45" />
        <clipPath id="sp-port"><ellipse cx="296" cy="95" rx="31" ry="43" /></clipPath>
        <g clipPath="url(#sp-port)">
          <rect x="260" y="50" width="70" height="90" fill="#9d7c55" />
          <path d="M268 138 Q270 114 296 110 Q322 114 324 138Z" fill="#2b1f15" />
          <rect x="290" y="96" width="12" height="16" fill="#c9a279" />
          <ellipse cx="296" cy="84" rx="13" ry="16" fill="#d3ae82" />
          <path d="M282 86 Q280 66 296 64 Q312 66 310 86 Q308 74 296 72 Q284 74 282 86Z" fill="#3a2a1d" />
          <path d="M286 112 Q296 120 306 112 L306 108 Q296 114 286 108Z" fill="#efe3cc" />
        </g>
        <path d="M312 134 L336 104 L338 118 L322 140Z" fill="#050505" /><path d="M318 138 L338 118" stroke="#333" strokeWidth="1" />
      </g>
      {/* the shelf of ledgers */}
      <g>
        <rect x="256" y="214" width="98" height="6" fill="url(#sp-wood)" />
        {[['#5a1f1c', 12, 54], ['#1f2a1f', 10, 48], ['#3d2a14', 12, 58], ['#10151f', 9, 50], ['#6a4a1c', 11, 56], ['#4a1416', 10, 46], ['#26361f', 12, 52], ['#2a1a0e', 10, 58], ['#5a3a1a', 9, 49]].reduce<ReactElement[]>((acc, [c, w, h], i) => {
          const x = 260 + acc.reduce((s, e) => s + (e.props as { width: number }).width + 1, 0);
          acc.push(<rect key={i} x={x} y={214 - (h as number)} width={w as number} height={h as number} fill={c as string} stroke="#000" strokeOpacity=".5" strokeWidth=".6" />);
          return acc;
        }, [])}
        <path d="M262 170 H270 M276 168 H284 M288 172 H298 M304 166 H312" stroke="#c9a85a" strokeWidth="1.2" opacity=".6" />
      </g>
      {/* the poison cabinet with the skull */}
      <g>
        <rect x="264" y="224" width="88" height="90" fill="#2b1a0d" stroke="#120a05" strokeWidth="2" />
        <rect x="271" y="231" width="74" height="76" fill="url(#sp-wood)" stroke="#120a05" strokeWidth="1.4" />
        <path d="M308 231 V307" stroke="#120a05" strokeWidth="1.4" />
        <g transform="translate(290 262)">
          <path d="M0 -14 L12 0 L0 14 L-12 0Z" fill="#e9dfc6" stroke="#120a05" strokeWidth="1.2" />
          <ellipse cx="0" cy="-2" rx="6.2" ry="5.6" fill="#120a05" /><rect x="-3" y="2" width="6" height="4" fill="#120a05" />
          <circle cx="-2.3" cy="-2.5" r="1.5" fill="#e9dfc6" /><circle cx="2.3" cy="-2.5" r="1.5" fill="#e9dfc6" />
        </g>
        <circle cx="312" cy="268" r="2.6" fill="#c9a24a" /><rect x="310.8" y="270" width="2.4" height="6" fill="#c9a24a" />
      </g>
      {/* the desk */}
      <g>
        <path d="M-6 322 L366 322 L366 420 L-6 420Z" fill="url(#sp-desk)" />
        <path d="M-6 322 H366" stroke="#8a5a2c" strokeWidth="2.4" />
        <path d="M14 334 H346 L338 398 H22Z" fill="#183a2a" opacity=".7" /><path d="M14 334 H346 L338 398 H22Z" fill="none" stroke="#c9a24a" strokeWidth=".8" opacity=".5" />
        <rect x="-6" y="402" width="372" height="18" fill="#2a190d" />
        {/* the half-open drawer with papers */}
        <rect x="226" y="396" width="108" height="20" fill="#3b2412" stroke="#150c05" strokeWidth="1.4" /><circle cx="280" cy="406" r="3" fill="#c9a24a" />
        <path d="M232 396 L238 366 L268 362 L272 396Z" fill="#efe3c6" stroke="#6b5a40" strokeWidth=".8" transform="rotate(-4 250 380)" />
        <path d="M262 396 L270 360 L304 358 L306 396Z" fill="#f5ecd4" stroke="#6b5a40" strokeWidth=".8" transform="rotate(3 284 380)" />
        <path d="M296 396 L304 370 L330 368 L332 396Z" fill="#e6d8b4" stroke="#6b5a40" strokeWidth=".8" transform="rotate(8 314 384)" />
        <path d="M242 372 H262 M242 378 H258 M276 368 H298 M276 374 H294 M308 376 H324" stroke="#7a6a50" strokeWidth=".9" />
      </g>
      {/* the tray with three bottles */}
      <g>
        <path d="M30 372 L42 332 H118 L130 372Z" fill="#8c8f93" /><path d="M34 366 L44 336 H116 L126 366Z" fill="#4a4d52" />
        <path d="M30 372 H130 L128 378 H32Z" fill="#b6b9bd" />
        {[[58, '#b8302a'], [80, '#2f8a4a'], [102, '#3a6fb0']].map(([x, c]) => (
          <g key={x as number}>
            <rect x={(x as number) - 7} y="338" width="14" height="28" rx="2.5" fill="url(#sp-glass)" stroke="#120804" strokeWidth=".6" />
            <rect x={(x as number) - 7} y="349" width="14" height="9" fill="#efe3c6" /><rect x={(x as number) - 7} y="352" width="14" height="2.2" fill={c as string} />
            <rect x={(x as number) - 2.4} y="330" width="4.8" height="9" fill="#1a1a1c" /><rect x={(x as number) - 4} y="337" width="8" height="2.5" fill="#8c8f93" />
          </g>
        ))}
        <ellipse cx="116" cy="364" rx="5" ry="2" fill="#c9d6dd" opacity=".4" />
      </g>
      {/* the inkwell and pen */}
      <g>
        <ellipse cx="136" cy="364" rx="9" ry="3" fill="#000" opacity=".4" />
        <path d="M128 362 L129 350 H143 L144 362Z" fill="#14161c" stroke="#3a3d45" strokeWidth=".8" /><rect x="132" y="346" width="6" height="5" fill="#2a2d35" />
        <path d="M140 349 L162 326" stroke="#e9dfc6" strokeWidth="1.4" strokeLinecap="round" />
      </g>
      {/* the tear-off calendar */}
      <g>
        <ellipse cx="175" cy="390" rx="36" ry="5" fill="#000" opacity=".4" />
        <path d="M144 386 L148 330 H202 L206 386Z" fill="#2a1d12" />
        <path d="M150 384 L153 340 H197 L200 384Z" fill="#f3ead2" />
        <path d="M148 330 H202 L203 346 H147Z" fill="#a8312a" />
        <path d="M160 361 L165 356.5 V373 M173 356 V367.5 H185 M181 356 V373" stroke="#241b12" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity=".88" />
        <path d="M156 378 H194 M156 382 H188" stroke="#8a7a60" strokeWidth=".9" />
        <circle cx="175" cy="334" r="1.6" fill="#e9dfc6" />
      </g>
      {/* the lamp */}
      <g>
        <ellipse cx="231" cy="338" rx="16" ry="3.4" fill="#000" opacity=".5" />
        <path d="M222 336 Q231 330 240 336 L238 340 H224Z" fill="#6a4a1e" /><rect x="229.4" y="288" width="3.2" height="46" fill="#a98838" />
        <path d="M206 296 Q208 268 231 262 Q254 268 256 296Z" fill="url(#sp-shade)" />
        <path d="M206 296 H256" stroke="#c9d6a0" strokeWidth="2" opacity=".7" />
        <ellipse cx="231" cy="297" rx="25" ry="4" fill="#fff3c8" opacity=".85" />
      </g>
      <g className="lamp-glow"><rect width="360" height="420" fill="url(#sp-lamp)" style={{ mixBlendMode: 'screen' }} /></g>
      <rect width="360" height="420" fill="url(#sp-vig)" />
    </svg>
  );
}
