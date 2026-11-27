import type { FC } from 'react';
import type { ArtProps } from '../../types';
import { useSvgId } from '../../useSvgId';
import { Embers, GlowFilter, GrainFilter, GroundShadow, PortraitSvg, RimGradient } from './shared';

/* ------------------------------------------------------------------ */
/* Veil Acolyte                                                        */
/* ------------------------------------------------------------------ */

const ACO_ROBE =
  'M124 24 C140 26 152 40 156 58 C162 80 166 100 170 130 C176 160 186 196 194 222 L184 218 L178 226 L168 219 L160 227 L150 220 L140 228 L130 220 L120 227 L110 219 L100 226 L90 218 L80 225 L72 220 C82 190 90 160 96 130 C98 112 96 96 98 82 C100 60 108 34 124 24 Z';
const ACO_MANTLE =
  'M100 80 C116 71 146 71 160 84 L164 112 L156 104 L150 115 L142 104 L134 117 L126 104 L118 115 L110 102 L102 111 Z';
const ACO_HOOD_OPEN = 'M102 50 C108 42 120 42 125 50 C129 62 125 80 116 88 C110 90 103 86 101 78 C99 68 99 58 102 50 Z';
const ACO_VEIL = 'M99 47 C107 42 122 42 129 51 L131 104 L125 112 L119 104 L113 114 L107 104 L101 110 Z';
const ACO_SLEEVE = 'M116 92 C102 100 88 112 76 124 L70 132 L83 140 C95 131 107 123 122 117 Z';

export const VeilAcolyte: FC<ArtProps> = (props) => {
  const id = useSvgId();
  return (
    <PortraitSvg {...props}>
      <defs>
        <linearGradient id={id('robe')} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#4a3566" />
          <stop offset="0.45" stopColor="#261b34" />
          <stop offset="1" stopColor="#0f0a15" />
        </linearGradient>
        <linearGradient id={id('mantle')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a2a4e" />
          <stop offset="1" stopColor="#150f1c" />
        </linearGradient>
        <radialGradient id={id('censerGlow')}>
          <stop offset="0" stopColor="#c8a0ff" stopOpacity="0.9" />
          <stop offset="0.4" stopColor="#8a5cc8" stopOpacity="0.45" />
          <stop offset="1" stopColor="#6a4c93" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('lightL')} cx="0" cy="0.75" r="0.8">
          <stop offset="0" stopColor="#8a5cc8" stopOpacity="0.4" />
          <stop offset="1" stopColor="#8a5cc8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('brass')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e8c87a" />
          <stop offset="0.5" stopColor="#8a6a30" />
          <stop offset="1" stopColor="#3a2a14" />
        </linearGradient>
        <RimGradient gid={id('rim')} color="#b89ae0" opacity={0.6} fade={0.4} />
        <GlowFilter fid={id('glow')} blur={2.2} />
        <GlowFilter fid={id('smoke')} blur={4.5} />
        <GrainFilter fid={id('grain')} freq={0.06} strength={0.4} seed={31} />
      </defs>
      <GroundShadow gid={id('shadow')} cx={132} rx={78} ry={7} />

      {/* incense smoke behind */}
      <g fill="none" strokeLinecap="round" filter={`url(#${id('smoke')})`}>
        <path d="M60 158 C48 140 62 124 50 106 C40 92 52 76 42 58 C36 46 44 34 40 20" stroke="#6a4c93" strokeWidth="14" opacity="0.35" />
        <path d="M62 158 C70 140 64 124 74 112 C82 100 76 84 84 72" stroke="#8a5cc8" strokeWidth="8" opacity="0.28" />
        <path d="M56 160 C36 150 30 132 18 120" stroke="#6a4c93" strokeWidth="10" opacity="0.25" />
      </g>

      <path d={ACO_ROBE} fill={`url(#${id('robe')})`} />
      <path d={ACO_ROBE} fill={`url(#${id('lightL')})`} />
      <path d={ACO_ROBE} filter={`url(#${id('grain')})`} />
      {/* folds */}
      <g fill="none" strokeLinecap="round">
        <path d="M120 120 C122 160 124 190 126 222" stroke="#0a0710" strokeWidth="3" opacity="0.6" />
        <path d="M144 118 C150 158 156 192 162 222" stroke="#0a0710" strokeWidth="3" opacity="0.55" />
        <path d="M104 126 C102 160 98 192 94 218" stroke="#0a0710" strokeWidth="2.4" opacity="0.5" />
        <path d="M124 120 C126 160 128 190 130 220" stroke="#7a5ca0" strokeWidth="1" opacity="0.45" />
        <path d="M148 118 C154 158 160 192 166 220" stroke="#7a5ca0" strokeWidth="1" opacity="0.4" />
      </g>
      {/* embroidered band */}
      <path d="M110 118 C106 152 100 186 94 222" fill="none" stroke="#8a6a30" strokeWidth="5" opacity="0.55" />
      <g fill="#c9a35b" opacity="0.75">
        {[128, 146, 164, 182, 200].map((y, i) => (
          <path key={y} d={`M${108.5 - i * 3.2} ${y - 3} L${111 - i * 3.2} ${y} L${108.5 - i * 3.2} ${y + 3} L${106 - i * 3.2} ${y} Z`} />
        ))}
      </g>
      {/* rope belt */}
      <path d="M97 128 C120 134 146 132 168 126" fill="none" stroke="#6a5a48" strokeWidth="2.6" />
      <path d="M150 131 L148 156 M154 130 L155 152" stroke="#6a5a48" strokeWidth="1.8" strokeLinecap="round" />
      <path d={ACO_ROBE} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="1.3" />

      {/* mantle */}
      <path d={ACO_MANTLE} fill={`url(#${id('mantle')})`} />
      <path d="M102 111 L110 102 L118 115 L126 104 L134 117 L142 104 L150 115 L156 104 L164 112" fill="none" stroke="#8a6a30" strokeWidth="1.2" opacity="0.8" />

      {/* hood */}
      <path d={ACO_HOOD_OPEN} fill="#050307" />
      <ellipse cx={108} cy={64} rx={4} ry={2.4} fill="#b48aff" opacity="0.85" filter={`url(#${id('glow')})`} />
      <ellipse cx={118} cy={64.5} rx={3.4} ry={2.2} fill="#b48aff" opacity="0.7" filter={`url(#${id('glow')})`} />
      <ellipse cx={108} cy={64} rx={1.6} ry={0.9} fill="#f0e4ff" />
      <ellipse cx={118} cy={64.5} rx={1.4} ry={0.8} fill="#f0e4ff" />
      {/* veil */}
      <path d={ACO_VEIL} fill="#d8cfbf" opacity="0.2" />
      <g stroke="#e8e0d0" strokeWidth="0.7" opacity="0.35" fill="none">
        <path d="M104 50 L103 106 M110 46 L110 110 M116 45 L117 108 M122 46 L124 108" />
      </g>
      <path d="M99 47 C107 42 122 42 129 51" fill="none" stroke="#c9a35b" strokeWidth="1.4" opacity="0.8" />

      {/* sleeve + hand */}
      <path d={ACO_SLEEVE} fill={`url(#${id('mantle')})`} />
      <path d="M70 132 L83 140" stroke="#8a6a30" strokeWidth="1.6" />
      <path d="M70 131 C65 133 63 138 66 141 L73 141 L78 137 Z" fill="#a89aa0" />

      {/* chain + censer */}
      <path d="M69 140 L62 160" stroke="#8a7448" strokeWidth="1.4" strokeDasharray="2 1.4" />
      <circle cx={60} cy={172} r={22} fill={`url(#${id('censerGlow')})`} />
      <path d="M52 162 C52 156 68 156 68 162 Z" fill={`url(#${id('brass')})`} />
      <circle cx={60} cy={172} r={10} fill={`url(#${id('brass')})`} />
      <path d="M50 172 L70 172" stroke="#3a2a14" strokeWidth="1" />
      <g fill="#e0c8ff">
        <circle cx={56} cy={168} r={1.6} />
        <circle cx={63} cy={167} r={1.6} />
        <circle cx={60} cy={177} r={1.6} />
        <circle cx={54} cy={176} r={1.2} />
        <circle cx={66} cy={176} r={1.2} />
      </g>
      <path d="M57 182 L63 182 L60 188 Z" fill="#8a6a30" />

      <Embers
        glowId={id('glow')}
        color="#a070e0"
        core="#f0e4ff"
        points={[
          [48, 140, 1],
          [36, 112, 0.8],
          [56, 92, 0.9],
          [30, 70, 0.7],
          [72, 120, 0.7],
        ]}
      />
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* Grave Caller                                                        */
/* ------------------------------------------------------------------ */

const CALLER_ROBE =
  'M100 68 C112 54 140 50 158 60 C176 72 182 96 182 124 C184 160 190 196 198 224 L186 220 L180 228 L168 221 L158 228 L146 220 L134 228 L122 221 L110 228 L100 220 L90 226 C96 196 104 166 108 140 C110 124 104 110 96 100 C90 90 92 76 100 68 Z';
const CALLER_HOOD = 'M82 86 C82 68 96 56 113 58 C126 60 133 73 130 88 C128 100 119 110 106 112 C95 112 85 104 82 94 Z';
const CALLER_FACE = 'M83 87 C85 78 94 74 102 78 C106 88 104 100 96 106 C90 106 85 100 83 92 Z';
const CALLER_ARM = 'M112 104 C102 112 92 118 84 124 L78 131 L90 136 C100 129 110 123 120 118 Z';

function SmallSkull({ x, y, s, glowId }: { x: number; y: number; s: number; glowId: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-8 0 C-8 -7 -4 -10 0 -10 C5 -10 8 -7 8 0 C8 3 6 5 4 6 L4 9 L-4 9 L-4 6 C-6 5 -8 3 -8 0 Z" fill="#d8cfbf" stroke="#4a4238" strokeWidth="0.6" />
      <ellipse cx={-3.2} cy={-0.5} rx={2.2} ry={2.4} fill="#0b0a0d" />
      <ellipse cx={3.2} cy={-0.5} rx={2.2} ry={2.4} fill="#0b0a0d" />
      <circle cx={-3.2} cy={-0.4} r={1.6} fill="#3fb6a8" filter={`url(#${glowId})`} />
      <circle cx={3.2} cy={-0.4} r={1.6} fill="#3fb6a8" filter={`url(#${glowId})`} />
      <path d="M-1 3 L0 1.5 L1 3 Z" fill="#0b0a0d" />
      <path d="M-3 7 L-3 9 M-1 7 L-1 9 M1 7 L1 9 M3 7 L3 9" stroke="#4a4238" strokeWidth="0.5" />
    </g>
  );
}

export const GraveCaller: FC<ArtProps> = (props) => {
  const id = useSvgId();
  return (
    <PortraitSvg {...props}>
      <defs>
        <linearGradient id={id('robe')} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#2a3a3a" />
          <stop offset="0.5" stopColor="#152222" />
          <stop offset="1" stopColor="#080d0e" />
        </linearGradient>
        <linearGradient id={id('wood')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5a4632" />
          <stop offset="0.5" stopColor="#3a2c1e" />
          <stop offset="1" stopColor="#150f0a" />
        </linearGradient>
        <radialGradient id={id('lantern')}>
          <stop offset="0" stopColor="#d8fff8" stopOpacity="0.95" />
          <stop offset="0.25" stopColor="#7fe0d4" stopOpacity="0.6" />
          <stop offset="0.6" stopColor="#3fb6a8" stopOpacity="0.18" />
          <stop offset="1" stopColor="#2a8f86" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('cast')} cx="0" cy="0.55" r="0.75">
          <stop offset="0" stopColor="#3fb6a8" stopOpacity="0.5" />
          <stop offset="1" stopColor="#3fb6a8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('iron')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6b6670" />
          <stop offset="1" stopColor="#1d1a20" />
        </linearGradient>
        <RimGradient gid={id('rim')} color="#7fe0d4" opacity={0.55} fade={0.4} x1="0" y1="0.4" x2="1" y2="0.6" />
        <GlowFilter fid={id('glow')} blur={2} />
        <GlowFilter fid={id('soft')} blur={6} />
        <GrainFilter fid={id('grain')} freq={0.06} strength={0.42} seed={17} />
      </defs>
      <GroundShadow gid={id('shadow')} cx={136} rx={80} ry={7} />
      <ellipse cx={80} cy={224} rx={46} ry={5} fill="#3fb6a8" opacity="0.18" filter={`url(#${id('soft')})`} />

      {/* staff */}
      <path d="M173 34 L180 34 L183 228 L176 228 Z" fill={`url(#${id('wood')})`} />
      <path d="M175 40 L177 226" stroke="#8a7050" strokeWidth="0.7" opacity="0.5" />
      <g stroke="#2a2018" strokeWidth="1.4">
        <path d="M172 60 L182 62 M173 64 L182 66" />
      </g>
      <SmallSkull x={170} y={30} s={1.05} glowId={id('glow')} />
      <SmallSkull x={186} y={40} s={0.95} glowId={id('glow')} />
      <SmallSkull x={175} y={50} s={0.9} glowId={id('glow')} />
      <path d="M164 38 C172 46 184 48 192 46 M166 52 C174 58 182 58 186 54" fill="none" stroke="#6a5a48" strokeWidth="1.2" />

      {/* robe */}
      <path d={CALLER_ROBE} fill={`url(#${id('robe')})`} />
      <path d={CALLER_ROBE} filter={`url(#${id('grain')})`} />
      <path d={CALLER_ROBE} fill={`url(#${id('cast')})`} />
      <g fill="none" strokeLinecap="round">
        <path d="M128 110 C132 150 136 190 140 222" stroke="#040607" strokeWidth="3" opacity="0.6" />
        <path d="M154 100 C160 140 166 184 172 222" stroke="#040607" strokeWidth="3" opacity="0.55" />
        <path d="M112 140 C110 170 106 200 102 222" stroke="#040607" strokeWidth="2.4" opacity="0.5" />
        <path d="M131 110 C135 150 139 190 143 220" stroke="#5a8a86" strokeWidth="0.9" opacity="0.4" />
      </g>
      {/* hunched back highlight */}
      <path d="M118 58 C142 52 166 64 176 86" fill="none" stroke="#5a8a86" strokeWidth="1.2" opacity="0.5" />
      <path d={CALLER_ROBE} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="1.3" />

      {/* bony fingers gripping the staff */}
      <g fill="none" strokeLinecap="round">
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M171 ${106 + i * 3.8} C175 ${104 + i * 3.8} 182 ${104.5 + i * 3.8} 186 ${107.5 + i * 3.8}`} stroke="#8a8280" strokeWidth="3" />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <path key={`k${i}`} d={`M172 ${105.4 + i * 3.8} C176 ${103.6 + i * 3.8} 181 ${104 + i * 3.8} 184 ${106 + i * 3.8}`} stroke="#c8c0bc" strokeWidth="0.9" opacity="0.7" />
        ))}
      </g>
      <path d="M186 102 C190 104 190 112 186 116" fill="none" stroke="#2a3a3a" strokeWidth="6" strokeLinecap="round" />

      {/* hood */}
      <path d={CALLER_HOOD} fill={`url(#${id('robe')})`} />
      <path d={CALLER_HOOD} filter={`url(#${id('grain')})`} />
      <path d={CALLER_HOOD} fill={`url(#${id('cast')})`} />
      <path d={CALLER_FACE} fill="#040506" />
      {/* gaunt face */}
      <path d="M87 82 C90 78 96 78 99 82 L100 96 C96 102 90 102 87 98 Z" fill="#5a6262" opacity="0.85" />
      <path d="M87 86 L81 96 L88 95 Z" fill="#7a8282" />
      <ellipse cx={90.5} cy={85.5} rx={3.4} ry={2} fill="#7fe0d4" opacity="0.9" filter={`url(#${id('glow')})`} />
      <ellipse cx={97.5} cy={86} rx={2.6} ry={1.7} fill="#7fe0d4" opacity="0.75" filter={`url(#${id('glow')})`} />
      <circle cx={90.5} cy={85.5} r={1} fill="#f0fffc" />
      <circle cx={97.5} cy={86} r={0.9} fill="#f0fffc" />
      {/* beard */}
      <path d="M86 98 L83 128 L89 116 L91 134 L95 114 L99 124 L101 103 Z" fill="#8a8a86" />
      <path d="M86 98 L83 128 L89 116 L91 134 L95 114 L99 124 L101 103 Z" fill="#3fb6a8" opacity="0.18" />

      {/* arm */}
      <path d={CALLER_ARM} fill={`url(#${id('robe')})`} />
      <path d={CALLER_ARM} fill={`url(#${id('cast')})`} />
      <path d="M79 130 C74 132 72 136 75 139 L82 139 L88 135 Z" fill="#9a9290" />

      {/* lantern */}
      <path d="M80 138 L75 148" stroke="#8a8a86" strokeWidth="1.2" strokeDasharray="2 1.2" />
      <circle cx={74} cy={162} r={44} fill={`url(#${id('lantern')})`} opacity="0.55" />
      <path d="M66 149 L82 149 L78 144 L70 144 Z" fill={`url(#${id('iron')})`} />
      <rect x={65} y={149} width={18} height={26} rx={2} fill="#7fe0d4" opacity="0.25" />
      <path d="M74 154 C78 159 79 166 74 172 C69 166 70 159 74 154 Z" fill="#7fe0d4" filter={`url(#${id('glow')})`} />
      <path d="M74 158 C76 161 76 166 74 169 C72 166 72 161 74 158 Z" fill="#f0fffc" />
      <g stroke="#2a2630" strokeWidth="1.6" fill="none">
        <rect x={65} y={149} width={18} height={26} rx={2} />
        <path d="M70 149 L70 175 M78 149 L78 175" />
      </g>
      <path d="M64 175 L84 175 L80 180 L68 180 Z" fill={`url(#${id('iron')})`} />

      <Embers
        glowId={id('glow')}
        color="#3fb6a8"
        core="#e0fffa"
        points={[
          [62, 140, 0.9],
          [86, 146, 0.8],
          [56, 124, 0.7],
          [90, 128, 0.6],
          [190, 26, 0.7],
          [160, 22, 0.6],
        ]}
      />
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* Pale Inquisitor                                                     */
/* ------------------------------------------------------------------ */

const INQ_ROBE =
  'M100 82 C112 74 140 74 152 82 C160 110 168 150 178 190 C182 206 186 216 189 226 L64 226 C69 214 75 200 80 186 C88 150 94 112 100 82 Z';
const INQ_MANTLE =
  'M95 84 C110 73 143 73 157 84 L161 113 L151 106 L143 117 L135 106 L127 117 L119 106 L111 117 L103 106 L93 113 Z';
const INQ_MITRE = 'M104 54 L108 16 L122 3 L136 16 L140 54 Z';
const INQ_COWL = 'M97 52 C99 44 107 40 116 40 L131 40 C139 44 145 52 145 62 L146 86 L95 86 Z';
const INQ_MASK = 'M96 59 C96 48 104 44 112 46 C121 48 125 58 123 70 C121 82 113 89 105 87 C99 85 94 77 96 67 Z';
const INQ_SLEEVE = 'M106 96 C94 104 84 114 78 124 L73 135 L86 139 C93 129 103 119 116 111 Z';

export const PaleInquisitor: FC<ArtProps> = (props) => {
  const id = useSvgId();
  return (
    <PortraitSvg {...props}>
      <defs>
        <linearGradient id={id('robe')} x1="0" y1="0" x2="0.5" y2="1">
          <stop offset="0" stopColor="#e6ddcc" />
          <stop offset="0.45" stopColor="#a89e8c" />
          <stop offset="1" stopColor="#3e3830" />
        </linearGradient>
        <linearGradient id={id('stole')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a82a30" />
          <stop offset="1" stopColor="#3a0c10" />
        </linearGradient>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f2d896" />
          <stop offset="0.5" stopColor="#c9a35b" />
          <stop offset="1" stopColor="#6a4e20" />
        </linearGradient>
        <linearGradient id={id('mask')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbf6ec" />
          <stop offset="1" stopColor="#a89e8c" />
        </linearGradient>
        <radialGradient id={id('fire')}>
          <stop offset="0" stopColor="#fff0c0" stopOpacity="0.95" />
          <stop offset="0.3" stopColor="#f0a040" stopOpacity="0.6" />
          <stop offset="1" stopColor="#d0702a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('warm')} cx="0" cy="0" r="0.9">
          <stop offset="0" stopColor="#f0a040" stopOpacity="0.4" />
          <stop offset="1" stopColor="#f0a040" stopOpacity="0" />
        </radialGradient>
        <GlowFilter fid={id('glow')} blur={2.2} />
        <GlowFilter fid={id('soft')} blur={5} />
        <GrainFilter fid={id('grain')} freq={0.06} strength={0.3} seed={41} />
      </defs>
      <GroundShadow gid={id('shadow')} cx={128} rx={76} ry={7} />

      {/* robe */}
      <path d={INQ_ROBE} fill={`url(#${id('robe')})`} />
      <path d={INQ_ROBE} fill={`url(#${id('warm')})`} />
      <path d={INQ_ROBE} filter={`url(#${id('grain')})`} />
      <g fill="none" strokeLinecap="round">
        <path d="M104 120 C98 160 90 196 84 224" stroke="#3e3830" strokeWidth="3" opacity="0.5" />
        <path d="M150 118 C158 160 166 196 172 224" stroke="#3e3830" strokeWidth="3" opacity="0.5" />
        <path d="M160 130 C166 166 174 200 180 224" stroke="#3e3830" strokeWidth="2" opacity="0.4" />
        <path d="M107 120 C101 160 93 196 87 222" stroke="#fffaf0" strokeWidth="0.9" opacity="0.5" />
      </g>
      {/* hem trim */}
      <path d="M66 220 L188 220" stroke={`url(#${id('gold')})`} strokeWidth="3" />
      {/* stole */}
      <path d="M116 86 L136 86 L141 226 L111 226 Z" fill={`url(#${id('stole')})`} />
      <path d="M116 86 L111 226 M136 86 L141 226" stroke={`url(#${id('gold')})`} strokeWidth="1.6" />
      <g fill="none" stroke="#e8c87a" strokeWidth="1.4" opacity="0.85">
        <circle cx={126} cy={170} r={7} />
        <path d="M126 160 L126 180 M116 170 L136 170" />
        <circle cx={126} cy={202} r={4} />
      </g>

      {/* mantle */}
      <path d={INQ_MANTLE} fill={`url(#${id('robe')})`} />
      <path d="M93 113 L103 106 L111 117 L119 106 L127 117 L135 106 L143 117 L151 106 L161 113" fill="none" stroke={`url(#${id('gold')})`} strokeWidth="1.8" />

      {/* cowl, mitre, mask */}
      <path d={INQ_COWL} fill="#cfc6b4" />
      <path d={INQ_COWL} fill="#3e3830" opacity="0.35" />
      <path d={INQ_MITRE} fill={`url(#${id('robe')})`} />
      <path d="M118 8 L126 8 L128 54 L116 54 Z" fill={`url(#${id('stole')})`} />
      <path d={INQ_MITRE} fill="none" stroke={`url(#${id('gold')})`} strokeWidth="1.8" />
      <path d="M104 50 L140 50" stroke={`url(#${id('gold')})`} strokeWidth="3" />
      <g fill="none" stroke="#e8c87a" strokeWidth="1.2">
        <circle cx={122} cy={30} r={5} />
        <path d="M122 22 L122 38 M114 30 L130 30" />
      </g>
      <path d={INQ_MASK} fill={`url(#${id('mask')})`} />
      <path d={INQ_MASK} fill={`url(#${id('warm')})`} />
      <path d={INQ_MASK} fill="none" stroke={`url(#${id('gold')})`} strokeWidth="1.2" />
      {/* eye slits */}
      <path d="M100 63 C103 61 107 61 109 63 C107 64.5 103 64.5 100 63 Z" fill="#140c0a" />
      <path d="M113 63 C115 61.5 119 61.5 120 63 C118 64.5 115 64.5 113 63 Z" fill="#140c0a" />
      <ellipse cx={104.5} cy={63} rx={2} ry={1} fill="#f0a040" filter={`url(#${id('glow')})`} />
      <ellipse cx={116.5} cy={63} rx={1.6} ry={0.9} fill="#f0a040" filter={`url(#${id('glow')})`} />
      {/* golden tear */}
      <path d="M104 66 C104 70 103 74 104 78 C105.5 76 106 72 104 66 Z" fill="#e8c87a" />
      <path d="M104 76 L108 80" stroke="#140c0a" strokeWidth="0.6" opacity="0.4" />

      {/* staff with burning brand */}
      <path d="M70 46 L76 46 L82 226 L76 226 Z" fill="#2a2630" />
      <path d="M72 48 L78 224" stroke="#6b6670" strokeWidth="0.7" opacity="0.6" />
      <g fill={`url(#${id('gold')})`}>
        <rect x={70.5} y={70} width={6.5} height={3} />
        <rect x={72.5} y={150} width={6.5} height={3} />
      </g>
      <circle cx={72} cy={30} r={30} fill={`url(#${id('fire')})`} opacity="0.6" />
      <g filter={`url(#${id('glow')})`} opacity="0.9">
        <circle cx={73} cy={36} r={10} fill="none" stroke="#f07a20" strokeWidth="4" />
        <path d="M73 26 L73 46 M63 36 L83 36" stroke="#f07a20" strokeWidth="4" />
      </g>
      <circle cx={73} cy={36} r={10} fill="none" stroke="#ffd27a" strokeWidth="2.2" />
      <path d="M73 26 L73 46 M63 36 L83 36" stroke="#ffd27a" strokeWidth="2" />
      <path d="M73 46 L73 50" stroke="#2a2630" strokeWidth="5" />
      {/* flames */}
      <g filter={`url(#${id('soft')})`} opacity="0.85">
        <path d="M62 30 C60 18 70 14 68 2 C78 10 84 18 82 30 Z" fill="#f07a20" />
      </g>
      <path d="M65 28 C64 19 71 15 70 6 C77 13 81 20 79 28 C76 24 74 24 72 29 C70 25 67 25 65 28 Z" fill="#f0a040" />
      <path d="M69 27 C69 21 72 18 72 13 C76 18 77 23 75 27 Z" fill="#fff0c0" />

      {/* sleeve and gauntlet */}
      <path d={INQ_SLEEVE} fill={`url(#${id('robe')})`} />
      <path d={INQ_SLEEVE} fill={`url(#${id('warm')})`} />
      <path d="M73 135 L86 139" stroke={`url(#${id('gold')})`} strokeWidth="2" />
      <path d="M71 124 C75 120 85 121 86 128 L86 136 C81 139 74 139 71 134 Z" fill={`url(#${id('gold')})`} />
      <g stroke="#6a4e20" strokeWidth="0.7">
        <path d="M72 128 L85 128 M72 131.5 L85 131.5" />
      </g>

      <Embers
        glowId={id('glow')}
        points={[
          [60, 12, 0.9],
          [86, 8, 0.8],
          [92, 24, 0.7],
          [54, 24, 0.7],
          [80, -2, 0.6],
        ]}
      />
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* Veil Stalker                                                        */
/* ------------------------------------------------------------------ */

const STALK_TORSO = 'M102 74 C112 66 130 67 136 76 C140 92 138 108 132 124 L118 129 C114 112 108 92 102 74 Z';
const STALK_HEAD = 'M84 36 C96 28 113 32 117 44 C119 54 113 63 104 65 Z';
const STALK_MASK = 'M73 52 C73 40 81 34 91 35 C100 37 104 46 102 56 C100 68 93 75 85 74 C77 73 73 64 73 52 Z';
const STALK_BLADE_HIGH = 'M151 60 C164 30 142 6 104 10 C132 18 146 34 145 60 Z';
const STALK_BLADE_LOW = 'M78 116 C56 120 34 140 24 170 C42 148 60 134 84 124 Z';
const STALK_VEIL =
  'M104 74 C94 92 90 122 94 154 L100 142 L104 160 L110 140 L116 154 L120 128 C116 110 112 90 110 76 Z';

export const VeilStalker: FC<ArtProps> = (props) => {
  const id = useSvgId();
  const limb = (d: string, w: number, color: string) => (
    <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
  );
  return (
    <PortraitSvg {...props}>
      <defs>
        <linearGradient id={id('body')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2a3a40" />
          <stop offset="0.5" stopColor="#12191c" />
          <stop offset="1" stopColor="#06090a" />
        </linearGradient>
        <linearGradient id={id('mask')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbf8f2" />
          <stop offset="0.6" stopColor="#cfc8bc" />
          <stop offset="1" stopColor="#7a746a" />
        </linearGradient>
        <linearGradient id={id('blade')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e0f4f0" />
          <stop offset="0.5" stopColor="#7a9a98" />
          <stop offset="1" stopColor="#1e2a2c" />
        </linearGradient>
        <linearGradient id={id('veil')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fe0d4" stopOpacity="0.4" />
          <stop offset="1" stopColor="#3fb6a8" stopOpacity="0.05" />
        </linearGradient>
        <RimGradient gid={id('rim')} color="#7fe0d4" opacity={0.8} fade={0.5} x1="0" y1="0" x2="1" y2="0.2" />
        <GlowFilter fid={id('glow')} blur={2} />
        <GlowFilter fid={id('soft')} blur={4} />
      </defs>
      <GroundShadow gid={id('shadow')} cx={128} rx={60} ry={6} />

      {/* far leg */}
      {limb('M130 126 L144 168 L158 196 L148 226', 6, '#0a0e10')}
      {limb('M148 226 L140 228', 3, '#0a0e10')}
      {/* far arm + high blade */}
      {limb('M130 78 L150 58 L150 50', 5, '#0e1416')}
      <path d={STALK_BLADE_HIGH} fill={`url(#${id('blade')})`} />
      <path d="M151 60 C164 30 142 6 104 10" fill="none" stroke="#7fe0d4" strokeWidth="2.6" opacity="0.6" filter={`url(#${id('glow')})`} />
      <path d="M151 60 C164 30 142 6 104 10" fill="none" stroke="#e0fffa" strokeWidth="0.9" />

      {/* near leg */}
      {limb('M120 126 L102 168 L126 198 L112 226', 7.5, `url(#${id('body')})`)}
      {limb('M112 226 L100 228 M112 226 L106 229', 3, '#12191c')}
      <path d="M120 126 L102 168 L126 198 L112 226" fill="none" stroke="#7fe0d4" strokeWidth="0.9" opacity="0.5" transform="translate(-2.4 -1)" />

      {/* torso */}
      <path d={STALK_TORSO} fill={`url(#${id('body')})`} />
      <g fill="none" stroke="#7fe0d4" strokeLinecap="round" opacity="0.65">
        <path d="M112 80 L118 94 L114 106 L120 118" strokeWidth="1" />
        <path d="M126 78 L128 92 L124 104" strokeWidth="0.8" />
      </g>
      <g fill="none" stroke="#06090a" strokeWidth="1.6" opacity="0.8">
        <path d="M110 92 C118 90 128 90 134 92 M112 102 C120 100 128 100 134 102 M114 112 C120 110 126 110 132 112" />
      </g>
      <path d={STALK_TORSO} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="1.3" />
      {/* tattered veil */}
      <path d={STALK_VEIL} fill={`url(#${id('veil')})`} />
      <g stroke="#bff4ec" strokeWidth="0.6" opacity="0.35" fill="none">
        <path d="M104 80 C100 104 98 128 100 150 M108 80 C106 104 106 128 108 148" />
      </g>

      {/* neck + head */}
      {limb('M104 64 L110 78', 5, '#12191c')}
      <path d={STALK_HEAD} fill={`url(#${id('body')})`} />
      <path d={STALK_HEAD} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="1.2" />
      <path d={STALK_MASK} fill={`url(#${id('mask')})`} />
      <path d={STALK_MASK} fill="none" stroke="#3a4448" strokeWidth="0.8" />
      {/* crack */}
      <path d="M92 36 L89 46 L93 52 L88 62 L90 70" fill="none" stroke="#3a4448" strokeWidth="0.9" />
      <path d="M93 52 L98 54" fill="none" stroke="#3a4448" strokeWidth="0.6" />
      {/* slit eyes */}
      <path d="M76 52 L86 50.5" stroke="#06090a" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M91 50 L98 49.5" stroke="#06090a" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M76 52 L86 50.5 M91 50 L98 49.5" stroke="#7fe0d4" strokeWidth="2.4" strokeLinecap="round" filter={`url(#${id('glow')})`} />
      <path d="M77 51.8 L85 50.6 M92 50 L97 49.6" stroke="#e0fffa" strokeWidth="0.9" strokeLinecap="round" />
      <path d="M80 62 C83 64 87 64 90 62" fill="none" stroke="#7a746a" strokeWidth="0.7" />

      {/* near arm + low blade */}
      {limb('M108 80 L90 104 L80 118', 5.5, `url(#${id('body')})`)}
      <path d="M108 80 L90 104 L80 118" fill="none" stroke="#7fe0d4" strokeWidth="0.8" opacity="0.55" transform="translate(-1.5 -2)" />
      <path d={STALK_BLADE_LOW} fill={`url(#${id('blade')})`} />
      <path d="M78 116 C56 120 34 140 24 170" fill="none" stroke="#7fe0d4" strokeWidth="2.6" opacity="0.6" filter={`url(#${id('glow')})`} />
      <path d="M78 116 C56 120 34 140 24 170" fill="none" stroke="#e0fffa" strokeWidth="0.9" />

      {/* motes */}
      <Embers
        glowId={id('glow')}
        color="#3fb6a8"
        core="#e0fffa"
        points={[
          [60, 40, 0.8],
          [140, 100, 0.7],
          [46, 96, 0.7],
          [164, 80, 0.6],
          [96, 190, 0.7],
        ]}
      />
    </PortraitSvg>
  );
};
