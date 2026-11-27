import type { FC } from 'react';
import type { ArtProps } from '../../types';
import { useSvgId } from '../../useSvgId';
import { Aura, GlowFilter, GroundShadow, Motes, PortraitSvg } from './shared';

/* ------------------------------------------------------------------ */
/* SER MORROW, THE FALLEN PALADIN — faces left.                        */
/* ------------------------------------------------------------------ */
export const FallenPaladinPortrait: FC<ArtProps> = (art) => {
  const id = useSvgId();
  return (
    <PortraitSvg art={art}>
      <defs>
        <linearGradient id={id('gold')} x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#1c160e" />
          <stop offset="0.45" stopColor="#4a3c22" />
          <stop offset="0.8" stopColor="#8a7340" />
          <stop offset="1" stopColor="#d8c07a" />
        </linearGradient>
        <linearGradient id={id('goldV')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7a6538" />
          <stop offset="1" stopColor="#241c10" />
        </linearGradient>
        <linearGradient id={id('trim')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e8d48a" />
          <stop offset="1" stopColor="#7a6a2a" />
        </linearGradient>
        <linearGradient id={id('banner')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7a1a24" />
          <stop offset="1" stopColor="#2a080c" />
        </linearGradient>
        <linearGradient id={id('blade')} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#5a5560" />
          <stop offset="0.5" stopColor="#e0dacb" />
          <stop offset="1" stopColor="#6b6670" />
        </linearGradient>
        <GlowFilter id={id('glow')} blur={2.2} />
        <GlowFilter id={id('halo')} blur={3.2} />
      </defs>

      <Aura id={id('aura')} color="#b8a24a" cx={118} cy={70} rx={80} ry={70} opacity={0.22} />
      <Aura id={id('aura2')} color="#8e1f2a" cx={124} cy={150} rx={100} ry={90} opacity={0.16} />
      <GroundShadow id={id('ground')} cx={120} rx={74} />

      {/* torn banner on the right */}
      <path d="M182 228 L178 18" stroke="#2a1d16" strokeWidth="4" />
      <path d="M160 22 L200 20" stroke="#6e5428" strokeWidth="3" />
      <circle cx="178" cy="16" r="4" fill={`url(#${id('trim')})`} />
      <path
        className="av-drift"
        d="M164 24 L200 22 L204 70 L198 64 L200 92 L192 82 L190 112 L182 98 L178 118 L172 92 L166 100 L168 70 Z"
        fill={`url(#${id('banner')})`}
      />
      <path d="M176 44 L188 44 M182 36 L182 60" stroke="#c9a35b" strokeOpacity="0.4" strokeWidth="2" />
      <path d="M174 52 L192 40" stroke="#1a0508" strokeWidth="2.5" />
      <circle cx="186" cy="74" r="3" fill="#0b0a0d" />

      {/* cracked halo */}
      <g className="av-glow">
        <circle
          cx="120"
          cy="46"
          r="32"
          fill="none"
          stroke="#c9b25a"
          strokeWidth="5"
          strokeDasharray="38 6 22 9 46 5 30 12"
          filter={`url(#${id('halo')})`}
          opacity="0.6"
        />
        <circle cx="120" cy="46" r="32" fill="none" stroke="#e8d48a" strokeWidth="2" strokeDasharray="38 6 22 9 46 5 30 12" />
      </g>

      {/* cloak */}
      <path d="M100 74 C86 100 82 150 80 212 L90 206 L96 220 L104 208 L112 218 L118 150 Z" fill="#241a1c" />
      <path d="M144 74 C158 100 164 150 166 212 L156 206 L150 220 L142 206 L134 216 L130 150 Z" fill="#1a1214" />

      {/* legs */}
      <path d="M104 156 L96 192 L90 222 L110 224 L114 194 L118 158 Z" fill={`url(#${id('gold')})`} />
      <path d="M128 156 L134 192 L134 222 L154 224 L150 190 L142 156 Z" fill={`url(#${id('goldV')})`} />
      <path d="M92 186 L102 178 L114 186 L110 196 L96 196 Z" fill="#8a7340" />
      <path d="M128 186 L140 178 L150 186 L146 196 L132 196 Z" fill="#5a4a28" />
      <path d="M84 229 C86 224 90 222 96 221 L112 221 L113 229 Z" fill="#2a2010" />
      <path d="M132 221 L154 221 L156 229 L131 229 Z" fill="#1c160e" />

      {/* crimson tabard with defaced sun */}
      <path d="M106 112 L140 112 L144 186 L136 178 L130 196 L124 180 L116 194 L110 178 L102 186 Z" fill={`url(#${id('banner')})`} />
      <circle cx="123" cy="140" r="9" fill="none" stroke="#c9a35b" strokeOpacity="0.55" strokeWidth="1.6" />
      <path d="M114 132 L132 150" stroke="#140406" strokeWidth="3" />

      {/* breastplate */}
      <path d="M98 76 C94 94 96 110 102 122 L144 122 C150 108 150 92 146 76 C132 70 112 70 98 76 Z" fill={`url(#${id('gold')})`} />
      <path d="M98 78 C94 96 96 110 101 120" stroke="#f0dc96" strokeOpacity="0.6" strokeWidth="1.4" fill="none" />
      <path d="M102 78 C114 73 132 73 144 78" stroke={`url(#${id('trim')})`} strokeWidth="2" fill="none" />
      <path d="M122 76 L122 120" stroke="#140f08" strokeOpacity="0.6" strokeWidth="1.2" />
      {/* corrosion streaks */}
      <path d="M130 84 C132 96 128 104 132 116 M110 90 C108 98 112 106 108 114" stroke="#3a4a2a" strokeOpacity="0.55" strokeWidth="2" fill="none" />

      {/* pauldrons */}
      <path d="M80 82 C84 68 98 64 108 70 L108 92 C98 96 88 94 80 90 Z" fill={`url(#${id('gold')})`} />
      <path d="M80 86 C90 84 100 84 108 86" stroke={`url(#${id('trim')})`} strokeWidth="1.5" fill="none" />
      <path d="M136 70 C146 64 160 68 164 82 L164 90 C156 94 146 96 136 92 Z" fill={`url(#${id('goldV')})`} />

      {/* helm (T-visor, faces left) */}
      <path d="M104 66 L140 66 L144 80 L100 80 Z" fill="#3a2f1c" />
      <path
        d="M100 58 C98 40 106 26 122 24 C136 24 144 36 143 52 L140 66 C128 72 110 70 100 58 Z"
        fill={`url(#${id('gold')})`}
      />
      <path d="M100 58 C98 42 104 30 114 26" stroke="#f0dc96" strokeOpacity="0.55" strokeWidth="1.4" fill="none" />
      <path d="M98 44 L120 44 L120 48 L112 48 L112 62 L108 62 L108 48 L98 48 Z" fill="#0b0708" />
      <g className="av-glow">
        <ellipse cx="106" cy="46" rx="7" ry="3" fill="#e0483e" filter={`url(#${id('glow')})`} />
        <path d="M100 45.5 L116 45.5 L116 46.8 L100 46.8 Z" fill="#ffb0a0" />
      </g>

      {/* arms and raised greatsword (guard toward the left) */}
      <path d="M86 90 C84 104 90 116 100 124 L110 118 C102 110 98 100 98 92 Z" fill={`url(#${id('gold')})`} />
      <path d="M140 92 C138 106 130 118 118 126 L110 118 C118 112 124 104 126 94 Z" fill={`url(#${id('goldV')})`} />
      <path d="M100 116 C104 112 114 112 118 118 L116 128 C110 130 102 128 100 124 Z" fill="#5a4a28" />
      <path d="M108 120 L46 30 L42 22 L50 26 L114 116 Z" fill={`url(#${id('blade')})`} />
      <path d="M110 118 L46 26" stroke="#3a3540" strokeOpacity="0.5" strokeWidth="1" />
      <path d="M96 128 L124 108" stroke={`url(#${id('trim')})`} strokeWidth="5" strokeLinecap="round" />
      <path d="M112 124 L122 138" stroke="#2a1d16" strokeWidth="4" />
      <circle cx="124" cy="141" r="4" fill={`url(#${id('trim')})`} />

      <Motes
        color="#e8d48a"
        glowId={id('glow')}
        points={[
          [70, 64, 1],
          [156, 40, 1.2],
          [60, 150, 0.9, 0.6],
          [150, 120, 0.8],
        ]}
      />
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* THE VEIL MATRON — faces left, hovering spectre with long fingers.   */
/* ------------------------------------------------------------------ */
export const VeilMatronPortrait: FC<ArtProps> = (art) => {
  const id = useSvgId();
  return (
    <PortraitSvg art={art}>
      <defs>
        <linearGradient id={id('gown')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a2a52" />
          <stop offset="0.55" stopColor="#2a4a5a" stopOpacity="0.92" />
          <stop offset="1" stopColor="#3fb6a8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('gownSide')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7fe0d4" stopOpacity="0.55" />
          <stop offset="0.25" stopColor="#4a3566" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('veil')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dff8f3" stopOpacity="0.7" />
          <stop offset="0.6" stopColor="#7fe0d4" stopOpacity="0.28" />
          <stop offset="1" stopColor="#6a4c93" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('skin')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e6f5f2" />
          <stop offset="1" stopColor="#7d8a96" />
        </linearGradient>
        <radialGradient id={id('wisp')}>
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#7fe0d4" />
          <stop offset="1" stopColor="#3fb6a8" stopOpacity="0" />
        </radialGradient>
        <GlowFilter id={id('glow')} blur={2.4} />
        <GlowFilter id={id('soft')} blur={5} />
      </defs>

      <Aura id={id('aura')} color="#6a4c93" cx={126} cy={110} rx={100} ry={115} opacity={0.26} />
      <Aura id={id('aura2')} color="#3fb6a8" cx={120} cy={60} rx={60} ry={60} opacity={0.18} />
      <GroundShadow id={id('ground')} cx={126} rx={50} ry={6} opacity={0.5} />

      {/* gown dissolving into wisps */}
      <path
        d="M114 96 C104 130 94 160 80 200 C90 196 96 208 104 200 C110 214 120 206 126 216 C132 204 142 212 148 200 C156 206 164 196 170 202 C160 170 150 130 140 96 Z"
        fill={`url(#${id('gown')})`}
      />
      <path d="M114 96 C104 130 94 160 80 200" stroke="#7fe0d4" strokeOpacity="0.55" strokeWidth="1.2" fill="none" />
      <g className="av-drift" stroke="#7fe0d4" strokeOpacity="0.45" strokeWidth="1.2" fill="none">
        <path d="M92 196 C86 206 92 214 84 222" />
        <path d="M112 206 C108 214 114 220 108 228" />
        <path d="M136 208 C140 216 134 222 140 230" />
        <path d="M160 200 C168 208 162 216 170 222" />
      </g>
      <path d="M124 100 C122 140 120 170 118 206 M134 100 C138 140 144 170 150 200" stroke="#0e0a14" strokeOpacity="0.5" strokeWidth="1.6" fill="none" />

      {/* torso, narrow waist */}
      <path d="M108 66 C104 80 108 92 114 100 L140 100 C146 90 148 78 144 66 C134 60 118 60 108 66 Z" fill="#2e2342" />
      <path d="M108 66 C104 80 108 92 114 100 L126 100 L126 62 C118 62 112 63 108 66 Z" fill={`url(#${id('gownSide')})`} />
      <path d="M112 100 L142 100" stroke="#c9a35b" strokeOpacity="0.5" strokeWidth="1.2" />

      {/* rear arm folded with a cradled wisp */}
      <path d="M142 70 C154 80 158 96 150 112 L140 110 C146 98 146 86 138 78 Z" fill="#251c36" />
      <g stroke={`url(#${id('skin')})`} strokeLinecap="round" fill="none">
        <path d="M146 110 C150 120 152 130 150 142" strokeWidth="2" />
        <path d="M144 112 C144 124 142 134 138 144" strokeWidth="1.8" />
        <path d="M148 108 C156 116 160 126 160 136" strokeWidth="1.6" />
      </g>
      <g className="av-glow">
        <circle cx="150" cy="152" r="10" fill="#7fe0d4" filter={`url(#${id('soft')})`} opacity="0.7" />
        <circle cx="150" cy="152" r="5.5" fill={`url(#${id('wisp')})`} />
      </g>

      {/* reaching arm with impossibly long fingers */}
      <path d="M110 70 C96 78 82 90 70 100 L74 108 C88 100 100 92 114 84 Z" fill="#2e2342" />
      <path d="M110 70 C96 78 82 90 70 100" stroke="#7fe0d4" strokeOpacity="0.5" strokeWidth="1" fill="none" />
      <path d="M68 98 C64 98 60 102 62 108 C66 110 72 108 74 104 Z" fill={`url(#${id('skin')})`} />
      <g stroke={`url(#${id('skin')})`} strokeLinecap="round" fill="none">
        <path d="M64 100 C50 92 38 90 22 94 C18 95 14 98 12 102" strokeWidth="2.2" />
        <path d="M63 103 C48 100 34 102 20 110 C16 112 13 116 12 120" strokeWidth="2.2" />
        <path d="M64 106 C50 108 38 114 28 124 C25 127 23 131 22 134" strokeWidth="2" />
        <path d="M66 108 C58 114 50 122 44 134 C43 136 42 139 42 142" strokeWidth="1.8" />
        <path d="M68 96 C60 88 52 82 42 80" strokeWidth="1.8" />
      </g>
      <g fill="#0b0a0d">
        <circle cx="38" cy="90.5" r="1.1" />
        <circle cx="36" cy="102" r="1.1" />
        <circle cx="38" cy="114" r="1.1" />
      </g>

      {/* head and veil */}
      <path d="M112 52 C110 38 116 26 128 24 C140 24 146 36 144 50 C142 60 136 66 128 66 C120 66 114 60 112 52 Z" fill="#1a1424" />
      <path
        className="av-drift"
        d="M128 14 C112 16 104 30 104 50 C104 74 98 100 90 132 C100 124 106 134 112 126 C116 132 122 124 124 118 L132 66 C142 82 146 104 150 124 C156 118 162 122 168 116 C158 94 152 68 152 44 C152 26 144 14 128 14 Z"
        fill={`url(#${id('veil')})`}
      />
      <path d="M128 14 C112 16 104 30 104 50 C104 74 98 100 90 132" stroke="#dff8f3" strokeOpacity="0.55" strokeWidth="1" fill="none" />
      {/* veiled face features showing through */}
      <path d="M112 42 C114 38 120 38 121 43 C121 49 116 52 113 50 C111 48 111 45 112 42 Z" fill="#0b0710" />
      <path d="M124 42 C126 38 131 39 131 44 C131 49 127 51 125 49 C123 47 123 45 124 42 Z" fill="#0b0710" opacity="0.85" />
      <g className="av-glow">
        <circle cx="116.5" cy="45" r="2.6" fill="#7fe0d4" filter={`url(#${id('glow')})`} />
        <circle cx="116.5" cy="45" r="1" fill="#ffffff" />
      </g>
      <path d="M115 56 C116 62 116 68 114 74" stroke="#0e0a14" strokeOpacity="0.55" strokeWidth="2" fill="none" />
      {/* veil circlet */}
      <path d="M106 30 C118 24 138 24 150 32" stroke="#c9a35b" strokeOpacity="0.7" strokeWidth="1.6" fill="none" />
      <circle cx="128" cy="26" r="2.5" fill="#7fe0d4" />

      <Motes
        glowId={id('glow')}
        color="#7fe0d4"
        points={[
          [70, 150, 1.4],
          [176, 160, 1.2],
          [186, 92, 1],
          [60, 60, 1.1],
          [150, 222, 1],
          [96, 222, 0.9],
        ]}
      />
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* VEIL WISP — minion, mournful flame-orb.                             */
/* ------------------------------------------------------------------ */
export const VeilWispPortrait: FC<ArtProps> = (art) => {
  const id = useSvgId();
  return (
    <PortraitSvg art={art}>
      <defs>
        <radialGradient id={id('core')} cx="0.45" cy="0.55" r="0.6">
          <stop offset="0" stopColor="#dffbf6" />
          <stop offset="0.35" stopColor="#7fd6cb" />
          <stop offset="0.75" stopColor="#2a7f7a" />
          <stop offset="1" stopColor="#1b3f4a" />
        </radialGradient>
        <linearGradient id={id('flame')} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#3fb6a8" />
          <stop offset="0.7" stopColor="#4a3566" stopOpacity="0.7" />
          <stop offset="1" stopColor="#6a4c93" stopOpacity="0" />
        </linearGradient>
        <GlowFilter id={id('glow')} blur={4} />
        <GlowFilter id={id('small')} blur={2} />
      </defs>

      <Aura id={id('aura')} color="#3fb6a8" cx={120} cy={150} rx={70} ry={74} opacity={0.26} />
      <GroundShadow id={id('ground')} cx={120} cy={226} rx={34} ry={5} opacity={0.45} />

      {/* outer ghost-flame */}
      <path
        className="av-drift"
        d="M120 204 C88 204 74 178 80 150 C84 130 96 118 98 98 C106 110 108 116 112 108 C114 92 118 78 116 58 C130 72 140 88 138 106 C144 100 148 92 148 84 C162 104 166 132 160 160 C156 186 142 204 120 204 Z"
        fill={`url(#${id('flame')})`}
      />
      <path
        className="av-glow"
        d="M120 198 C96 198 86 178 90 156 C94 138 104 130 106 114 C112 124 116 122 118 112 C122 120 130 128 132 140 C138 134 140 128 142 120 C150 136 154 154 150 170 C146 188 136 198 120 198 Z"
        fill="#3fb6a8"
        opacity="0.55"
        filter={`url(#${id('glow')})`}
      />
      <path
        d="M120 196 C98 196 90 178 93 160 C96 144 106 136 108 122 C113 130 117 128 119 120 C124 128 130 134 132 146 C137 140 139 134 140 128 C148 142 150 158 147 172 C143 188 134 196 120 196 Z"
        fill={`url(#${id('core')})`}
      />
      <path d="M96 166 C96 150 104 140 110 132" stroke="#e9fffb" strokeOpacity="0.55" strokeWidth="1.4" fill="none" />
      {/* hollow, wailing face looking left */}
      <path d="M100 152 C100 146 106 144 109 148 C110 156 106 166 102 166 C100 162 100 158 100 152 Z" fill="#0b2228" />
      <path d="M116 150 C117 144 123 143 125 148 C125 156 121 164 117 164 C115 160 115 156 116 150 Z" fill="#0b2228" />
      <path d="M104 174 C104 168 112 166 114 172 C116 180 112 192 108 192 C104 190 104 182 104 174 Z" fill="#0b2228" />
      <path d="M98 146 L110 142 M115 144 L127 145" stroke="#0b2228" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M103 166 C102 172 104 176 102 180" stroke="#0b2228" strokeOpacity="0.6" strokeWidth="1" fill="none" />
      {/* trailing sparks */}
      <Motes
        glowId={id('small')}
        color="#bff7ee"
        points={[
          [154, 182, 1.6],
          [166, 168, 1.1],
          [84, 186, 1.2],
          [146, 200, 0.9],
        ]}
      />
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* ASHEN BEHEMOTH — faces left; obsidian plates, magma veins.          */
/* ------------------------------------------------------------------ */
export const AshenBehemothPortrait: FC<ArtProps> = (art) => {
  const id = useSvgId();
  return (
    <PortraitSvg art={art}>
      <defs>
        <linearGradient id={id('obs')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5a5560" />
          <stop offset="0.25" stopColor="#242028" />
          <stop offset="1" stopColor="#0c0a0e" />
        </linearGradient>
        <linearGradient id={id('obsR')} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2c2830" />
          <stop offset="1" stopColor="#0a090c" />
        </linearGradient>
        <linearGradient id={id('hide')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a2a22" />
          <stop offset="1" stopColor="#120c0a" />
        </linearGradient>
        <radialGradient id={id('heat')}>
          <stop offset="0" stopColor="#ffe2a0" />
          <stop offset="0.4" stopColor="#f0a040" />
          <stop offset="1" stopColor="#d0702a" stopOpacity="0" />
        </radialGradient>
        <GlowFilter id={id('glow')} blur={2} />
      </defs>

      <Aura id={id('aura')} color="#d0702a" cx={120} cy={140} rx={115} ry={100} opacity={0.22} />
      <GroundShadow id={id('ground')} cx={120} rx={104} ry={9} />

      {/* stubby legs */}
      <path d="M90 170 L84 226 L116 228 L118 172 Z" fill={`url(#${id('hide')})`} />
      <path d="M132 172 L134 228 L166 226 L160 170 Z" fill={`url(#${id('hide')})`} />
      <path d="M80 229 L118 229 L118 220 L84 220 Z" fill="#0c0a0e" />
      <path d="M132 229 L170 229 L166 220 L134 220 Z" fill="#0c0a0e" />

      {/* hunched torso: hump rising behind a forward-thrust head */}
      <path
        d="M62 96 C64 60 96 30 138 30 C178 30 204 58 204 98 C204 130 192 160 176 182 L80 184 C70 160 62 128 62 96 Z"
        fill={`url(#${id('hide')})`}
      />
      {/* obsidian crust on the hump and shoulders */}
      <path d="M96 44 C112 32 134 28 152 32 L146 58 L122 66 L104 58 Z" fill={`url(#${id('obs')})`} />
      <path d="M156 34 C178 40 194 56 200 78 L176 86 L152 64 Z" fill={`url(#${id('obsR')})`} />
      <path d="M68 76 C74 60 84 50 96 46 L104 64 L84 84 Z" fill={`url(#${id('obs')})`} />
      <path d="M124 70 L150 66 L172 90 L160 116 L130 112 L118 90 Z" fill={`url(#${id('obs')})`} />
      <path d="M178 92 L202 86 C202 114 194 140 182 162 L164 130 Z" fill={`url(#${id('obsR')})`} />
      {/* scorched belly */}
      <path d="M92 120 C104 112 132 114 150 122 C156 140 152 162 146 180 L96 182 C90 164 88 140 92 120 Z" fill="#2a1a14" />
      <ellipse cx="120" cy="148" rx="26" ry="22" fill={`url(#${id('heat')})`} opacity="0.5" className="av-glow" />
      {/* jagged magma cracks */}
      <g className="av-glow">
        <g stroke="#f0a040" strokeWidth="3.2" fill="none" strokeLinejoin="round" filter={`url(#${id('glow')})`} opacity="0.8">
          <path d="M146 58 L140 72 L150 80 L144 96 L152 108" />
          <path d="M104 64 L112 78 L106 90" />
          <path d="M176 86 L172 100 L180 110 L176 124" />
          <path d="M112 128 L118 140 L112 152 L122 166 L118 180" />
          <path d="M118 140 L132 146 L138 160" />
        </g>
        <g stroke="#ffd27a" strokeWidth="1.1" fill="none" strokeLinejoin="round">
          <path d="M146 58 L140 72 L150 80 L144 96 L152 108" />
          <path d="M104 64 L112 78 L106 90" />
          <path d="M176 86 L172 100 L180 110 L176 124" />
          <path d="M112 128 L118 140 L112 152 L122 166 L118 180" />
          <path d="M118 140 L132 146 L138 160" />
        </g>
      </g>
      <path d="M96 44 C112 32 134 28 152 32" stroke="#9a94a0" strokeOpacity="0.55" strokeWidth="1.4" fill="none" />

      {/* rear arm (right) */}
      <path d="M182 72 C212 84 226 122 222 162 C221 176 218 186 216 194 L186 194 C188 172 186 150 178 128 C174 112 172 96 172 84 Z" fill={`url(#${id('hide')})`} />
      <path d="M190 78 C206 86 214 100 216 118 L196 120 C194 104 190 92 184 84 Z" fill={`url(#${id('obsR')})`} />
      <path d="M178 202 C176 186 188 176 204 176 C222 176 232 188 230 204 C228 220 216 228 200 228 C186 228 178 218 178 202 Z" fill={`url(#${id('obsR')})`} />
      <path d="M184 196 L228 196 M182 210 L226 210" stroke="#f0a040" strokeOpacity="0.4" strokeWidth="1.3" />

      {/* front arm (left) — massive, knuckles on the ground */}
      <path d="M96 82 C64 82 38 108 30 146 C26 166 26 182 28 194 L62 194 C60 172 64 150 74 132 C82 118 92 104 100 96 Z" fill={`url(#${id('hide')})`} />
      <path d="M90 84 C66 88 50 102 42 122 L62 126 C70 110 80 98 96 92 Z" fill={`url(#${id('obs')})`} />
      <path d="M40 126 C34 144 30 164 30 186" stroke="#f0a040" strokeOpacity="0.45" strokeWidth="1.4" fill="none" />
      <path d="M12 202 C10 184 24 174 42 174 C60 174 74 186 72 204 C70 220 56 230 40 230 C24 230 14 218 12 202 Z" fill={`url(#${id('obs')})`} />
      <path d="M16 210 C30 214 54 214 70 210" stroke="#f0a040" strokeOpacity="0.55" strokeWidth="1.5" fill="none" />
      <path d="M14 196 C16 184 26 176 40 176" stroke="#9a94a0" strokeOpacity="0.6" strokeWidth="1.2" fill="none" />

      {/* knuckles */}
      <g fill="#2c2830" stroke="#0a090c" strokeWidth="1">
        <path d="M16 194 C16 186 24 184 28 190 C28 196 22 200 16 194 Z" />
        <path d="M28 186 C30 178 40 178 42 186 C40 192 32 194 28 186 Z" />
        <path d="M44 184 C46 176 56 178 58 186 C56 192 48 192 44 184 Z" />
        <path d="M58 190 C62 184 70 188 70 194 C66 200 60 198 58 190 Z" />
      </g>
      <path d="M30 140 C34 120 46 104 62 94" stroke="#f0a040" strokeOpacity="0.5" strokeWidth="1.3" fill="none" />
      <path d="M64 96 C64 70 92 40 132 34" stroke="#d0702a" strokeOpacity="0.45" strokeWidth="1.4" fill="none" />
      {/* tiny head thrust forward, sunk below the hump */}
      <path d="M64 92 C60 78 70 66 84 66 C96 66 104 76 102 88 C100 100 92 106 82 106 C72 106 66 100 64 92 Z" fill="#1a1416" />
      <path d="M64 88 C66 76 74 70 84 69" stroke="#6b6670" strokeOpacity="0.55" strokeWidth="1.2" fill="none" />
      <g className="av-glow">
        <circle cx="72" cy="86" r="3" fill="#f0a040" filter={`url(#${id('glow')})`} />
        <circle cx="72" cy="86" r="1.4" fill="#fff0c8" />
        <circle cx="84" cy="87" r="2.4" fill="#f0a040" filter={`url(#${id('glow')})`} />
        <circle cx="84" cy="87" r="1.1" fill="#fff0c8" />
      </g>
      <path d="M68 96 L84 98" stroke="#d0702a" strokeWidth="1.4" />
      <path d="M70 70 L62 58 L76 66 M90 68 L96 56 L96 70" fill="#2c2830" stroke="#2c2830" strokeWidth="2" strokeLinejoin="round" />

      <Motes
        glowId={id('glow')}
        color="#f0a040"
        points={[
          [130, 22, 1.3],
          [160, 30, 1],
          [110, 16, 0.9],
          [190, 60, 1.1],
          [60, 40, 0.9, 0.7],
        ]}
      />
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* VEIL REVENANT — faces left; empty helm burning with soul-flame.     */
/* ------------------------------------------------------------------ */
export const VeilRevenantPortrait: FC<ArtProps> = (art) => {
  const id = useSvgId();
  return (
    <PortraitSvg art={art}>
      <defs>
        <linearGradient id={id('iron')} x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#0f0e12" />
          <stop offset="0.5" stopColor="#2a2a32" />
          <stop offset="0.85" stopColor="#4a5058" />
          <stop offset="1" stopColor="#6fb8b0" />
        </linearGradient>
        <linearGradient id={id('ironV')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a3e46" />
          <stop offset="1" stopColor="#101014" />
        </linearGradient>
        <linearGradient id={id('cloak')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1e2a30" />
          <stop offset="1" stopColor="#0a0c0e" />
        </linearGradient>
        <linearGradient id={id('soul')} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.3" stopColor="#7fe0d4" />
          <stop offset="0.8" stopColor="#2a8f86" stopOpacity="0.6" />
          <stop offset="1" stopColor="#2a8f86" stopOpacity="0" />
        </linearGradient>
        <GlowFilter id={id('glow')} blur={2.6} />
        <GlowFilter id={id('soft')} blur={5} />
      </defs>

      <Aura id={id('aura')} color="#2a8f86" cx={120} cy={90} rx={100} ry={110} opacity={0.24} />
      <GroundShadow id={id('ground')} cx={122} rx={76} />

      {/* tattered cloak */}
      <path
        d="M98 66 C78 90 66 150 56 216 L66 208 L70 224 L80 210 L88 226 L96 212 L106 222 L110 150 Z"
        fill={`url(#${id('cloak')})`}
      />
      <path
        d="M146 66 C166 90 178 150 186 214 L176 206 L172 222 L164 208 L156 224 L148 210 L140 220 L136 150 Z"
        fill={`url(#${id('cloak')})`}
      />
      <path d="M56 216 L66 208 L70 224 L80 210 L88 226" stroke="#3fb6a8" strokeOpacity="0.35" strokeWidth="1" fill="none" />

      {/* legs */}
      <path d="M104 152 L96 192 L92 222 L112 224 L116 192 L118 154 Z" fill={`url(#${id('iron')})`} />
      <path d="M128 152 L134 192 L134 222 L154 224 L148 190 L142 152 Z" fill={`url(#${id('ironV')})`} />
      <path d="M86 229 C88 224 92 222 98 221 L114 221 L114 229 Z" fill="#14151a" />
      <path d="M132 221 L154 221 L158 229 L131 229 Z" fill="#101014" />

      {/* chain belt and hanging chains */}
      <g stroke="#7d848c" strokeWidth="1.8" fill="none">
        <path d="M100 136 C116 142 132 142 148 136" strokeDasharray="3.5 1.8" />
        <path d="M110 140 C108 160 112 176 106 196" strokeDasharray="3 1.6" />
        <path d="M140 140 C144 158 140 170 146 186" strokeDasharray="3 1.6" />
      </g>
      <path d="M102 140 L146 140 L150 162 L98 162 Z" fill={`url(#${id('ironV')})`} />
      <path d="M100 150 L148 150" stroke="#0a0a0d" strokeWidth="1.4" />

      {/* cuirass */}
      <path d="M98 74 C94 94 96 116 102 138 L146 138 C152 116 152 94 148 74 C134 68 112 68 98 74 Z" fill={`url(#${id('iron')})`} />
      <path d="M98 76 C94 96 96 116 101 136" stroke="#7fe0d4" strokeOpacity="0.55" strokeWidth="1.3" fill="none" />
      <path d="M110 84 L136 84 L130 110 L123 120 L116 110 Z" fill="none" stroke="#3fb6a8" strokeOpacity="0.4" strokeWidth="1.2" />
      <path d="M123 92 L123 112" stroke="#3fb6a8" strokeOpacity="0.4" strokeWidth="1.2" />

      {/* spiked pauldrons */}
      <path d="M78 80 C82 66 96 62 106 68 L106 92 C96 96 86 94 78 88 Z" fill={`url(#${id('iron')})`} />
      <path d="M84 70 L76 56 L92 66 M96 64 L94 50 L102 64" fill="#3a3e46" stroke="#3a3e46" strokeWidth="2" strokeLinejoin="round" />
      <path d="M140 68 C150 62 164 66 168 80 L168 88 C160 94 150 96 140 92 Z" fill={`url(#${id('ironV')})`} />
      <path d="M156 66 L166 52 L162 70" fill="#2a2e34" stroke="#2a2e34" strokeWidth="2" />

      {/* rear arm */}
      <path d="M150 88 C158 104 160 122 154 140 L144 138 C148 122 146 106 140 94 Z" fill={`url(#${id('ironV')})`} />
      <path d="M144 138 C146 132 156 132 158 138 L156 148 C152 150 146 150 144 146 Z" fill="#2a2e34" />
      <path d="M152 148 C156 166 150 180 156 198" stroke="#7d848c" strokeWidth="1.8" strokeDasharray="3 1.6" fill="none" />

      {/* front arm swinging a chained flail to the left */}
      <path d="M96 86 C86 98 78 110 70 120 L78 128 C88 118 98 106 106 94 Z" fill={`url(#${id('iron')})`} />
      <path d="M66 118 C64 112 72 108 78 112 L82 122 C80 128 72 130 68 126 Z" fill="#3a3e46" />
      <path d="M70 124 L54 128" stroke="#2a1d16" strokeWidth="4" strokeLinecap="round" />
      <path d="M54 128 C46 140 40 152 38 166" stroke="#7d848c" strokeWidth="2" strokeDasharray="3.5 1.8" fill="none" />
      <circle cx="36" cy="176" r="11" fill={`url(#${id('ironV')})`} />
      <path d="M36 162 L36 158 M24 176 L20 176 M48 176 L52 176 M27 167 L24 164 M45 167 L48 164 M27 185 L24 188 M45 185 L48 188 M36 190 L36 194" stroke="#5a6068" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M28 170 C30 166 34 164 38 165" stroke="#7fe0d4" strokeOpacity="0.55" strokeWidth="1" fill="none" />

      {/* empty helm with soul-flame */}
      <g className="av-glow">
        <path
          d="M108 50 C102 34 110 20 116 6 C118 18 124 22 126 14 C130 22 136 26 136 38 C140 32 142 28 142 22 C148 34 146 48 138 56 Z"
          fill={`url(#${id('soul')})`}
          className="av-drift"
        />
        <ellipse cx="122" cy="52" rx="16" ry="14" fill="#3fb6a8" opacity="0.55" filter={`url(#${id('soft')})`} />
      </g>
      <path d="M104 64 L142 64 L146 78 L100 78 Z" fill={`url(#${id('ironV')})`} />
      <path
        d="M102 66 C98 52 102 40 112 36 L136 36 C144 40 148 52 144 66 C132 72 114 72 102 66 Z"
        fill={`url(#${id('iron')})`}
      />
      {/* the open (empty) face */}
      <path d="M104 50 C106 44 116 42 124 44 L126 64 C118 66 108 64 104 60 Z" fill="#050607" />
      <g className="av-glow">
        <ellipse cx="114" cy="54" rx="7" ry="8" fill="#7fe0d4" opacity="0.7" filter={`url(#${id('glow')})`} />
        <path d="M110 60 C108 54 112 48 116 46 C116 52 120 54 118 60 Z" fill="#e9fffb" />
      </g>
      <path d="M102 66 C98 52 102 40 112 36" stroke="#7fe0d4" strokeOpacity="0.5" strokeWidth="1.2" fill="none" />

      <Motes
        glowId={id('glow')}
        color="#7fe0d4"
        points={[
          [100, 20, 1.2],
          [146, 12, 1],
          [128, 4, 0.9],
          [170, 40, 1.1],
          [80, 46, 0.9],
        ]}
      />
    </PortraitSvg>
  );
};
