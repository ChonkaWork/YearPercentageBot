import type { FC } from 'react';
import type { ArtProps } from '../../types';
import { useSvgId } from '../../useSvgId';
import { Aura, GlowFilter, GroundShadow, Motes, PortraitSvg } from './shared';

/* ------------------------------------------------------------------ */
/* THE CINDER COLOSSUS — basalt & magma golem with a white-hot core.   */
/* ------------------------------------------------------------------ */
export const CinderColossusPortrait: FC<ArtProps> = (art) => {
  const id = useSvgId();
  const crackPaths = [
    'M112 112 L96 98 L88 82 L76 76',
    'M112 112 L130 96 L140 84 L156 80',
    'M112 112 L98 128 L92 146 L80 156',
    'M112 112 L128 130 L134 150 L148 160',
    'M112 112 L112 136 L106 160',
    'M88 82 L84 66 M140 84 L150 68 M92 146 L100 162',
    'M46 110 L40 130 L48 148 M188 112 L196 132 L188 150',
    'M100 186 L104 206 M140 186 L136 210',
  ];
  return (
    <PortraitSvg art={art}>
      <defs>
        <linearGradient id={id('rock')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5a4a44" />
          <stop offset="0.35" stopColor="#2c2426" />
          <stop offset="1" stopColor="#0e0b0c" />
        </linearGradient>
        <linearGradient id={id('rockR')} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a3032" />
          <stop offset="1" stopColor="#0c0a0b" />
        </linearGradient>
        <linearGradient id={id('rockV')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3e3436" />
          <stop offset="1" stopColor="#120e0f" />
        </linearGradient>
        <radialGradient id={id('core')}>
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.18" stopColor="#fff2c0" />
          <stop offset="0.45" stopColor="#f0a040" />
          <stop offset="0.8" stopColor="#d0702a" stopOpacity="0.5" />
          <stop offset="1" stopColor="#d0702a" stopOpacity="0" />
        </radialGradient>
        <GlowFilter id={id('glow')} blur={2.4} />
        <GlowFilter id={id('soft')} blur={7} />
      </defs>

      <Aura id={id('aura')} color="#d0702a" cx={120} cy={110} rx={130} ry={130} opacity={0.3} />
      <GroundShadow id={id('ground')} cx={120} cy={230} rx={110} ry={9} />

      {/* legs (pillars) */}
      <path d="M84 168 L78 232 L116 232 L118 170 Z" fill={`url(#${id('rockV')})`} />
      <path d="M126 170 L128 232 L168 232 L160 168 Z" fill={`url(#${id('rockR')})`} />

      {/* torso */}
      <path
        d="M50 74 C70 56 96 50 120 50 C146 50 172 56 192 74 C198 110 186 150 166 182 L76 182 C56 150 44 110 50 74 Z"
        fill={`url(#${id('rock')})`}
      />
      {/* basalt column faceting */}
      <g stroke="#0a0708" strokeWidth="1.6" fill="none" opacity="0.8">
        <path d="M70 70 L66 120 L76 170 M96 56 L92 98 M150 56 L154 98 M172 70 L176 120 L166 170" />
        <path d="M66 120 L92 98 L112 112 L154 98 L176 120" />
      </g>
      <path d="M52 76 C70 58 96 52 120 52" stroke="#a08070" strokeOpacity="0.5" strokeWidth="1.6" fill="none" />

      {/* rear (right) arm */}
      <path d="M176 64 C206 70 226 100 226 140 C226 162 222 178 216 192 L184 190 C188 170 188 150 182 130 C178 116 172 100 168 88 Z" fill={`url(#${id('rockR')})`} />
      <path d="M180 196 C178 180 192 170 208 172 C226 174 236 188 234 204 C232 220 218 230 202 228 C188 226 180 214 180 196 Z" fill={`url(#${id('rockR')})`} />
      <path d="M184 200 L230 200" stroke="#f0a040" strokeOpacity="0.5" strokeWidth="1.6" />

      {/* boulder shoulders */}
      <path d="M150 56 C170 40 200 44 214 62 C222 76 216 92 202 98 C184 104 162 96 154 84 Z" fill={`url(#${id('rockR')})`} />
      <path d="M20 70 C30 46 64 38 86 52 C96 60 94 78 84 90 C70 104 40 104 26 94 C18 88 16 80 20 70 Z" fill={`url(#${id('rock')})`} />
      <path d="M22 70 C32 50 60 42 82 52" stroke="#c09080" strokeOpacity="0.45" strokeWidth="1.6" fill="none" />

      {/* front (left) arm reaching down to a cracked fist */}
      <path d="M40 92 C22 110 14 140 16 170 C17 182 20 190 22 196 L56 196 C54 176 54 156 60 138 C66 120 70 106 70 94 Z" fill={`url(#${id('rock')})`} />
      <path d="M20 150 C18 130 26 112 38 100" stroke="#f0a040" strokeOpacity="0.5" strokeWidth="1.4" fill="none" />
      <path d="M6 206 C4 186 20 174 38 174 C58 174 70 188 68 206 C66 222 52 232 36 232 C20 232 8 222 6 206 Z" fill={`url(#${id('rock')})`} />
      <path d="M10 200 C24 204 50 204 66 200" stroke="#f0a040" strokeOpacity="0.6" strokeWidth="1.6" fill="none" />

      {/* magma cracks */}
      <g className="av-glow">
        <g stroke="#f0a040" strokeWidth="3.6" fill="none" strokeLinejoin="round" filter={`url(#${id('glow')})`} opacity="0.85">
          {crackPaths.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
        <g stroke="#ffe2a0" strokeWidth="1.2" fill="none" strokeLinejoin="round">
          {crackPaths.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      </g>

      {/* white-hot core */}
      <g className="av-glow">
        <circle cx="112" cy="112" r="34" fill="#f0a040" opacity="0.55" filter={`url(#${id('soft')})`} />
        <circle cx="112" cy="112" r="26" fill={`url(#${id('core')})`} />
        <path d="M100 104 L112 92 L124 104 L120 122 L104 122 Z" fill="#ffffff" opacity="0.85" />
      </g>
      <path d="M96 96 L112 84 L128 96 L132 118 L112 132 L92 118 Z" fill="none" stroke="#1a0e0a" strokeWidth="2.4" />

      {/* head — small, sunk between the shoulders, faces left */}
      <path d="M90 50 C88 30 100 18 116 18 C132 18 140 30 138 48 C136 60 126 66 114 66 C100 66 92 60 90 50 Z" fill={`url(#${id('rock')})`} />
      <path d="M92 26 L86 10 L100 20 M112 18 L114 2 L122 18 M130 22 L142 8 L138 28" fill="#2c2426" stroke="#2c2426" strokeWidth="3" strokeLinejoin="round" />
      <path d="M92 44 C94 30 104 22 116 21" stroke="#c09080" strokeOpacity="0.5" strokeWidth="1.3" fill="none" />
      <path d="M94 40 L108 38 L108 44 L95 46 Z" fill="#1a0806" />
      <g className="av-glow">
        <ellipse cx="102" cy="41.5" rx="8" ry="4" fill="#f0a040" filter={`url(#${id('glow')})`} />
        <path d="M96 41 L107 40 L107 42.5 L96 43.5 Z" fill="#fff2c0" />
      </g>
      <path d="M100 54 L120 54" stroke="#f0a040" strokeOpacity="0.6" strokeWidth="1.6" />

      <Motes
        glowId={id('glow')}
        color="#f0a040"
        points={[
          [150, 20, 1.6],
          [168, 34, 1.1],
          [80, 14, 1.2],
          [200, 24, 1],
          [60, 30, 0.9],
          [130, 6, 1.1],
          [228, 60, 0.9, 0.7],
        ]}
      />
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* THE MURK MOTHER — bloated maternal horror rising from black murk.  */
/* ------------------------------------------------------------------ */
export const MurkMotherPortrait: FC<ArtProps> = (art) => {
  const id = useSvgId();
  const eyes: ReadonlyArray<readonly [number, number, number]> = [
    [56, 50, 5],
    [74, 42, 4],
    [50, 66, 3.4],
    [68, 60, 3.2],
    [86, 54, 2.6],
    [62, 76, 2.4],
    [80, 70, 2.2],
    [92, 40, 1.8],
  ];
  return (
    <PortraitSvg art={art}>
      <defs>
        <linearGradient id={id('flesh')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4a3a58" />
          <stop offset="0.4" stopColor="#241a2c" />
          <stop offset="1" stopColor="#0c0910" />
        </linearGradient>
        <linearGradient id={id('fleshR')} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2e2238" />
          <stop offset="1" stopColor="#0a080c" />
        </linearGradient>
        <radialGradient id={id('sac')} cx="0.4" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#e6f0a0" />
          <stop offset="0.35" stopColor="#9aa84a" />
          <stop offset="0.8" stopColor="#4a5a2a" />
          <stop offset="1" stopColor="#1a1e10" />
        </radialGradient>
        <radialGradient id={id('murk')} cx="0.5" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#1e1826" />
          <stop offset="1" stopColor="#040306" />
        </radialGradient>
        <radialGradient id={id('eye')}>
          <stop offset="0" stopColor="#f6ffd0" />
          <stop offset="0.5" stopColor="#b8c85a" />
          <stop offset="1" stopColor="#6b7a3a" />
        </radialGradient>
        <GlowFilter id={id('glow')} blur={2.2} />
        <GlowFilter id={id('soft')} blur={5} />
      </defs>

      <Aura id={id('aura')} color="#6a4c93" cx={130} cy={110} rx={120} ry={120} opacity={0.3} />
      <Aura id={id('aura2')} color="#9aa84a" cx={150} cy={160} rx={90} ry={60} opacity={0.16} />

      {/* murk pool */}
      <ellipse cx="124" cy="214" rx="118" ry="22" fill={`url(#${id('murk')})`} />
      <path d="M18 210 C50 204 90 206 120 202 C160 198 200 204 232 210" stroke="#6a4c93" strokeOpacity="0.45" strokeWidth="1.2" fill="none" />
      <ellipse cx="70" cy="216" rx="20" ry="3" fill="none" stroke="#9aa84a" strokeOpacity="0.25" strokeWidth="1" />
      <ellipse cx="190" cy="220" rx="16" ry="2.6" fill="none" stroke="#9aa84a" strokeOpacity="0.25" strokeWidth="1" />

      {/* hair-like tendrils trailing from the back of the head */}
      <g fill="none" strokeLinecap="round" className="av-drift">
        <path d="M96 40 C130 30 160 40 176 66" stroke="#140e1a" strokeWidth="6" />
        <path d="M90 34 C126 16 170 26 196 58" stroke="#1c1424" strokeWidth="5" />
        <path d="M90 34 C126 16 170 26 196 58" stroke="#8a70a8" strokeOpacity="0.35" strokeWidth="1" />
      </g>

      {/* rear arm (right) sinking its claws into the murk */}
      <path d="M180 76 C208 92 222 130 222 170 C222 186 220 196 218 204 L206 204 C206 180 204 150 194 124 C188 110 180 98 172 90 Z" fill={`url(#${id('fleshR')})`} />
      <g stroke="#1c1424" strokeWidth="3" strokeLinecap="round">
        <path d="M208 202 L200 214 M214 204 L212 216 M220 202 L226 214" />
      </g>

      {/* bloated lower body / brood belly */}
      <path
        d="M34 206 C26 166 44 126 82 112 C116 100 168 102 196 122 C220 140 224 180 214 208 Z"
        fill={`url(#${id('flesh')})`}
      />
      <path d="M36 196 C32 164 48 130 82 116" stroke="#9a80b0" strokeOpacity="0.45" strokeWidth="1.5" fill="none" />
      <path d="M100 116 C96 150 100 180 106 206 M150 110 C158 150 160 180 156 206" stroke="#0a070c" strokeOpacity="0.55" strokeWidth="2" fill="none" />

      {/* hunched upper torso rising from the mass */}
      <path d="M96 120 C92 90 104 56 136 46 C164 38 190 56 192 86 C194 106 186 122 174 132 C150 140 118 138 96 120 Z" fill={`url(#${id('flesh')})`} />
      <path d="M100 104 C100 80 114 58 138 50" stroke="#b8a0d0" strokeOpacity="0.4" strokeWidth="1.4" fill="none" />
      <g stroke="#0a070c" strokeOpacity="0.5" strokeWidth="1.8" fill="none">
        <path d="M128 70 C138 76 150 76 160 70" />
        <path d="M124 84 C136 90 152 90 164 84" />
        <path d="M124 98 C136 104 152 104 164 98" />
      </g>

      {/* translucent egg sacs on the belly, embryos visible */}
      <g className="av-glow">
        <ellipse cx="150" cy="166" rx="34" ry="26" fill="#9aa84a" opacity="0.28" filter={`url(#${id('soft')})`} />
        {([
          [138, 160, 14, 12],
          [164, 172, 12, 11],
          [150, 186, 10, 8],
          [180, 154, 9, 8],
          [122, 180, 8, 7],
        ] as const).map(([x, y, rx, ry], i) => (
          <g key={i}>
            <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={`url(#${id('sac')})`} opacity="0.62" />
            <path d={`M${x - rx * 0.35} ${y + ry * 0.1} C${x - rx * 0.2} ${y - ry * 0.45} ${x + rx * 0.35} ${y - ry * 0.35} ${x + rx * 0.2} ${y + ry * 0.25} C${x} ${y + ry * 0.45} ${x - rx * 0.3} ${y + ry * 0.4} ${x - rx * 0.35} ${y + ry * 0.1} Z`} fill="#1a1a0c" opacity="0.55" />
            <ellipse cx={x - rx * 0.4} cy={y - ry * 0.45} rx={rx * 0.22} ry={ry * 0.15} fill="#ffffff" opacity="0.5" />
          </g>
        ))}
      </g>

      {/* front arm (left) reaching down into the pool */}
      <path d="M108 74 C82 88 60 116 50 150 C44 170 42 188 42 204 L56 204 C58 186 62 168 72 148 C82 128 96 110 112 96 Z" fill={`url(#${id('flesh')})`} />
      <path d="M106 76 C82 90 62 116 52 148" stroke="#9a80b0" strokeOpacity="0.5" strokeWidth="1.2" fill="none" />
      <g stroke="#241a2c" strokeWidth="3" strokeLinecap="round">
        <path d="M44 202 L34 214 M50 204 L48 218 M56 202 L62 214" />
      </g>

      {/* long neck bowing forward to the left */}
      <path d="M128 58 C114 50 102 48 92 52 L86 76 C100 74 112 76 122 82 Z" fill={`url(#${id('flesh')})`} />

      {/* head with many eyes */}
      <path d="M36 66 C32 40 50 22 74 22 C96 22 108 38 104 58 C100 80 82 94 62 92 C48 90 38 80 36 66 Z" fill={`url(#${id('flesh')})`} />
      <path d="M38 60 C38 40 54 26 74 24" stroke="#b8a0d0" strokeOpacity="0.45" strokeWidth="1.3" fill="none" />
      {/* drooping mouth-tendrils */}
      <g stroke="#241a2c" strokeWidth="3.4" strokeLinecap="round" fill="none">
        <path d="M46 86 C42 102 46 114 40 128" />
        <path d="M58 92 C58 108 62 118 58 134" />
        <path d="M70 90 C74 104 72 112 76 124" />
        <path d="M82 84 C88 96 86 104 92 112" />
      </g>
      <g className="av-glow">
        {eyes.map(([x, y, r], i) => (
          <circle key={`g${i}`} cx={x} cy={y} r={r * 1.6} fill="#b8c85a" opacity="0.7" filter={`url(#${id('glow')})`} />
        ))}
        {eyes.map(([x, y, r], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={r} fill={`url(#${id('eye')})`} />
            <ellipse cx={x - r * 0.15} cy={y} rx={r * 0.25} ry={r * 0.7} fill="#0a0c04" />
          </g>
        ))}
      </g>

      {/* wet sheen */}
      <g fill="#ffffff">
        <ellipse cx="146" cy="56" rx="12" ry="3.4" opacity="0.18" transform="rotate(-18 146 56)" />
        <ellipse cx="60" cy="30" rx="10" ry="3" opacity="0.2" transform="rotate(-24 60 30)" />
        <ellipse cx="62" cy="132" rx="9" ry="2.6" opacity="0.14" transform="rotate(-50 62 132)" />
        <ellipse cx="200" cy="140" rx="3" ry="9" opacity="0.12" />
      </g>
      <path d="M192 86 C194 106 186 122 174 132" stroke="#9aa84a" strokeOpacity="0.35" strokeWidth="1.4" fill="none" />
      {/* murk sheeting off the body into the pool */}
      <path d="M70 206 C72 194 78 194 80 206 Z M126 208 C128 196 132 196 134 208 Z M188 206 C190 196 194 196 196 206 Z" fill="#0a080c" />

      <Motes
        glowId={id('glow')}
        color="#b8c85a"
        points={[
          [30, 120, 1.2],
          [210, 100, 1.1],
          [140, 60, 0.9, 0.7],
          [100, 30, 1],
          [228, 180, 1, 0.8],
        ]}
      />
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* MURKLING — minion spawn of the Murk Mother.                         */
/* ------------------------------------------------------------------ */
export const MurklingPortrait: FC<ArtProps> = (art) => {
  const id = useSvgId();
  const eyes: ReadonlyArray<readonly [number, number, number]> = [
    [100, 150, 4.4],
    [114, 142, 3.4],
    [96, 166, 2.8],
    [124, 156, 2.4],
    [110, 162, 2],
  ];
  return (
    <PortraitSvg art={art}>
      <defs>
        <radialGradient id={id('body')} cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#5a4a6a" />
          <stop offset="0.45" stopColor="#2a2032" />
          <stop offset="1" stopColor="#0a080c" />
        </radialGradient>
        <radialGradient id={id('eye')}>
          <stop offset="0" stopColor="#f6ffd0" />
          <stop offset="0.55" stopColor="#b8c85a" />
          <stop offset="1" stopColor="#6b7a3a" />
        </radialGradient>
        <GlowFilter id={id('glow')} blur={2} />
      </defs>

      <Aura id={id('aura')} color="#6a4c93" cx={120} cy={170} rx={70} ry={60} opacity={0.3} />
      <ellipse cx="122" cy="214" rx="56" ry="9" fill="#050407" />
      <path d="M70 212 C94 208 150 208 176 212" stroke="#6a4c93" strokeOpacity="0.4" strokeWidth="1" fill="none" />

      {/* tendrils */}
      <g fill="none" strokeLinecap="round">
        <path d="M86 196 C70 196 60 186 56 172" stroke="#1c1424" strokeWidth="5" />
        <path d="M150 198 C168 194 176 180 180 166" stroke="#1c1424" strokeWidth="5" />
        <path d="M140 132 C150 118 162 116 170 108" stroke="#1c1424" strokeWidth="4" />
        <path d="M86 196 C70 196 60 186 56 172 M150 198 C168 194 176 180 180 166" stroke="#9a80b0" strokeOpacity="0.4" strokeWidth="1" />
      </g>

      {/* glistening blob body */}
      <path
        d="M80 206 C70 180 74 146 96 128 C112 116 136 118 150 132 C166 148 168 182 160 206 C140 212 100 212 80 206 Z"
        fill={`url(#${id('body')})`}
      />
      <path d="M86 196 C80 172 86 148 102 134" stroke="#c0a8e0" strokeOpacity="0.55" strokeWidth="1.4" fill="none" />
      <ellipse cx="104" cy="134" rx="8" ry="4" fill="#ffffff" opacity="0.28" transform="rotate(-25 104 134)" />
      <ellipse cx="148" cy="176" rx="3" ry="6" fill="#ffffff" opacity="0.14" />

      <g className="av-glow">
        {eyes.map(([x, y, r], i) => (
          <circle key={`g${i}`} cx={x} cy={y} r={r * 1.6} fill="#b8c85a" opacity="0.7" filter={`url(#${id('glow')})`} />
        ))}
        {eyes.map(([x, y, r], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={r} fill={`url(#${id('eye')})`} />
            <ellipse cx={x - r * 0.2} cy={y} rx={r * 0.25} ry={r * 0.7} fill="#0a0c04" />
          </g>
        ))}
      </g>
      <path d="M92 184 C100 180 120 180 132 186 C126 196 104 198 92 184 Z" fill="#050407" />
      <path d="M98 185 L100 190 L103 184 L106 191 L110 184 L113 191 L117 184 L120 190 L124 185" stroke="#d8cfbf" strokeOpacity="0.7" strokeWidth="1" fill="none" />
      <path d="M86 206 C86 200 90 200 90 206 Z M150 206 C150 198 155 198 155 206 Z" fill="#2a2032" />
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* THE PALE SOVEREIGN — final boss. Crowned ash, cascading veil.       */
/* ------------------------------------------------------------------ */
export const PaleSovereignPortrait: FC<ArtProps> = (art) => {
  const id = useSvgId();
  const spikes = [
    'M120 6 L126 22 L114 22 Z',
    'M150 12 L148 30 L138 24 Z',
    'M172 30 L162 42 L156 34 Z',
    'M90 12 L102 24 L92 30 Z',
    'M68 30 L84 34 L78 42 Z',
    'M186 56 L170 58 L170 50 Z',
  ];
  return (
    <PortraitSvg art={art}>
      <defs>
        <linearGradient id={id('ash')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f4f0e8" />
          <stop offset="0.45" stopColor="#c8c2b8" />
          <stop offset="0.8" stopColor="#7a7480" />
          <stop offset="1" stopColor="#3a3640" />
        </linearGradient>
        <linearGradient id={id('ashV')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e8e2d8" />
          <stop offset="0.6" stopColor="#9a949c" />
          <stop offset="1" stopColor="#2a2630" />
        </linearGradient>
        <linearGradient id={id('veil')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.62" />
          <stop offset="0.5" stopColor="#d8e8e6" stopOpacity="0.3" />
          <stop offset="1" stopColor="#7fe0d4" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('crown')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6eccb" />
          <stop offset="0.6" stopColor="#bdb29a" />
          <stop offset="1" stopColor="#6b6670" />
        </linearGradient>
        <radialGradient id={id('void')} cx="0.5" cy="0.45" r="0.6">
          <stop offset="0" stopColor="#000000" />
          <stop offset="0.8" stopColor="#05060a" />
          <stop offset="1" stopColor="#1a1c26" />
        </radialGradient>
        <GlowFilter id={id('glow')} blur={2.4} />
        <GlowFilter id={id('halo')} blur={4} />
      </defs>

      <Aura id={id('aura')} color="#7fe0d4" cx={120} cy={70} rx={110} ry={90} opacity={0.16} />
      <Aura id={id('aura2')} color="#d8cfbf" cx={120} cy={140} rx={110} ry={120} opacity={0.14} />
      <GroundShadow id={id('ground')} cx={120} cy={230} rx={96} ry={8} />

      {/* broken crown halo */}
      <g className="av-glow">
        <circle cx="120" cy="56" r="46" fill="none" stroke="#e8f8f4" strokeWidth="6" strokeDasharray="60 10 34 16 70 8 40 51" filter={`url(#${id('halo')})`} opacity="0.5" />
        <circle cx="120" cy="56" r="46" fill="none" stroke={`url(#${id('crown')})`} strokeWidth="2.6" strokeDasharray="60 10 34 16 70 8 40 51" />
        {spikes.map((d, i) => (
          <path key={i} d={d} fill={`url(#${id('crown')})`} />
        ))}
      </g>

      {/* robe — long, flaring, crumbling at the right edge */}
      <path
        d="M98 84 C92 120 76 170 52 230 L190 230 L184 222 L192 214 L182 204 L188 194 L178 184 L182 172 L172 164 C168 156 164 148 160 140 L150 84 C134 78 114 78 98 84 Z"
        fill={`url(#${id('ash')})`}
      />
      <g stroke="#3a3640" strokeOpacity="0.45" strokeWidth="1.6" fill="none">
        <path d="M112 92 C108 140 100 190 92 230" />
        <path d="M128 92 C130 140 134 190 140 230" />
        <path d="M142 96 C150 140 160 190 170 230" />
      </g>
      <path d="M98 84 C92 120 76 170 52 230" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="1.4" fill="none" />

      {/* cascading veil */}
      <path
        className="av-drift"
        d="M120 26 C96 28 84 46 82 70 C78 110 70 160 58 214 C70 204 78 216 88 206 C96 216 104 206 108 196 L118 100 L132 100 C140 140 150 180 160 214 C168 204 178 214 186 202 C176 160 168 110 162 70 C158 44 144 28 120 26 Z"
        fill={`url(#${id('veil')})`}
      />
      <path d="M120 26 C96 28 84 46 82 70 C78 110 70 160 58 214" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="1" fill="none" />

      {/* long arm extended left, palm down */}
      <path d="M102 92 C86 104 70 118 54 128 L58 136 C76 128 94 116 108 104 Z" fill={`url(#${id('ashV')})`} />
      <path d="M54 126 C48 126 44 130 46 136 C50 138 56 136 58 134 Z" fill="#e8e2d8" />
      <g stroke="#e8e2d8" strokeLinecap="round" fill="none">
        <path d="M48 128 C38 128 30 132 22 140" strokeWidth="1.8" />
        <path d="M47 132 C38 136 32 142 26 152" strokeWidth="1.8" />
        <path d="M49 135 C44 142 40 150 38 160" strokeWidth="1.6" />
        <path d="M52 137 C50 146 50 154 52 162" strokeWidth="1.4" />
      </g>

      {/* other hand holding a cracked sceptre */}
      <path d="M150 96 C160 110 166 126 166 144 L156 146 C156 130 150 116 144 104 Z" fill={`url(#${id('ashV')})`} />
      <path d="M170 40 L160 220" stroke={`url(#${id('crown')})`} strokeWidth="3" />
      <path d="M165 120 L170 128 L164 134" stroke="#2a2630" strokeWidth="1" fill="none" />
      <g className="av-glow">
        <circle cx="171" cy="36" r="7" fill="#7fe0d4" opacity="0.6" filter={`url(#${id('glow')})`} />
        <path d="M171 26 L176 36 L171 46 L166 36 Z" fill="#dffbf6" />
      </g>
      <path d="M156 140 C158 136 166 136 168 140 L168 148 C164 150 158 150 156 146 Z" fill="#e8e2d8" />

      {/* hood and void face */}
      <path d="M100 76 C94 54 102 34 120 32 C138 32 146 54 140 76 C132 84 108 84 100 76 Z" fill={`url(#${id('ashV')})`} />
      <path d="M106 72 C102 56 108 42 120 42 C132 42 138 56 134 72 C128 78 112 78 106 72 Z" fill={`url(#${id('void')})`} />
      <g className="av-glow">
        <circle cx="113" cy="58" r="3.2" fill="#7fe0d4" filter={`url(#${id('glow')})`} />
        <circle cx="126" cy="58" r="2.8" fill="#7fe0d4" filter={`url(#${id('glow')})`} />
        <circle cx="113" cy="58" r="1.1" fill="#ffffff" />
        <circle cx="126" cy="58" r="1" fill="#ffffff" />
      </g>
      {/* crown band on the hood */}
      <path d="M100 44 L106 30 L112 40 L120 24 L128 40 L134 30 L140 44 C128 40 112 40 100 44 Z" fill={`url(#${id('crown')})`} />
      <path d="M128 40 L124 46" stroke="#3a3640" strokeWidth="1.2" />

      {/* ash drifting off to the right */}
      <Motes
        color="#d8d4cc"
        points={[
          [200, 190, 1.6],
          [208, 172, 1.2, 0.8],
          [214, 152, 1.4, 0.7],
          [222, 132, 1, 0.6],
          [198, 120, 1.1, 0.7],
          [228, 108, 0.9, 0.5],
          [186, 160, 1, 0.8],
          [212, 84, 0.8, 0.5],
          [36, 190, 1, 0.5],
        ]}
      />
      <Motes glowId={id('glow')} color="#7fe0d4" points={[[60, 60, 1], [190, 100, 1.1], [44, 100, 0.8]]} />
    </PortraitSvg>
  );
};
