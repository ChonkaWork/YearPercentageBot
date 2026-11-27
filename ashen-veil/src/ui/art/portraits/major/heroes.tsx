import type { FC } from 'react';
import type { ArtProps } from '../../types';
import { useSvgId } from '../../useSvgId';
import { Aura, GlowFilter, GroundShadow, Motes, PortraitSvg } from './shared';

/* ------------------------------------------------------------------ */
/* THE ASHEN KNIGHT — faces right. Dark plate, ember-gold trim.        */
/* ------------------------------------------------------------------ */
export const KnightPortrait: FC<ArtProps> = (art) => {
  const id = useSvgId();
  return (
    <PortraitSvg art={art}>
      <defs>
        <linearGradient id={id('plate')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#141217" />
          <stop offset="0.45" stopColor="#2f2b35" />
          <stop offset="0.8" stopColor="#57505c" />
          <stop offset="1" stopColor="#9a7a58" />
        </linearGradient>
        <linearGradient id={id('plateV')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4d4652" />
          <stop offset="0.5" stopColor="#2c2830" />
          <stop offset="1" stopColor="#141217" />
        </linearGradient>
        <linearGradient id={id('cloak')} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#4a4450" />
          <stop offset="0.6" stopColor="#2a2630" />
          <stop offset="1" stopColor="#151218" />
        </linearGradient>
        <linearGradient id={id('blade')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5d6068" />
          <stop offset="0.45" stopColor="#cfccc4" />
          <stop offset="0.55" stopColor="#f3e7cf" />
          <stop offset="1" stopColor="#6b6670" />
        </linearGradient>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e8c87a" />
          <stop offset="0.5" stopColor="#c9a35b" />
          <stop offset="1" stopColor="#6e5428" />
        </linearGradient>
        <radialGradient id={id('shield')} cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#5e5660" />
          <stop offset="0.6" stopColor="#2e2931" />
          <stop offset="1" stopColor="#151218" />
        </radialGradient>
        <radialGradient id={id('visor')}>
          <stop offset="0" stopColor="#fff0b8" />
          <stop offset="0.4" stopColor="#f0a040" />
          <stop offset="1" stopColor="#d0702a" stopOpacity="0" />
        </radialGradient>
        <GlowFilter id={id('glow')} blur={2.2} />
      </defs>

      <Aura id={id('aura')} color="#d0702a" cx={128} cy={118} rx={100} ry={112} opacity={0.2} />
      <GroundShadow id={id('ground')} cx={124} rx={74} />

      {/* cloak trailing behind (left) */}
      <path
        d="M104 70 C78 84 62 128 50 196 L58 192 L60 212 L70 200 L76 220 L86 204 L94 218 L102 202 L110 212 L114 160 L118 96 Z"
        fill={`url(#${id('cloak')})`}
      />
      <path
        d="M96 92 C84 120 76 160 72 200 M106 96 C98 130 92 170 90 210"
        stroke="#0d0b0f"
        strokeOpacity="0.6"
        strokeWidth="2"
        fill="none"
      />
      <path d="M104 70 C80 86 66 126 54 190" stroke="#8a8290" strokeOpacity="0.45" strokeWidth="1.4" fill="none" />
      <path d="M50 196 L58 192 L60 212 L70 200 L76 220 L86 204 L94 218 L102 202 L110 212" stroke="#d0702a" strokeOpacity="0.5" strokeWidth="1.1" fill="none" />

      {/* plume */}
      <path
        className="av-drift"
        d="M118 30 C104 18 84 22 70 40 C84 34 92 36 98 40 C88 40 80 46 74 54 C90 44 104 42 116 42 Z"
        fill="#5a525e"
      />
      <path d="M116 34 C102 28 88 30 76 42" stroke="#9b929f" strokeOpacity="0.5" strokeWidth="1" fill="none" />

      {/* legs */}
      <path d="M102 150 C98 166 96 178 98 192 L94 222 L113 224 L114 194 C118 178 119 164 118 152 Z" fill={`url(#${id('plateV')})`} />
      <path d="M130 150 C134 164 140 176 142 190 L142 222 L164 224 L156 190 C152 174 148 162 146 150 Z" fill={`url(#${id('plate')})`} />
      <path d="M104 196 L112 196 L111 220" stroke="#6b6670" strokeOpacity="0.45" strokeWidth="1" fill="none" />
      <path d="M150 194 L157 218" stroke="#f0a040" strokeOpacity="0.45" strokeWidth="1.1" fill="none" />
      {/* knee cops */}
      <path d="M94 186 L104 178 L115 186 L110 196 L98 196 Z" fill="#3a3540" />
      <path d="M94 186 L104 178 L115 186" stroke={`url(#${id('gold')})`} strokeWidth="1.4" fill="none" />
      <path d="M137 186 L148 177 L159 185 L155 196 L141 196 Z" fill="#4d4652" />
      <path d="M137 186 L148 177 L159 185" stroke={`url(#${id('gold')})`} strokeWidth="1.4" fill="none" />
      <path d="M152 181 L158 186" stroke="#f0a040" strokeOpacity="0.7" strokeWidth="1" />
      {/* sabatons */}
      <path d="M90 221 L114 221 L116 229 L84 229 C85 225 87 223 90 221 Z" fill="#1d1a20" />
      <path d="M140 221 L164 220 C170 223 174 226 176 229 L139 229 Z" fill="#2a2630" />
      <path d="M141 221 L165 220 C170 223 173 226 175 228" stroke="#c9a35b" strokeOpacity="0.6" strokeWidth="1" fill="none" />
      {/* tattered tabard between the legs */}
      <path
        d="M112 158 L136 158 L138 196 L133 190 L130 204 L125 194 L121 206 L117 192 L112 200 Z"
        fill="#3b2a24"
      />
      <path d="M112 158 L136 158 L137 166 L112 166 Z" fill="#2a1d18" />
      <path d="M124 168 L124 196" stroke="#c9a35b" strokeOpacity="0.35" strokeWidth="1" />
      <path d="M133 190 L130 204 L125 194 L121 206" stroke="#d0702a" strokeOpacity="0.55" strokeWidth="1" fill="none" />

      {/* faulds */}
      <path d="M97 130 L151 130 L158 162 L90 162 Z" fill={`url(#${id('plate')})`} />
      <path d="M94 142 L154 142 M92 152 L156 152" stroke="#0d0b0f" strokeOpacity="0.7" strokeWidth="1.6" />
      <path d="M93 162 L157 162" stroke={`url(#${id('gold')})`} strokeWidth="1.6" />
      <path d="M124 130 L124 162" stroke="#0d0b0f" strokeOpacity="0.6" strokeWidth="1.2" />

      {/* torso */}
      <path
        d="M96 78 C91 100 93 120 98 134 L150 134 C155 118 157 96 150 78 C136 71 110 71 96 78 Z"
        fill={`url(#${id('plate')})`}
      />
      <path d="M124 76 L124 132" stroke="#0d0b0f" strokeOpacity="0.55" strokeWidth="1.4" />
      <path d="M126 78 C132 96 132 116 128 132" stroke="#b8aab0" strokeOpacity="0.25" strokeWidth="1.2" fill="none" />
      <path d="M150 80 C156 98 154 118 149 133" stroke="#f0a040" strokeOpacity="0.55" strokeWidth="1.4" fill="none" />
      <path d="M100 80 C114 75 136 75 148 80" stroke={`url(#${id('gold')})`} strokeWidth="2" fill="none" />
      <path d="M104 98 l10 6 M138 116 l6 -8 M108 120 l4 6 M142 92 l-4 8" stroke="#0a080b" strokeOpacity="0.45" strokeWidth="1" />
      <path d="M112 84 C116 100 116 116 112 130" stroke="#d8cfbf" strokeOpacity="0.12" strokeWidth="5" fill="none" />
      {/* chest ember sigil */}
      <g className="av-glow">
        <path
          d="M124 92 C119 100 117 106 121 112 C122 106 125 104 126 100 C128 106 131 108 129 114 C134 108 132 99 124 92 Z"
          fill="#f0a040"
          filter={`url(#${id('glow')})`}
          opacity="0.75"
        />
        <path
          d="M124 92 C119 100 117 106 121 112 C122 106 125 104 126 100 C128 106 131 108 129 114 C134 108 132 99 124 92 Z"
          fill="#e8c87a"
        />
      </g>
      {/* belt */}
      <rect x="96" y="128" width="56" height="7" rx="1.5" fill="#1d1a20" />
      <rect x="119" y="127" width="10" height="9" rx="1.5" fill="none" stroke={`url(#${id('gold')})`} strokeWidth="1.6" />

      {/* gorget + helm */}
      <path d="M108 64 L142 64 L147 80 L103 80 Z" fill={`url(#${id('plate')})`} />
      <path d="M105 72 L145 72" stroke="#0d0b0f" strokeOpacity="0.6" strokeWidth="1.2" />
      <path
        d="M107 62 C104 44 111 29 126 27 C141 27 148 39 147 56 L143 66 C134 71 116 71 107 62 Z"
        fill={`url(#${id('plate')})`}
      />
      <path d="M126 28 C126 40 126 54 126 68" stroke="#0d0b0f" strokeOpacity="0.5" strokeWidth="1.2" />
      <path d="M140 31 C147 38 149 48 147 57" stroke="#f0a040" strokeOpacity="0.6" strokeWidth="1.3" fill="none" />
      <path d="M108 60 C118 66 134 67 144 62" stroke={`url(#${id('gold')})`} strokeWidth="1.6" fill="none" />
      <path d="M113 38 C116 32 121 30 125 30" stroke="#d8cfbf" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M131 56 l6 6 M114 48 l3 8" stroke="#0a080b" strokeOpacity="0.55" strokeWidth="1" />
      {/* visor slit */}
      <path d="M128 46 L148 44 L148 50 L128 52 Z" fill="#0a080b" />
      <g className="av-glow">
        <ellipse cx="139" cy="48" rx="12" ry="6" fill={`url(#${id('visor')})`} opacity="0.85" />
        <path d="M131 48 L147 46.6 L147 48.6 L131 49.6 Z" fill="#ffd27a" />
      </g>
      <circle cx="136" cy="58" r="1" fill="#0a080b" />
      <circle cx="140" cy="57" r="1" fill="#0a080b" />
      <circle cx="144" cy="56" r="1" fill="#0a080b" />

      {/* rear pauldron */}
      <path d="M86 80 C88 70 100 66 110 70 L112 92 C102 96 92 96 86 92 Z" fill={`url(#${id('plateV')})`} />
      <path d="M87 86 C96 84 104 84 111 86" stroke={`url(#${id('gold')})`} strokeWidth="1.3" fill="none" />

      {/* shield on rear arm */}
      <g>
        <ellipse cx="88" cy="132" rx="30" ry="34" fill="#100e12" />
        <ellipse cx="87" cy="130" rx="28" ry="32" fill={`url(#${id('shield')})`} />
        <ellipse cx="87" cy="130" rx="28" ry="32" fill="none" stroke={`url(#${id('gold')})`} strokeWidth="2.6" />
        <ellipse cx="87" cy="130" rx="22" ry="26" fill="none" stroke="#0d0b0f" strokeOpacity="0.7" strokeWidth="1.2" />
        {/* engraved sunburst sigil */}
        <g stroke="#c9a35b" strokeOpacity="0.55" strokeWidth="1.3">
          <path d="M87 108 L87 152 M66 130 L108 130 M72 114 L102 146 M102 114 L72 146" />
        </g>
        <circle cx="87" cy="130" r="7" fill={`url(#${id('gold')})`} />
        <circle cx="85" cy="128" r="2.2" fill="#fff0c8" opacity="0.7" />
        {/* dents & scratches */}
        <path d="M70 116 l6 4 M98 148 l-5 -3 M74 146 l4 -6 M100 112 l-3 6" stroke="#0a080b" strokeWidth="1.4" />
        <path d="M62 122 C60 132 62 144 68 152" stroke="#e8c87a" strokeOpacity="0.25" strokeWidth="1" fill="none" />
      </g>

      {/* front arm reaching to hilt */}
      <path d="M144 84 L160 90 L170 108 L158 114 L148 102 Z" fill={`url(#${id('plate')})`} />
      <path d="M138 80 C140 70 152 66 162 72 L164 92 C154 96 144 94 138 90 Z" fill={`url(#${id('plate')})`} />
      <path d="M139 86 C148 84 156 84 163 86" stroke={`url(#${id('gold')})`} strokeWidth="1.3" fill="none" />
      <path d="M160 72 C165 78 166 86 164 92" stroke="#f0a040" strokeOpacity="0.6" strokeWidth="1.2" fill="none" />

      {/* greatsword planted point-down */}
      <path d="M164 120 L174 120 L172 222 L169 229 L166 222 Z" fill={`url(#${id('blade')})`} />
      <path d="M169 122 L169 220" stroke="#4a4450" strokeOpacity="0.6" strokeWidth="1" />
      <path d="M150 115 L188 115 L185 122 L153 122 Z" fill={`url(#${id('gold')})`} />
      <circle cx="150" cy="118.5" r="3" fill="#c9a35b" />
      <circle cx="188" cy="118.5" r="3" fill="#c9a35b" />
      <rect x="166" y="92" width="6" height="23" fill="#2a1d16" />
      <path d="M166 96 L172 99 M166 102 L172 105 M166 108 L172 111" stroke="#5a4030" strokeWidth="1" />
      <circle cx="169" cy="89" r="4.5" fill={`url(#${id('gold')})`} />
      {/* gauntlet on the grip */}
      <path d="M160 100 C162 96 172 96 176 100 L176 112 C170 115 162 114 159 110 Z" fill={`url(#${id('plate')})`} />
      <path d="M162 104 L175 104 M162 108 L175 108" stroke="#0d0b0f" strokeOpacity="0.6" strokeWidth="1" />


      <Motes
        glowId={id('glow')}
        color="#f0a040"
        points={[
          [178, 70, 1.4],
          [190, 96, 1],
          [62, 72, 1.1],
          [152, 40, 0.9],
          [198, 150, 1.2],
          [48, 120, 0.8, 0.6],
        ]}
      />
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* THE VEILWITCH — faces right. Hooded, veiled, turquoise veil-fire.   */
/* ------------------------------------------------------------------ */
export const WitchPortrait: FC<ArtProps> = (art) => {
  const id = useSvgId();
  return (
    <PortraitSvg art={art}>
      <defs>
        <linearGradient id={id('robe')} x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0" stopColor="#100d15" />
          <stop offset="0.5" stopColor="#261e33" />
          <stop offset="0.86" stopColor="#3f2e58" />
          <stop offset="1" stopColor="#3b6f78" />
        </linearGradient>
        <linearGradient id={id('robeBack')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b2238" />
          <stop offset="1" stopColor="#0e0b12" />
        </linearGradient>
        <linearGradient id={id('hood')} x1="0" y1="0" x2="1" y2="0.2">
          <stop offset="0" stopColor="#15111b" />
          <stop offset="0.6" stopColor="#33284a" />
          <stop offset="1" stopColor="#5d7f90" />
        </linearGradient>
        <linearGradient id={id('veil')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bff3ea" stopOpacity="0.55" />
          <stop offset="1" stopColor="#7fe0d4" stopOpacity="0.08" />
        </linearGradient>
        <radialGradient id={id('fire')} cx="0.5" cy="0.65" r="0.6">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.3" stopColor="#bff7ee" />
          <stop offset="0.65" stopColor="#3fb6a8" />
          <stop offset="1" stopColor="#2a8f86" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('skin')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8f8a92" />
          <stop offset="1" stopColor="#d6e8e4" />
        </linearGradient>
        <linearGradient id={id('book')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4a3566" />
          <stop offset="1" stopColor="#1a1322" />
        </linearGradient>
        <GlowFilter id={id('glow')} blur={2.6} />
        <GlowFilter id={id('glowBig')} blur={6} />
      </defs>

      <Aura id={id('aura')} color="#3fb6a8" cx={132} cy={110} rx={100} ry={112} opacity={0.2} />
      <Aura id={id('aura2')} color="#6a4c93" cx={100} cy={170} rx={80} ry={60} opacity={0.18} />
      <GroundShadow id={id('ground')} cx={122} rx={72} />

      {/* robe trailing in the wind (behind) */}
      <path
        className="av-drift"
        d="M100 92 C76 120 58 170 40 214 C52 208 60 216 70 210 C78 218 88 214 96 220 L110 150 Z"
        fill={`url(#${id('robeBack')})`}
      />
      <path d="M98 96 C78 126 62 170 44 210" stroke="#6a4c93" strokeOpacity="0.5" strokeWidth="1.2" fill="none" />

      {/* main robe */}
      <path
        d="M102 78 C96 110 88 150 72 222 C88 228 104 224 118 228 C134 224 152 230 172 222 C160 180 154 130 148 80 C134 72 116 72 102 78 Z"
        fill={`url(#${id('robe')})`}
      />
      <path d="M118 96 C116 140 112 180 108 224 M134 96 C138 140 144 184 152 226" stroke="#0b0910" strokeOpacity="0.55" strokeWidth="2" fill="none" />
      <path d="M148 84 C154 130 160 180 171 221" stroke="#7fe0d4" strokeOpacity="0.45" strokeWidth="1.3" fill="none" />
      <path d="M72 222 C88 228 104 224 118 228 C134 224 152 230 172 222" stroke="#3fb6a8" strokeOpacity="0.35" strokeWidth="1.2" fill="none" />

      {/* sash and talismans */}
      <path d="M100 120 C116 126 134 126 152 118 L153 126 C136 134 116 134 99 128 Z" fill="#1a1322" />
      <path d="M100 120 C116 126 134 126 152 118" stroke="#c9a35b" strokeOpacity="0.5" strokeWidth="1" fill="none" />
      <g>
        <path d="M120 130 L118 150 M130 130 L132 146 M140 128 L144 156" stroke="#6b6670" strokeWidth="0.9" />
        <path d="M114 150 L122 150 L120 160 L116 160 Z" fill="#d8cfbf" opacity="0.85" />
        <circle cx="132" cy="150" r="4" fill="#2a2630" stroke="#c9a35b" strokeWidth="1" />
        <path d="M132 147 L132 153 M129 150 L135 150" stroke="#c9a35b" strokeWidth="0.8" />
        <rect x="141" y="156" width="6" height="10" rx="2" fill="#2a8f86" opacity="0.9" />
        <rect x="142.5" y="153" width="3" height="3" fill="#4a4450" />
      </g>

      {/* rear arm with chained grimoire */}
      <path d="M104 82 C94 96 88 116 86 134 L96 136 C98 118 104 100 110 88 Z" fill="#221b2c" />
      <path d="M86 134 C84 140 86 144 90 144 C94 144 97 140 96 136 Z" fill={`url(#${id('skin')})`} />
      <path d="M90 144 L88 152 M88 152 L86 160" stroke="#8a8290" strokeWidth="1.2" strokeDasharray="2 1.5" />
      <g transform="rotate(-8 84 176)">
        <rect x="68" y="160" width="32" height="38" rx="3" fill={`url(#${id('book')})`} stroke="#0b0910" strokeWidth="1" />
        <rect x="96" y="162" width="5" height="34" fill="#d8cfbf" opacity="0.75" />
        <path d="M70 164 L98 164 M70 194 L98 194" stroke="#c9a35b" strokeOpacity="0.6" strokeWidth="1" />
        <g className="av-glow">
          <circle cx="84" cy="179" r="8" fill="none" stroke="#7fe0d4" strokeWidth="2.2" filter={`url(#${id('glow')})`} opacity="0.8" />
          <circle cx="84" cy="179" r="8" fill="none" stroke="#7fe0d4" strokeWidth="1" />
          <path d="M84 172 L84 186 M78 175 L90 183 M90 175 L78 183" stroke="#7fe0d4" strokeWidth="0.9" />
        </g>
      </g>

      {/* raised arm, wide sleeve */}
      <path d="M140 82 C152 80 162 72 170 62 L180 70 C172 86 160 98 146 104 Z" fill="#2b2238" />
      <path d="M146 104 C158 100 172 90 180 70 L186 80 C180 96 168 110 150 114 Z" fill="#1a1322" />
      <path d="M170 62 L180 70 L186 80" stroke="#7fe0d4" strokeOpacity="0.55" strokeWidth="1.1" fill="none" />
      {/* hand */}
      <path
        d="M170 64 C168 58 170 52 174 50 L176 42 L178 50 L180 40 L182 50 L185 42 L185 52 L189 47 L187 57 C185 64 178 68 172 66 Z"
        fill={`url(#${id('skin')})`}
      />

      {/* veil-fire */}
      <g className="av-glow">
        <ellipse cx="182" cy="34" rx="22" ry="26" fill="#3fb6a8" opacity="0.35" filter={`url(#${id('glowBig')})`} />
        <path
          d="M182 54 C170 48 168 34 176 24 C176 32 180 34 182 30 C180 20 186 12 192 6 C190 16 198 22 196 34 C200 30 200 26 200 24 C206 34 200 50 182 54 Z"
          fill={`url(#${id('fire')})`}
        />
        <path d="M183 50 C177 46 177 38 182 32 C183 38 187 38 188 34 C192 40 190 48 183 50 Z" fill="#ffffff" opacity="0.85" />
      </g>

      {/* hood */}
      <path
        d="M102 86 C94 66 90 42 92 18 C108 24 130 28 144 42 C154 54 154 72 148 88 C134 82 116 82 102 86 Z"
        fill={`url(#${id('hood')})`}
      />
      <path d="M92 18 C108 24 130 28 144 42 C154 54 154 72 148 88" stroke="#7fe0d4" strokeOpacity="0.5" strokeWidth="1.2" fill="none" />
      <path d="M98 30 C102 50 104 68 106 84" stroke="#0b0910" strokeOpacity="0.6" strokeWidth="2" fill="none" />
      {/* face opening */}
      <path d="M128 44 C140 46 148 56 147 70 C146 78 140 82 132 80 C124 74 122 54 128 44 Z" fill="#07060a" />
      <g className="av-glow">
        <circle cx="136" cy="58" r="3.5" fill="#7fe0d4" filter={`url(#${id('glow')})`} />
        <circle cx="143" cy="57" r="3" fill="#7fe0d4" filter={`url(#${id('glow')})`} />
        <circle cx="136" cy="58" r="1.4" fill="#e9fffb" />
        <circle cx="143" cy="57" r="1.2" fill="#e9fffb" />
      </g>
      {/* translucent veil over lower face */}
      <path
        className="av-drift"
        d="M126 62 C134 64 142 63 150 61 C152 72 154 86 150 98 C146 92 142 100 138 94 C134 100 130 92 126 98 C124 86 124 72 126 62 Z"
        fill={`url(#${id('veil')})`}
      />
      <path d="M126 62 C134 64 142 63 150 61" stroke="#bff3ea" strokeOpacity="0.6" strokeWidth="0.8" fill="none" />

      <Motes
        glowId={id('glow')}
        color="#7fe0d4"
        points={[
          [196, 60, 1.3],
          [206, 22, 1],
          [168, 20, 1.1],
          [60, 120, 0.9, 0.6],
          [204, 96, 1.2],
          [178, 110, 0.8],
        ]}
      />
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* THE GRAVEBOUND — faces right. Bone & iron, chains, exposed heart.   */
/* ------------------------------------------------------------------ */
export const GraveboundPortrait: FC<ArtProps> = (art) => {
  const id = useSvgId();
  return (
    <PortraitSvg art={art}>
      <defs>
        <linearGradient id={id('iron')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#121014" />
          <stop offset="0.55" stopColor="#2c2830" />
          <stop offset="0.85" stopColor="#4a4450" />
          <stop offset="1" stopColor="#8e3a3a" />
        </linearGradient>
        <linearGradient id={id('bone')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#efe6d4" />
          <stop offset="0.5" stopColor="#bdb2a0" />
          <stop offset="1" stopColor="#5f574e" />
        </linearGradient>
        <linearGradient id={id('rag')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2028" />
          <stop offset="1" stopColor="#0e0b0f" />
        </linearGradient>
        <linearGradient id={id('steel')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d8cfbf" />
          <stop offset="0.5" stopColor="#8a8590" />
          <stop offset="1" stopColor="#3a3540" />
        </linearGradient>
        <radialGradient id={id('heart')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd0c0" />
          <stop offset="0.35" stopColor="#e0483e" />
          <stop offset="0.75" stopColor="#8e1f2a" />
          <stop offset="1" stopColor="#3a0a10" />
        </radialGradient>
        <radialGradient id={id('heartGlow')}>
          <stop offset="0" stopColor="#c23a3a" stopOpacity="0.9" />
          <stop offset="1" stopColor="#8e1f2a" stopOpacity="0" />
        </radialGradient>
        <GlowFilter id={id('glow')} blur={2.4} />
      </defs>

      <Aura id={id('aura')} color="#c23a3a" cx={120} cy={112} rx={100} ry={112} opacity={0.2} />
      <GroundShadow id={id('ground')} cx={118} rx={70} />

      {/* ragged cloak behind */}
      <path
        d="M102 74 C80 92 70 140 62 206 L70 200 L72 216 L80 204 L86 220 L92 206 L100 216 L106 200 L114 140 Z"
        fill={`url(#${id('rag')})`}
      />
      <path d="M62 206 L70 200 L72 216 L80 204 L86 220 L92 206 L100 216" stroke="#8e1f2a" strokeOpacity="0.55" strokeWidth="1" fill="none" />

      {/* scythe shaft (behind body) */}
      <path d="M62 228 L164 26" stroke="#1d1712" strokeWidth="6" strokeLinecap="round" />
      <path d="M62 228 L164 26" stroke="#5a4030" strokeWidth="2" strokeLinecap="round" opacity="0.7" />

      {/* legs */}
      <path d="M106 160 L100 194 L96 222 L112 224 L114 196 L118 162 Z" fill={`url(#${id('iron')})`} />
      <path d="M128 160 L138 194 L142 222 L160 224 L150 192 L140 160 Z" fill={`url(#${id('iron')})`} />
      <path d="M98 190 L114 188 M138 190 L152 186" stroke={`url(#${id('bone')})`} strokeWidth="3" />
      <path d="M92 222 L114 222 L115 229 L88 229 Z" fill="#1a171d" />
      <path d="M140 222 L162 221 L170 229 L139 229 Z" fill="#221e26" />

      {/* rag skirt with bone plates */}
      <path d="M100 134 L148 134 L156 174 L148 168 L144 184 L136 172 L128 188 L122 172 L114 184 L108 170 L98 178 Z" fill={`url(#${id('rag')})`} />
      <path d="M104 140 L112 166 M124 140 L124 170 M140 140 L136 166" stroke={`url(#${id('bone')})`} strokeWidth="4" strokeLinecap="round" opacity="0.85" />
      <path d="M98 178 L108 170 L114 184 L122 172 L128 188 L136 172 L144 184 L148 168 L156 174" stroke="#c23a3a" strokeOpacity="0.4" strokeWidth="1" fill="none" />

      {/* torso: cracked iron cuirass */}
      <path d="M100 80 C96 100 98 120 102 136 L148 136 C152 118 152 98 146 80 C132 74 114 74 100 80 Z" fill={`url(#${id('iron')})`} />
      <path d="M146 82 C151 100 151 118 147 134" stroke="#c23a3a" strokeOpacity="0.6" strokeWidth="1.3" fill="none" />
      {/* the wound — ribs and heart */}
      <path d="M112 92 L118 86 L128 90 L136 86 L138 98 L134 110 L136 120 L124 124 L114 118 L110 106 Z" fill="#14070a" />
      <ellipse cx="124" cy="104" rx="20" ry="18" fill={`url(#${id('heartGlow')})`} className="av-glow" />
      <g stroke={`url(#${id('bone')})`} strokeWidth="2.2" strokeLinecap="round" fill="none">
        <path d="M113 96 C118 100 130 100 136 95" />
        <path d="M112 106 C118 110 130 110 136 105" />
        <path d="M114 116 C119 119 129 119 134 115" />
      </g>
      <g className="av-glow">
        <path d="M124 112 C116 106 114 100 118 97 C121 95 123 97 124 99 C125 97 128 95 131 97 C134 100 132 106 124 112 Z" fill="#e0483e" filter={`url(#${id('glow')})`} />
        <path d="M124 112 C116 106 114 100 118 97 C121 95 123 97 124 99 C125 97 128 95 131 97 C134 100 132 106 124 112 Z" fill={`url(#${id('heart')})`} />
      </g>
      <path d="M112 92 L118 86 L128 90 L136 86 L138 98 L134 110 L136 120 L124 124 L114 118 L110 106 Z" fill="none" stroke="#c23a3a" strokeOpacity="0.7" strokeWidth="1" />
      <path d="M136 86 L144 80 M110 106 L102 112 M124 124 L122 134" stroke="#0a0709" strokeWidth="1.2" />

      {/* bone pauldrons */}
      <path d="M84 84 C88 72 100 68 110 72 L108 94 C100 96 90 94 84 90 Z" fill={`url(#${id('bone')})`} />
      <path d="M86 80 L92 86 M92 74 L98 84 M100 70 L104 82" stroke="#5f574e" strokeWidth="1.3" />
      <path d="M138 72 C148 66 160 70 164 82 L160 92 C152 96 142 94 138 92 Z" fill={`url(#${id('bone')})`} />
      <path d="M144 70 L146 60 L150 70 M154 70 L160 62 L159 74" fill="#d8cfbf" stroke="#5f574e" strokeWidth="0.8" />

      {/* rear arm gripping shaft low */}
      <path d="M88 90 C84 108 88 128 98 146 L108 142 C100 126 98 108 100 94 Z" fill="#1d1a20" />
      <g stroke="#6b6670" strokeWidth="1.6" fill="none">
        <ellipse cx="92" cy="114" rx="6" ry="2.5" transform="rotate(-20 92 114)" />
        <ellipse cx="94" cy="121" rx="6" ry="2.5" transform="rotate(-20 94 121)" />
        <ellipse cx="96" cy="128" rx="6" ry="2.5" transform="rotate(-20 96 128)" />
      </g>
      <path d="M98 144 C100 138 108 138 112 142 L110 152 C106 154 100 152 98 150 Z" fill={`url(#${id('bone')})`} />
      {/* dangling chain */}
      <path d="M100 152 C96 166 100 180 94 194" stroke="#6b6670" strokeWidth="1.6" strokeDasharray="3 1.6" fill="none" />

      {/* front arm gripping shaft high */}
      <path d="M150 84 C160 86 162 74 152 70 L146 64 L140 70 C144 76 146 80 150 84 Z" fill="#1d1a20" />
      <path d="M150 88 C158 90 164 82 160 74 L146 66 L140 76 Z" fill="#26222a" />
      <g stroke="#8a8590" strokeWidth="1.5" fill="none">
        <ellipse cx="152" cy="80" rx="6" ry="2.4" transform="rotate(30 152 80)" />
        <ellipse cx="148" cy="74" rx="6" ry="2.4" transform="rotate(30 148 74)" />
      </g>
      <path d="M140 66 C140 60 148 58 152 62 L152 70 C148 72 142 72 140 70 Z" fill={`url(#${id('bone')})`} />

      {/* jagged scythe blade */}
      <path
        d="M160 30 C184 16 214 28 226 62 C220 56 214 52 208 50 L210 56 L200 48 L198 54 L190 46 L186 52 L178 44 L170 44 C166 40 162 36 160 30 Z"
        fill={`url(#${id('steel')})`}
      />
      <path d="M160 30 C184 16 214 28 226 62" stroke="#f3e7cf" strokeOpacity="0.7" strokeWidth="1.1" fill="none" />
      <path d="M172 34 C190 30 206 38 216 52" stroke="#8e1f2a" strokeOpacity="0.6" strokeWidth="1.6" fill="none" />
      <rect x="156" y="24" width="10" height="12" rx="2" fill="#2a2630" stroke="#6b6670" strokeWidth="1" transform="rotate(27 161 30)" />

      {/* head: ragged hood + bone mask */}
      <path d="M104 66 C100 48 106 30 120 24 C136 20 148 30 150 46 C152 58 148 68 142 74 C130 78 114 76 104 66 Z" fill="#1a1519" />
      <path d="M120 24 C136 20 148 30 150 46" stroke="#c23a3a" strokeOpacity="0.4" strokeWidth="1.1" fill="none" />
      <path d="M124 40 C132 36 144 40 148 50 C150 58 146 66 140 70 C134 72 128 68 126 62 C122 56 120 46 124 40 Z" fill={`url(#${id('bone')})`} />
      <path d="M130 62 L132 68 M135 63 L136 70 M140 62 L140 68" stroke="#3a332c" strokeWidth="1.1" />
      <path d="M128 50 C132 48 138 48 142 50 L140 54 C136 53 132 54 129 55 Z" fill="#160608" />
      <g className="av-glow">
        <circle cx="136" cy="52" r="3" fill="#e0483e" filter={`url(#${id('glow')})`} />
        <circle cx="136" cy="52" r="1.3" fill="#ffd0c0" />
      </g>
      {/* bone crown spikes */}
      <path d="M110 34 C102 26 100 16 104 6 C106 16 112 22 118 27 Z" fill={`url(#${id('bone')})`} />
      <path d="M124 24 C124 16 127 9 132 4 C131 12 132 18 134 23 Z" fill={`url(#${id('bone')})`} />
      <path d="M140 27 C144 18 150 13 158 11 C153 17 150 24 148 31 Z" fill={`url(#${id('bone')})`} />

      <Motes
        glowId={id('glow')}
        color="#e0483e"
        points={[
          [166, 104, 1.2],
          [176, 140, 1],
          [70, 80, 1, 0.7],
          [184, 112, 0.8],
          [58, 140, 0.9, 0.6],
        ]}
      />
    </PortraitSvg>
  );
};
