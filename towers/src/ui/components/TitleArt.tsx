// The title picture: the bald hill, a three-floor tower with a glowing pumpkin, a witch on a broom across the moon, fog bands.
import type { ReactElement } from 'react';

export function TitleArt(): ReactElement {
  return (
    <div className="title-art" aria-hidden="true">
      <svg viewBox="0 0 360 210" preserveAspectRatio="xMidYMax slice" focusable="false">
        <defs>
          <radialGradient id="ta-moon" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#fff4d0" /><stop offset=".7" stopColor="#f3dfa0" /><stop offset="1" stopColor="#e6c777" /></radialGradient>
          <radialGradient id="ta-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#f3d27a" stopOpacity=".35" /><stop offset="1" stopColor="#f3d27a" stopOpacity="0" /></radialGradient>
          <radialGradient id="ta-fire" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#ff8a3a" stopOpacity=".8" /><stop offset="1" stopColor="#ff8a3a" stopOpacity="0" /></radialGradient>
          <linearGradient id="ta-hill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#262b47" /><stop offset="1" stopColor="#0d0f1c" /></linearGradient>
        </defs>
        <g fill="#cdd3f0">
          {[[20, 24, 1.2], [58, 60, 1], [96, 20, 1.4], [140, 48, 1], [190, 16, 1.2], [320, 28, 1.3], [336, 70, 1], [30, 98, 1], [300, 110, 1]].map(([x, y, r], i) => <circle key={i} className="star" cx={x} cy={y} r={r} opacity=".7" />)}
        </g>
        <circle cx="248" cy="82" r="92" fill="url(#ta-glow)" />
        <circle cx="248" cy="82" r="50" fill="url(#ta-moon)" />
        <g fill="#e0c36f" opacity=".5"><circle cx="232" cy="70" r="9" /><circle cx="262" cy="98" r="6" /><circle cx="258" cy="62" r="4" /></g>
        {/* the witch on her broom, black against the moon */}
        <g className="witch-fly" transform="translate(222 72) rotate(-10) scale(1.25)" fill="#0d0f1c">
          <path d="M-30 14L34 8" stroke="#0d0f1c" strokeWidth="3" strokeLinecap="round" />
          <path d="M-28 14l-20 -7M-28 14l-22 3M-28 14l-19 11" stroke="#0d0f1c" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M-8 12c-1-7 1-12 6-13l5 13z" />
          <path d="M4 2l10 8-4 3z" />
          <circle cx="0" cy="-8" r="4.5" />
          <path d="M-6 -10L-26 -26l24 8z" transform="translate(6 0)" />
          <ellipse cx="0" cy="-10" rx="10" ry="2.4" />
        </g>
        <path d="M0 210V150C40 138 90 126 130 124C170 122 210 134 260 146C300 154 340 150 360 146V210z" fill="#161a31" />
        <path d="M0 210V168C50 154 110 144 165 144C220 144 290 156 360 170V210z" fill="url(#ta-hill)" />
        <path d="M0 168C50 154 110 144 165 144C220 144 290 156 360 170" fill="none" stroke="#3a4266" strokeWidth="1.5" />
        {/* the tower */}
        <g transform="translate(150 148) scale(1.35) translate(0 -148)">
          <rect x="-15" y="124" width="30" height="22" fill="#4a4f6b" /><rect x="-12" y="106" width="24" height="18" fill="#666c88" /><rect x="-9" y="90" width="18" height="16" fill="#9da3c2" />
          <path d="M-15 134h30M-12 115h24M-9 98h18" stroke="#2b3150" strokeWidth="1" />
          <rect x="-3" y="132" width="6" height="9" fill="#ff8a3a" /><rect x="-3" y="112" width="6" height="7" fill="#ff8a3a" opacity=".85" />
          <circle cx="0" cy="82" r="22" fill="url(#ta-fire)" />
          <ellipse cx="0" cy="83" rx="9" ry="7.5" fill="#e07b1a" /><path d="M0 76c-3 3-3 11 0 14M0 76c3 3 3 11 0 14" stroke="#8a4a0c" strokeWidth="1" fill="none" />
          <path d="M-1 76v-4l3-2" stroke="#5c7a3a" strokeWidth="2" fill="none" />
        </g>
        <g fill="#0d0f1c"><path d="M52 160l4-30 4 30z" /><path d="M64 160l3-20 3 20z" /><path d="M300 164l4-26 4 26z" /></g>
      </svg>
      <div className="fog f1" /><div className="fog f2" />
    </div>
  );
}
