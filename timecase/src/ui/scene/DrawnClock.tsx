// The drawn mantel clock of both scenes (docs/PLAN.md 11): a small picture of the real one, same silhouette, raven on top, hands from `view.clock.hands`.
// 88 x 100 units; place it with a <g transform="translate(x y)">. No text.
import type { ReactElement } from 'react';
import type { Hands } from '../../shared/types';

export const handAngle = (h: Hands): { hour: number; minute: number } => ({ hour: (h.h % 12) * 30 + h.m * 0.5, minute: h.m * 6 });

export function DrawnClock({ hands, era, uid }: { hands: Hands; era: 'past' | 'present'; uid: string }): ReactElement {
  const a = handAngle(hands);
  const old = era === 'present';
  const wood = old ? ['#5a4636', '#3c2d21', '#2b2018'] : ['#8a5430', '#5e3418', '#3c200e'];
  const face = old ? '#d9c98f' : '#f4ecd6';
  const brass = old ? '#7f7a4c' : '#d6b25e';
  return (
    <g data-clock-drawn={era} data-hands={`${hands.h}:${hands.m}`}>
      <defs>
        <linearGradient id={`${uid}-w`} x1="0" x2="1"><stop offset="0" stopColor={wood[2]} /><stop offset=".3" stopColor={wood[0]} /><stop offset=".6" stopColor={wood[1]} /><stop offset="1" stopColor={wood[2]} /></linearGradient>
        <radialGradient id={`${uid}-f`} cx=".4" cy=".35" r=".8"><stop offset="0" stopColor={face} /><stop offset="1" stopColor={old ? '#a99a63' : '#cdbf9a'} /></radialGradient>
      </defs>
      {/* shadow */}
      <ellipse cx="44" cy="99" rx="46" ry="4" fill="#000" opacity=".4" />
      {/* the raven */}
      <g fill={old ? '#c7c9c4' : '#f1ece0'}>
        <rect x="38" y="8" width="12" height="3" fill={wood[1]} />
        <ellipse cx="44" cy="5.5" rx="8" ry="3.4" />
        <circle cx="52" cy="2.6" r="2.6" />
        {old ? null : <path d="M54 2.2 L58.4 3.2 L54 3.8Z" fill="#c8a24c" />}
        <path d="M36 5 L30 7.4 L37 7.6Z" />
      </g>
      {/* arch and case */}
      <path d="M10 28 A34 20 0 0 1 78 28 Z" fill={`url(#${uid}-w)`} />
      <rect x="10" y="28" width="68" height="44" fill={`url(#${uid}-w)`} />
      <rect x="13" y="31" width="62" height="38" rx="1.5" fill="#000" opacity=".22" />
      {/* dial */}
      <circle cx="44" cy="31" r="17.5" fill={brass} />
      <circle cx="44" cy="31" r="15.6" fill={`url(#${uid}-f)`} />
      {Array.from({ length: 12 }, (_, i) => { const t = (i * 30 - 90) * Math.PI / 180; return <path key={i} d={`M${44 + Math.cos(t) * 14.2} ${31 + Math.sin(t) * 14.2} L${44 + Math.cos(t) * 11.6} ${31 + Math.sin(t) * 11.6}`} stroke="#241a10" strokeWidth={i % 3 === 0 ? 1.3 : .7} />; })}
      {/* ring of signs: twelve small marks outside the numerals */}
      {Array.from({ length: 12 }, (_, i) => { const t = (i * 30 - 90) * Math.PI / 180; return <circle key={i} cx={44 + Math.cos(t) * 16.8} cy={31 + Math.sin(t) * 16.8} r=".55" fill="#1d2a52" opacity={old && i < 9 ? 0.15 : 0.7} />; })}
      {old ? <path d="M33 24 L40 33 L38 42 M52 22 L48 31 L56 36" stroke="#5b4a22" strokeWidth=".5" fill="none" opacity=".6" /> : null}
      <g className="hand" style={{ transform: `rotate(${a.hour}deg)`, transformOrigin: '44px 31px' }}><path d="M44 31 V21.2" stroke="#1a1209" strokeWidth="1.6" strokeLinecap="round" /></g>
      <g className="hand" style={{ transform: `rotate(${a.minute}deg)`, transformOrigin: '44px 31px' }}><path d="M44 31 V17.6" stroke="#1a1209" strokeWidth="1" strokeLinecap="round" /></g>
      <circle cx="44" cy="31" r="1.5" fill="#1a1209" />
      {/* maker plate */}
      <rect x="32" y="52" width="24" height="4" rx="1" fill={brass} opacity=".85" />
      {/* frieze with four rosettes, plinth, foot */}
      <rect x="8" y="72" width="72" height="9" fill={`url(#${uid}-w)`} />
      {[0, 1, 2, 3].map((i) => <circle key={i} cx={20 + i * 16} cy="76.5" r="2.7" fill={brass} stroke="#000" strokeOpacity=".4" strokeWidth=".5" />)}
      <rect x="10" y="81" width="68" height="12" fill={`url(#${uid}-w)`} />
      <rect x="25" y="85" width="38" height="5.5" rx=".8" fill="#000" opacity=".22" />
      <rect x="6" y="93" width="76" height="4" rx="1" fill={wood[2]} />
      <rect x="10" y="28" width="68" height="1.4" fill="#fff" opacity=".12" />
    </g>
  );
}
