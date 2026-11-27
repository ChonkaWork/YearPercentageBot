import type { FC } from 'react';
import type { ArtProps } from '../../types';
import { useSvgId } from '../../useSvgId';
import { Aura, GlowFilter, GroundShadow, Motes, PortraitSvg } from './shared';

/* ------------------------------------------------------------------ */
/* THE MERCHANT — hooded wanderer with a lantern and a pack of curios. */
/* ------------------------------------------------------------------ */
export const MerchantPortrait: FC<ArtProps> = (art) => {
  const id = useSvgId();
  return (
    <PortraitSvg art={art}>
      <defs>
        <linearGradient id={id('cloak')} x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0" stopColor="#7a6448" />
          <stop offset="0.3" stopColor="#3e3228" />
          <stop offset="1" stopColor="#141012" />
        </linearGradient>
        <linearGradient id={id('cloakV')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3e3228" />
          <stop offset="1" stopColor="#120e0e" />
        </linearGradient>
        <linearGradient id={id('pack')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5a4632" />
          <stop offset="1" stopColor="#1e1610" />
        </linearGradient>
        <linearGradient id={id('brass')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e8c87a" />
          <stop offset="1" stopColor="#6e5428" />
        </linearGradient>
        <radialGradient id={id('flame')}>
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#ffe2a0" />
          <stop offset="0.7" stopColor="#f0a040" />
          <stop offset="1" stopColor="#d0702a" stopOpacity="0" />
        </radialGradient>
        <GlowFilter id={id('glow')} blur={2.2} />
        <GlowFilter id={id('soft')} blur={8} />
      </defs>

      <Aura id={id('aura')} color="#e8c87a" cx={66} cy={124} rx={70} ry={70} opacity={0.3} />
      <Aura id={id('aura2')} color="#c9a35b" cx={130} cy={120} rx={100} ry={110} opacity={0.1} />
      <GroundShadow id={id('ground')} cx={128} rx={78} />

      {/* the heavy pack of curios (behind, right) */}
      <g>
        <path d="M136 62 C160 52 196 58 208 80 L214 168 C196 180 158 180 142 166 Z" fill={`url(#${id('pack')})`} />
        <path d="M140 80 L210 92 M142 120 L212 128" stroke="#2a1d14" strokeWidth="3" />
        <path d="M136 62 C160 52 196 58 208 80" stroke="#c9a35b" strokeOpacity="0.4" strokeWidth="1.2" fill="none" />
        {/* rolled scrolls */}
        <rect x="150" y="40" width="10" height="30" rx="4" fill="#d8cfbf" transform="rotate(-18 155 55)" />
        <rect x="162" y="36" width="9" height="32" rx="4" fill="#bdb29a" transform="rotate(8 166 52)" />
        <circle cx="152" cy="42" r="3" fill="#8e1f2a" />
        {/* bundled sword hilt */}
        <path d="M186 22 L190 66" stroke="#2a1d16" strokeWidth="4" />
        <path d="M180 30 L198 28" stroke={`url(#${id('brass')})`} strokeWidth="3" strokeLinecap="round" />
        <circle cx="186" cy="18" r="3.4" fill={`url(#${id('brass')})`} />
        {/* pots and a caged trinket */}
        <path d="M196 48 C190 50 190 64 198 68 C206 68 210 56 204 48 Z" fill="#5a3a2a" />
        <rect x="197" y="44" width="6" height="5" fill="#3a2820" />
        <path d="M206 96 L226 96 L224 126 L208 126 Z" fill="none" stroke="#8a7a58" strokeWidth="1.4" />
        <path d="M212 96 L212 126 M218 96 L218 126" stroke="#8a7a58" strokeWidth="1" />
        <circle cx="216" cy="114" r="4" fill="#3fb6a8" opacity="0.8" className="av-glow" />
        {/* dangling charms */}
        <path d="M150 166 L148 184 M170 172 L170 192 M196 170 L198 186" stroke="#6b6670" strokeWidth="0.9" />
        <circle cx="148" cy="187" r="3" fill={`url(#${id('brass')})`} />
        <path d="M166 192 L174 192 L170 200 Z" fill="#d8cfbf" />
        <rect x="195" y="186" width="6" height="8" rx="2" fill="#8e1f2a" />
      </g>

      {/* hunched cloaked body */}
      <path
        d="M96 80 C82 100 76 150 70 226 L176 226 C172 190 166 150 160 120 C154 96 144 80 130 74 C118 70 104 72 96 80 Z"
        fill={`url(#${id('cloak')})`}
      />
      <path d="M96 80 C82 100 76 150 70 226" stroke="#f0c070" strokeOpacity="0.45" strokeWidth="1.4" fill="none" />
      <g stroke="#0e0a0a" strokeOpacity="0.55" strokeWidth="2" fill="none">
        <path d="M110 96 C104 140 100 180 98 226" />
        <path d="M134 100 C138 140 144 180 150 226" />
      </g>
      <path d="M70 226 L80 220 L88 228 L98 220 L108 228 L120 221 L132 228 L146 220 L160 228 L176 226" stroke="#0e0a0a" strokeWidth="2" fill="none" />
      {/* belt with coin purses */}
      <path d="M88 140 C108 146 140 146 162 138" stroke="#2a1d14" strokeWidth="5" fill="none" />
      <path d="M100 146 C94 146 92 158 98 162 C106 164 110 156 106 146 Z" fill="#5a4030" />
      <circle cx="100" cy="146" r="1.6" fill={`url(#${id('brass')})`} />
      <path d="M140 146 C134 146 132 160 140 164 C148 164 150 154 146 146 Z" fill="#4a3424" />

      {/* hood with shadowed face — looking left */}
      <path
        d="M90 80 C84 56 94 30 118 26 C138 24 150 40 150 60 C150 76 142 90 128 94 C112 96 96 92 90 80 Z"
        fill={`url(#${id('cloakV')})`}
      />
      <path d="M90 80 C84 56 94 30 118 26" stroke="#f0c070" strokeOpacity="0.55" strokeWidth="1.4" fill="none" />
      <path d="M92 74 C90 58 98 44 112 42 C124 42 130 54 128 70 C126 82 116 88 106 88 C98 88 94 82 92 74 Z" fill="#070506" />
      <g className="av-glow">
        <circle cx="102" cy="62" r="2.6" fill="#e8c87a" filter={`url(#${id('glow')})`} />
        <circle cx="114" cy="62" r="2.3" fill="#e8c87a" filter={`url(#${id('glow')})`} />
        <circle cx="102" cy="62" r="1" fill="#fff6d8" />
        <circle cx="114" cy="62" r="0.9" fill="#fff6d8" />
      </g>
      {/* hint of a grey beard catching the lantern light */}
      <path d="M96 76 C98 86 104 92 108 96 C110 90 114 86 118 82 C112 84 102 82 96 76 Z" fill="#8a8290" opacity="0.6" />

      {/* arm holding out the lantern on a short pole */}
      <path d="M100 96 C88 104 78 112 70 116 L74 126 C84 122 96 114 106 106 Z" fill={`url(#${id('cloakV')})`} />
      <path d="M100 96 C88 104 78 112 70 116" stroke="#f0c070" strokeOpacity="0.5" strokeWidth="1.2" fill="none" />
      <path d="M66 114 C62 116 62 124 68 126 C74 126 76 120 74 116 Z" fill="#b89a80" />
      <path d="M68 118 L52 110" stroke="#2a1d16" strokeWidth="3" strokeLinecap="round" />
      <path d="M52 110 L50 118" stroke="#6b6670" strokeWidth="1" />
      <g>
        <path d="M42 118 L58 118 L56 122 L44 122 Z" fill={`url(#${id('brass')})`} />
        <g className="av-glow">
          <circle cx="50" cy="134" r="22" fill="#f0a040" opacity="0.35" filter={`url(#${id('soft')})`} />
          <rect x="43" y="122" width="14" height="22" rx="2" fill={`url(#${id('flame')})`} />
          <path d="M50 140 C46 136 47 130 50 126 C53 130 54 136 50 140 Z" fill="#ffffff" />
        </g>
        <path d="M43 122 L43 144 M57 122 L57 144 M50 122 L50 144" stroke="#4a3424" strokeWidth="1.2" />
        <path d="M41 144 L59 144 L56 149 L44 149 Z" fill={`url(#${id('brass')})`} />
      </g>

      <Motes
        glowId={id('glow')}
        color="#f0c070"
        points={[
          [36, 104, 1],
          [64, 96, 0.9],
          [30, 150, 0.8, 0.7],
        ]}
      />
    </PortraitSvg>
  );
};
