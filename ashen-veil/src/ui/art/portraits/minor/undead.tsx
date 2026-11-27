import type { FC } from 'react';
import type { ArtProps } from '../../types';
import { useSvgId } from '../../useSvgId';
import { Embers, GlowFilter, GrainFilter, GroundShadow, PortraitSvg, RimGradient } from './shared';

/* ------------------------------------------------------------------ */
/* Hollow Sentinel                                                     */
/* ------------------------------------------------------------------ */

const SENT_SHIELD = 'M40 98 Q42 70 79 56 Q116 70 118 98 L118 184 Q114 207 79 224 Q44 207 40 184 Z';
const SENT_SHIELD_INNER = 'M48 100 Q50 77 79 65 Q108 77 110 100 L110 182 Q106 200 79 214 Q52 200 48 182 Z';
const SENT_HELM = 'M110 70 L110 38 C110 24 121 13 133 13 C145 13 156 24 156 38 L156 70 C146 75 118 75 110 70 Z';
const SENT_TORSO = 'M112 76 C128 68 162 68 178 78 L182 134 C162 142 128 142 110 136 Z';
const SENT_PAULDRON = 'M150 70 C166 59 194 63 203 79 C206 94 197 104 186 106 C178 96 166 90 150 90 Z';
const SENT_PAULDRON2 = 'M160 88 C174 85 191 92 195 106 C189 113 180 113 172 108 Z';
const SENT_CLOAK =
  'M146 72 C172 78 198 98 206 132 C212 162 207 192 214 224 L202 216 L196 227 L186 214 L178 225 L170 140 Z';
const SENT_FAULDS = 'M106 134 L182 134 L188 162 L102 162 Z';
const SENT_LEG_NEAR = 'M134 158 L160 158 L162 196 L158 217 L168 221 L170 228 L130 228 L136 218 L134 196 Z';
const SENT_LEG_FAR = 'M108 158 L132 158 L130 196 L126 219 L132 228 L100 228 L106 218 L106 196 Z';

export const HollowSentinel: FC<ArtProps> = (props) => {
  const id = useSvgId();
  const steel = `url(#${id('steel')})`;
  return (
    <PortraitSvg {...props}>
      <defs>
        <linearGradient id={id('steel')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8e8894" />
          <stop offset="0.35" stopColor="#4a4450" />
          <stop offset="1" stopColor="#141217" />
        </linearGradient>
        <linearGradient id={id('steelDark')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4a4450" />
          <stop offset="1" stopColor="#0e0c10" />
        </linearGradient>
        <linearGradient id={id('shield')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4c4652" />
          <stop offset="0.5" stopColor="#2a2630" />
          <stop offset="1" stopColor="#121014" />
        </linearGradient>
        <linearGradient id={id('cloak')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2c2434" />
          <stop offset="1" stopColor="#0e0b12" />
        </linearGradient>
        <radialGradient id={id('soul')}>
          <stop offset="0" stopColor="#7fe0d4" stopOpacity="0.9" />
          <stop offset="0.4" stopColor="#3fb6a8" stopOpacity="0.45" />
          <stop offset="1" stopColor="#2a8f86" stopOpacity="0" />
        </radialGradient>
        <RimGradient gid={id('rim')} color="#d8cfbf" opacity={0.55} fade={0.35} x2="1" y2="1" />
        <GlowFilter fid={id('glow')} blur={2.4} />
        <GrainFilter fid={id('grain')} freq={0.06} strength={0.24} seed={21} />
      </defs>
      <GroundShadow gid={id('shadow')} cx={124} rx={88} ry={8} />

      {/* tattered cloak behind */}
      <path d={SENT_CLOAK} fill={`url(#${id('cloak')})`} />
      <path d={SENT_CLOAK} filter={`url(#${id('grain')})`} />

      {/* far leg, near leg */}
      <path d={SENT_LEG_FAR} fill={`url(#${id('steelDark')})`} />
      <path d={SENT_LEG_NEAR} fill={steel} />
      <path d="M140 160 L142 196 L139 218" fill="none" stroke="#b8b0a8" strokeWidth="1" opacity="0.45" />
      <ellipse cx={147} cy={194} rx={11} ry={7} fill={steel} stroke="#0e0c10" strokeWidth="1" />
      <ellipse cx={147} cy={194} rx={10} ry={9} fill={`url(#${id('soul')})`} opacity="0.35" />
      <path d="M130 228 L170 228 L168 221 L136 219 Z" fill="#1c1a20" />

      {/* faulds */}
      <path d={SENT_FAULDS} fill={steel} />
      <g stroke="#0e0c10" strokeWidth="1.4" opacity="0.8">
        <path d="M105 141 L184 141" />
        <path d="M104 148 L185 148" />
        <path d="M103 155 L187 155" />
      </g>
      <ellipse cx={146} cy={164} rx={30} ry={4} fill={`url(#${id('soul')})`} opacity="0.55" />

      {/* torso */}
      <path d={SENT_TORSO} fill={steel} />
      <path d={SENT_TORSO} filter={`url(#${id('grain')})`} />
      <path d="M150 74 C152 96 152 118 148 138" fill="none" stroke="#c8c0b8" strokeWidth="1.2" opacity="0.5" />
      <path d="M156 74 C158 96 158 118 154 138" fill="none" stroke="#0e0c10" strokeWidth="1.4" opacity="0.6" />
      <g fill="none" stroke="#0e0c10" strokeWidth="0.9" opacity="0.55">
        <path d="M164 80 C168 100 168 118 166 134" />
        <path d="M172 82 C175 100 175 118 174 132" />
      </g>

      {/* right arm with sword resting point-down */}
      <path d="M182 102 L199 104 L199 140 L181 140 Z" fill={steel} />
      <ellipse cx={190} cy={142} rx={10} ry={7} fill={steel} stroke="#0e0c10" strokeWidth="0.8" />
      <circle cx={190} cy={142} r={8} fill={`url(#${id('soul')})`} opacity="0.4" />
      <path d="M181 146 L199 146 L195 168 L183 168 Z" fill={steel} />
      <path d="M182 190 L194 190 L192 221 L188 230 L184 221 Z" fill="#6b6670" />
      <path d="M188 190 L188 228" stroke="#b8b0a8" strokeWidth="0.8" opacity="0.7" />
      <path d="M169 184 C176 186 200 186 207 184 L205 190 L171 190 Z" fill="#5a4a38" stroke="#2a2018" strokeWidth="0.6" />
      <rect x={185.5} y={158} width={5} height={27} fill="#2a2018" />
      <circle cx={188} cy={157} r={4} fill="#8a7448" />
      <path d="M180 166 L199 166 L199 182 L180 182 Z" fill={`url(#${id('steelDark')})`} />
      <g stroke="#8e8894" strokeWidth="0.7" opacity="0.6">
        <path d="M181 170 L198 170 M181 174 L198 174 M181 178 L198 178" />
      </g>

      {/* pauldron */}
      <path d={SENT_PAULDRON} fill={steel} />
      <path d={SENT_PAULDRON2} fill={`url(#${id('steelDark')})`} />
      <path d={SENT_PAULDRON} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="1.4" />
      <circle cx={174} cy={78} r={1.6} fill="#c9a35b" />
      <circle cx={190} cy={84} r={1.6} fill="#c9a35b" />

      {/* gorget & neck void */}
      <ellipse cx={133} cy={71} rx={22} ry={5} fill={`url(#${id('soul')})`} />
      <path d="M113 68 L153 68 L157 79 L109 79 Z" fill={`url(#${id('steelDark')})`} />

      {/* helm */}
      <path d={SENT_HELM} fill={steel} />
      <path d={SENT_HELM} filter={`url(#${id('grain')})`} />
      <path d="M126 14 C124 30 124 52 126 72" fill="none" stroke="#d8cfbf" strokeWidth="1.2" opacity="0.55" />
      <path d="M131 14 C129 30 129 52 131 72" fill="none" stroke="#0e0c10" strokeWidth="1.3" opacity="0.6" />
      <path d="M128 13 L131 1 L134 13 Z" fill="#6b6670" />
      {/* visor slit glow */}
      <rect x={106} y={33} width={46} height={18} fill={`url(#${id('soul')})`} />
      <path d="M110 39 L148 39 L148 44 L110 45 Z" fill="#081012" />
      <path d="M112 40.5 L146 40.5 L146 43 L112 43.6 Z" fill="#7fe0d4" opacity="0.9" filter={`url(#${id('glow')})`} />
      <path d="M113 41 L145 41 L145 42.6 L113 43 Z" fill="#d8fff8" />
      <g fill="#081012">
        {[115, 120, 125, 130].map((x) => (
          <rect key={x} x={x} y={52} width={2} height={9} rx={1} />
        ))}
      </g>
      <g fill="#7fe0d4" opacity="0.7">
        {[115, 120, 125, 130].map((x) => (
          <rect key={x} x={x + 0.5} y={54} width={1} height={5} />
        ))}
      </g>
      <path d={SENT_HELM} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="1.3" />
      {/* soul wisps from the visor */}
      <g fill="none" stroke="#7fe0d4" strokeLinecap="round" opacity="0.35" filter={`url(#${id('glow')})`}>
        <path d="M112 40 C104 32 108 22 100 14" strokeWidth="2" />
        <path d="M120 38 C116 28 122 20 118 10" strokeWidth="1.4" />
      </g>

      {/* tower shield */}
      <path d={SENT_SHIELD} fill="#0e0c10" transform="translate(3 3)" opacity="0.6" />
      <path d={SENT_SHIELD} fill={`url(#${id('shield')})`} />
      <path d={SENT_SHIELD_INNER} fill="#1e1b22" opacity="0.65" />
      <path d={SENT_SHIELD} filter={`url(#${id('grain')})`} />
      <path d={SENT_SHIELD_INNER} fill="none" stroke="#6b6670" strokeWidth="1.4" />
      <path d={SENT_SHIELD} fill="none" stroke="#8e8894" strokeWidth="2.2" />
      <path d={SENT_SHIELD} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="2.2" />
      {/* engraved sun-eye emblem */}
      <g fill="none" stroke="#8a7448" strokeWidth="1.6" opacity="0.85">
        <path d="M79 66 L79 212" strokeWidth="1.2" opacity="0.6" />
        <circle cx={79} cy={128} r={15} />
        <path d="M65 128 C70 120 88 120 93 128 C88 136 70 136 65 128 Z" />
        <circle cx={79} cy={128} r={4} fill="#8a7448" />
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => {
          const r1 = 19;
          const r2 = a % 60 === 0 ? 28 : 24;
          const rad = (a * Math.PI) / 180;
          return (
            <path
              key={a}
              d={`M${(79 + Math.cos(rad) * r1).toFixed(1)} ${(128 + Math.sin(rad) * r1).toFixed(1)} L${(79 + Math.cos(rad) * r2).toFixed(1)} ${(128 + Math.sin(rad) * r2).toFixed(1)}`}
            />
          );
        })}
      </g>
      {/* scratches & dents */}
      <g stroke="#b8b0a8" strokeWidth="0.8" opacity="0.4" strokeLinecap="round">
        <path d="M56 160 L72 176" />
        <path d="M60 156 L74 172" />
        <path d="M92 92 L102 86" />
      </g>
      <g fill="#a8a0a8">
        {[
          [79, 62],
          [52, 82],
          [106, 82],
          [45, 120],
          [113, 120],
          [45, 160],
          [113, 160],
          [56, 202],
          [102, 202],
          [79, 218],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={1.6} />
        ))}
      </g>
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* Risen Bones                                                         */
/* ------------------------------------------------------------------ */

export const RisenBones: FC<ArtProps> = (props) => {
  const id = useSvgId();
  const bone = `url(#${id('bone')})`;
  return (
    <PortraitSvg {...props}>
      <defs>
        <linearGradient id={id('bone')} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#ece3d2" />
          <stop offset="0.6" stopColor="#b0a590" />
          <stop offset="1" stopColor="#6e6455" />
        </linearGradient>
        <linearGradient id={id('rust')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9a6a48" />
          <stop offset="0.5" stopColor="#6a3e24" />
          <stop offset="1" stopColor="#3a2014" />
        </linearGradient>
        <linearGradient id={id('wood')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5a4632" />
          <stop offset="1" stopColor="#241a12" />
        </linearGradient>
        <GlowFilter fid={id('glow')} blur={1.8} />
        <GrainFilter fid={id('grain')} freq={0.12} strength={0.35} seed={4} />
      </defs>
      <GroundShadow gid={id('shadow')} cx={120} rx={50} ry={5} />

      {/* sword raised behind */}
      <g transform="rotate(28 150 98)">
        <path d="M146 98 L154 98 L154 40 L150 30 L146 40 Z" fill={`url(#${id('rust')})`} />
        <path d="M146 60 L148 58 L146 56 Z M154 74 L152 72 L154 70 Z" fill="#14111a" />
        <path d="M150 34 L150 96" stroke="#c8a888" strokeWidth="0.6" opacity="0.5" />
        <rect x={139} y={98} width={22} height={4} rx={1.5} fill="#4a3a2a" />
        <rect x={148} y={102} width={4} height={12} fill="#2a2018" />
        <circle cx={150} cy={116} r={2.6} fill="#6a4a30" />
      </g>

      {/* far leg */}
      <g fill="none" stroke="#7a705f" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M126 174 L133 199 L134 222" />
      </g>
      <path d="M134 222 L124 227 L138 227 Z" fill="#7a705f" />

      {/* spine */}
      <path d="M116 117 C120 132 122 150 120 168" fill="none" stroke={bone} strokeWidth="4" strokeLinecap="round" />
      <g fill="#d8cfbf" stroke="#5a5246" strokeWidth="0.6">
        {[120, 128, 136, 144, 152, 160].map((y) => (
          <rect key={y} x={117} y={y} width={5} height={4} rx={1.4} />
        ))}
      </g>
      {/* ribcage */}
      <g fill="none" stroke={bone} strokeWidth="2.4" strokeLinecap="round">
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <path d={`M119 ${128 + i * 7} C110 ${128 + i * 7} 104 ${134 + i * 7} 106 ${142 + i * 6}`} />
            <path d={`M121 ${128 + i * 7} C130 ${128 + i * 7} 134 ${133 + i * 7} 132 ${140 + i * 6}`} />
          </g>
        ))}
      </g>
      {/* pelvis + rag */}
      <path d="M108 166 C114 162 126 162 132 166 C132 174 126 178 120 178 C114 178 108 174 108 166 Z" fill={bone} />
      <path d="M106 170 L134 170 L136 188 L130 182 L126 192 L120 184 L114 194 L110 184 L104 188 Z" fill="#4a2420" opacity="0.92" />
      <path d="M106 170 L134 170 L136 188 L130 182 L126 192 L120 184 L114 194 L110 184 L104 188 Z" filter={`url(#${id('grain')})`} />

      {/* near leg */}
      <g fill="none" stroke={bone} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M114 178 L107 200 L110 222" />
      </g>
      <circle cx={107} cy={200} r={3.6} fill="#d8cfbf" />
      <path d="M110 221 L98 227 L114 227 Z" fill="#c8bea8" />

      {/* raised right arm */}
      <g fill="none" stroke={bone} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M126 128 L142 120 L149 102" />
      </g>
      <circle cx={142} cy={120} r={2.6} fill="#d8cfbf" />
      <path d="M145 98 C149 95 155 97 154 103 C152 106 146 106 145 102 Z" fill="#c8bea8" />

      {/* skull */}
      <path d="M100 104 C100 92 108 86 116 86 C125 86 130 93 129 102 C128 109 124 113 118 114 L104 114 C101 112 100 108 100 104 Z" fill={bone} />
      <path d="M100 104 C100 92 108 86 116 86 C125 86 130 93 129 102 C128 109 124 113 118 114 L104 114 C101 112 100 108 100 104 Z" filter={`url(#${id('grain')})`} />
      <path d="M102 112 L118 113 L116 122 L104 121 Z" fill="#b0a590" />
      <g stroke="#3a342c" strokeWidth="0.7">
        <path d="M104 113 L104 120 M107 113 L107 121 M110 113 L110 121 M113 113 L113 121" />
      </g>
      <ellipse cx={106} cy={101} rx={4.2} ry={4.6} fill="#120d0f" />
      <ellipse cx={116.5} cy={100.5} rx={3.6} ry={4.2} fill="#120d0f" />
      <circle cx={106} cy={101.5} r={3.4} fill="#3fb6a8" opacity="0.85" filter={`url(#${id('glow')})`} />
      <circle cx={116.5} cy={101} r={3} fill="#3fb6a8" opacity="0.75" filter={`url(#${id('glow')})`} />
      <circle cx={106} cy={101.5} r={1.1} fill="#d8fff8" />
      <circle cx={116.5} cy={101} r={1} fill="#d8fff8" />
      <path d="M100 107 L103 109 L100 110 Z" fill="#3a342c" />
      <path d="M120 88 L118 96 L122 100" fill="none" stroke="#5a5246" strokeWidth="0.8" />

      {/* left arm + broken round shield */}
      <g fill="none" stroke={bone} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M110 128 L100 146 L92 150" />
      </g>
      <g>
        <path
          d="M86 128 C100 128 110 140 108 154 L100 150 L104 160 L96 158 L98 168 C94 172 88 174 82 174 C70 174 62 164 62 152 C62 138 72 128 86 128 Z"
          fill={`url(#${id('wood')})`}
        />
        <path
          d="M86 128 C100 128 110 140 108 154 L100 150 L104 160 L96 158 L98 168 C94 172 88 174 82 174 C70 174 62 164 62 152 C62 138 72 128 86 128 Z"
          filter={`url(#${id('grain')})`}
        />
        <g stroke="#140f0c" strokeWidth="0.9" opacity="0.8">
          <path d="M70 134 L70 170 M78 129 L78 174 M86 128 L86 174 M94 130 L94 170" />
        </g>
        <path d="M86 128 C100 128 110 140 108 154" fill="none" stroke={`url(#${id('rust')})`} strokeWidth="3" />
        <path d="M98 168 C94 172 88 174 82 174 C70 174 62 164 62 152 C62 138 72 128 86 128" fill="none" stroke={`url(#${id('rust')})`} strokeWidth="3" />
        <circle cx={84} cy={151} r={5} fill={`url(#${id('rust')})`} />
      </g>
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* Ash Wraith                                                          */
/* ------------------------------------------------------------------ */

const WRAITH_BODY =
  'M78 56 C80 40 92 26 112 17 C108 28 112 36 122 42 C140 56 152 80 160 106 C170 138 182 166 204 192 L190 188 L188 204 L176 192 L170 214 L158 196 L150 220 L140 198 L128 222 L122 200 L110 212 L110 190 L98 198 C104 172 106 150 102 128 C98 108 88 92 82 78 C79 70 77 62 78 56 Z';
const WRAITH_HOOD = 'M80 60 C83 48 95 43 106 49 C110 61 108 77 100 85 C91 88 83 82 81 71 Z';
const WRAITH_ARM_A =
  'M114 86 C98 92 78 102 60 110 L46 114 L37 119 L49 121 L39 128 L53 127 L47 136 L61 128 C81 120 101 112 122 104 Z';
const WRAITH_ARM_B =
  'M126 122 C114 136 100 150 86 160 L76 166 L70 174 L80 172 L76 181 L86 174 L86 183 L94 170 C108 160 120 148 132 136 Z';
const WRAITH_WISPS = [
  'M126 44 C150 40 176 46 206 40 C220 38 230 42 238 38',
  'M148 76 C170 76 192 84 214 80 C224 78 232 82 238 80',
  'M160 116 C178 120 196 128 214 126',
  'M182 160 C196 166 210 170 226 168',
];

export const AshWraith: FC<ArtProps> = (props) => {
  const id = useSvgId();
  return (
    <PortraitSvg {...props}>
      <defs>
        <linearGradient id={id('ash')} x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0" stopColor="#7a7480" />
          <stop offset="0.35" stopColor="#4a4450" />
          <stop offset="0.8" stopColor="#2a2630" stopOpacity="0.85" />
          <stop offset="1" stopColor="#1d1a20" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id={id('arm')} x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#4a4450" />
          <stop offset="1" stopColor="#8a8490" />
        </linearGradient>
        <radialGradient id={id('core')}>
          <stop offset="0" stopColor="#ffd27a" stopOpacity="0.95" />
          <stop offset="0.35" stopColor="#f07a20" stopOpacity="0.55" />
          <stop offset="1" stopColor="#c2501c" stopOpacity="0" />
        </radialGradient>
        <RimGradient gid={id('rim')} color="#d8cfbf" opacity={0.6} fade={0.5} />
        <GlowFilter fid={id('glow')} blur={2.2} />
        <GlowFilter fid={id('soft')} blur={6} />
        <GrainFilter fid={id('grain')} freq={0.1} strength={0.45} seed={8} />
        <GrainFilter fid={id('dust')} freq={0.14} strength={0.3} seed={2} tone="light" />
      </defs>
      <GroundShadow gid={id('shadow')} cx={130} rx={50} ry={5} opacity={0.45} />
      <ellipse cx={128} cy={226} rx={34} ry={4} fill="#f07a20" opacity="0.12" filter={`url(#${id('soft')})`} />

      {/* trailing ash haze + streaming wisps */}
      <ellipse cx={150} cy={190} rx={46} ry={24} fill="#4a4450" opacity="0.25" filter={`url(#${id('soft')})`} />
      <g fill="none" stroke="#8a8490" strokeLinecap="round" filter={`url(#${id('soft')})`} opacity="0.45">
        {WRAITH_WISPS.map((d, i) => (
          <path key={d} d={d} strokeWidth={8 - i * 1.4} />
        ))}
      </g>

      <path d={WRAITH_ARM_B} fill="#2a2630" opacity="0.9" />
      <path d={WRAITH_ARM_B} filter={`url(#${id('grain')})`} />
      <path d={WRAITH_BODY} fill={`url(#${id('ash')})`} />
      <path d={WRAITH_BODY} filter={`url(#${id('grain')})`} />
      <path d={WRAITH_BODY} filter={`url(#${id('dust')})`} opacity="0.3" />
      {/* tattered folds */}
      <g fill="none" stroke="#1d1a20" strokeWidth="2" opacity="0.5" strokeLinecap="round">
        <path d="M112 70 C120 110 122 150 120 196" />
        <path d="M130 64 C140 104 146 150 150 190" />
        <path d="M100 100 C106 130 108 160 106 190" />
      </g>
      <g fill="none" stroke="#9a94a0" strokeWidth="0.9" opacity="0.45" strokeLinecap="round">
        <path d="M116 72 C124 110 126 150 124 192" />
        <path d="M134 66 C144 104 150 150 154 186" />
      </g>
      {/* ember core visible through the rags */}
      <ellipse cx={124} cy={112} rx={22} ry={26} fill={`url(#${id('core')})`} opacity="0.75" />
      <g fill="none" stroke="#ffc26a" strokeWidth="1.1" strokeLinecap="round">
        <path d="M118 100 L124 110 L120 120 L127 128" />
        <path d="M130 96 L132 106 L138 112" />
      </g>
      <path d={WRAITH_BODY} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="1.3" />

      {/* hood face */}
      <path d={WRAITH_HOOD} fill="#0b0a0d" />
      <path d="M88 71 L92 75 L96 71" fill="none" stroke="#3a3438" strokeWidth="1" opacity="0.7" />
      <ellipse cx={89} cy={64} rx={5} ry={3} fill="#f07a20" opacity="0.9" filter={`url(#${id('glow')})`} />
      <ellipse cx={100} cy={65} rx={4} ry={2.6} fill="#f07a20" opacity="0.75" filter={`url(#${id('glow')})`} />
      <ellipse cx={89} cy={64} rx={2.2} ry={1.2} fill="#fff0c0" />
      <ellipse cx={100} cy={65} rx={1.8} ry={1} fill="#fff0c0" />
      <path d="M80 60 C83 48 95 43 106 49" fill="none" stroke="#c8c0c8" strokeWidth="1.2" opacity="0.6" />

      {/* reaching arm */}
      <path d={WRAITH_ARM_A} fill={`url(#${id('arm')})`} />
      <path d={WRAITH_ARM_A} filter={`url(#${id('grain')})`} />
      <path d="M114 86 C98 92 78 102 60 110" fill="none" stroke="#c8c0c8" strokeWidth="0.9" opacity="0.5" />
      <g fill="none" stroke="#d8cfbf" strokeWidth="1" strokeLinecap="round" opacity="0.8">
        <path d="M44 114 L34 118 M48 121 L36 128 M52 127 L44 136" />
      </g>

      <Embers
        glowId={id('glow')}
        points={[
          [150, 214, 1.2],
          [164, 222, 0.9],
          [176, 206, 1.1],
          [188, 212, 0.8],
          [196, 196, 1],
          [138, 224, 0.8],
          [206, 186, 0.7],
          [118, 214, 0.9],
          [60, 118, 0.7],
          [128, 40, 0.8],
        ]}
      />
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* Rot Shambler                                                        */
/* ------------------------------------------------------------------ */

const ROT_BODY =
  'M46 224 C36 206 38 184 48 170 C44 156 52 140 66 134 C70 118 84 106 100 104 C108 90 124 82 140 84 C152 76 172 80 180 92 C196 96 208 112 206 128 C216 140 218 160 210 174 C216 192 212 212 204 224 Z';
const ROT_HEAD =
  'M34 150 C32 138 41 128 53 128 C65 128 73 136 72 148 C71 156 67 162 62 166 L60 178 C56 182 48 182 44 176 L42 166 C37 162 35 156 34 150 Z';
const ROT_ARM = 'M60 164 C50 182 44 200 40 222 L56 224 C58 206 64 190 74 176 Z';
const ROT_ARM2 = 'M98 176 C88 190 80 204 78 222 L92 224 C94 208 100 196 108 186 Z';
const ROT_CREASES = [
  'M66 134 C74 146 76 160 70 172',
  'M100 104 C110 118 112 134 106 148',
  'M140 84 C146 98 146 112 140 124',
  'M180 92 C178 106 182 118 192 126',
  'M206 128 C196 140 196 156 206 168',
  'M48 170 C64 176 80 176 94 170',
];
const ROT_CAPS: ReadonlyArray<readonly [number, number, number]> = [
  [118, 92, 12],
  [148, 80, 15],
  [176, 92, 11],
  [200, 122, 9],
  [102, 104, 7],
  [164, 78, 8],
];

export const RotShambler: FC<ArtProps> = (props) => {
  const id = useSvgId();
  return (
    <PortraitSvg {...props}>
      <defs>
        <radialGradient id={id('flesh')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#7d7a52" />
          <stop offset="0.5" stopColor="#4a4a2e" />
          <stop offset="1" stopColor="#1c1d12" />
        </radialGradient>
        <linearGradient id={id('cap')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a0ac58" />
          <stop offset="0.6" stopColor="#6b7a3a" />
          <stop offset="1" stopColor="#2e3518" />
        </linearGradient>
        <linearGradient id={id('headShade')} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0.3" stopColor="#0b0a0d" stopOpacity="0" />
          <stop offset="1" stopColor="#0b0a0d" stopOpacity="0.6" />
        </linearGradient>
        <radialGradient id={id('pus')}>
          <stop offset="0" stopColor="#efffb0" />
          <stop offset="0.5" stopColor="#b8d060" stopOpacity="0.8" />
          <stop offset="1" stopColor="#6b7a3a" stopOpacity="0" />
        </radialGradient>
        <RimGradient gid={id('rim')} color="#c8d878" opacity={0.6} fade={0.4} />
        <GlowFilter fid={id('glow')} blur={2} />
        <GrainFilter fid={id('grain')} freq={0.07} strength={0.5} seed={13} />
        <GrainFilter fid={id('fine')} freq={0.4} strength={0.3} seed={3} />
      </defs>
      <GroundShadow gid={id('shadow')} cx={126} rx={98} ry={8} />
      {/* ooze pool */}
      <ellipse cx={120} cy={225} rx={84} ry={6} fill="#3a4420" opacity="0.7" />
      <ellipse cx={110} cy={224} rx={50} ry={3} fill="#6b7a3a" opacity="0.35" />

      <path d={ROT_BODY} fill={`url(#${id('flesh')})`} />
      <path d={ROT_BODY} filter={`url(#${id('grain')})`} />
      <path d={ROT_BODY} filter={`url(#${id('fine')})`} opacity="0.4" />
      {/* creases between the fused bodies */}
      <g fill="none" strokeLinecap="round">
        {ROT_CREASES.map((d) => (
          <path key={d} d={d} stroke="#0e0f07" strokeWidth="3.4" opacity="0.6" />
        ))}
        {ROT_CREASES.map((d) => (
          <path key={`h${d}`} d={d} stroke="#a8a870" strokeWidth="0.9" opacity="0.35" transform="translate(2 -1)" />
        ))}
      </g>
      {/* embedded skull */}
      <g transform="translate(132 148) rotate(-12)">
        <path d="M-11 0 C-11 -9 -5 -13 0 -13 C6 -13 11 -9 11 0 C11 4 8 7 5 8 L5 12 L-5 12 L-5 8 C-8 7 -11 4 -11 0 Z" fill="#8e8670" opacity="0.7" />
        <ellipse cx={-4} cy={-1} rx={3} ry={3.4} fill="#141509" />
        <ellipse cx={4.5} cy={-1} rx={3} ry={3.4} fill="#141509" />
        <path d="M-1 4 L0 2 L1 4 Z" fill="#141509" />
      </g>
      {/* exposed ribs and a jutting femur */}
      <g fill="none" stroke="#d8cfbf" strokeWidth="2.4" strokeLinecap="round" opacity="0.85">
        <path d="M156 150 C164 160 166 172 162 182" />
        <path d="M166 148 C174 158 176 170 172 180" />
        <path d="M176 146 C184 156 186 168 182 178" />
      </g>
      <path d="M190 116 L214 98" stroke="#d8cfbf" strokeWidth="4" strokeLinecap="round" />
      <circle cx={215} cy={97} r={3.6} fill="#d8cfbf" />
      <circle cx={211} cy={95} r={2.6} fill="#d8cfbf" />
      {/* rotted rags */}
      <path d="M150 196 L204 190 L206 224 L198 214 L192 226 L184 212 L176 226 L170 210 L160 222 L156 206 Z" fill="#2a2418" opacity="0.85" />
      <path d={ROT_BODY} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="1.4" />

      {/* fungal growths */}
      {ROT_CAPS.map(([x, y, r], i) => (
        <g key={i}>
          <path d={`M${x - r * 0.28} ${y + r * 0.2} L${x - r * 0.22} ${y + r * 0.9} L${x + r * 0.22} ${y + r * 0.9} L${x + r * 0.28} ${y + r * 0.2} Z`} fill="#9a8e70" />
          <path d={`M${x - r} ${y + r * 0.25} C${x - r} ${y - r * 0.75} ${x + r} ${y - r * 0.75} ${x + r} ${y + r * 0.25} C${x + r * 0.4} ${y + r * 0.05} ${x - r * 0.4} ${y + r * 0.05} ${x - r} ${y + r * 0.25} Z`} fill={`url(#${id('cap')})`} />
          <circle cx={x - r * 0.35} cy={y - r * 0.15} r={r * 0.11} fill="#e8f0b8" opacity="0.8" />
          <circle cx={x + r * 0.25} cy={y - r * 0.3} r={r * 0.08} fill="#e8f0b8" opacity="0.7" />
        </g>
      ))}
      {/* shelf fungus */}
      <path d="M200 160 C210 156 218 160 216 166 C210 166 204 166 200 164 Z" fill={`url(#${id('cap')})`} />
      <path d="M204 176 C214 172 220 176 218 182 C212 182 206 182 204 180 Z" fill={`url(#${id('cap')})`} />

      {/* pustules */}
      {[
        [96, 134, 4],
        [128, 124, 5],
        [186, 150, 4],
        [84, 182, 3.5],
        [140, 196, 4],
        [108, 160, 3],
      ].map(([x, y, r]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r={r * 1.8} fill={`url(#${id('pus')})`} opacity="0.45" />
          <circle cx={x} cy={y} r={r * 0.75} fill="#c8d880" />
          <circle cx={x - r * 0.22} cy={y - r * 0.22} r={r * 0.25} fill="#f4ffd8" />
        </g>
      ))}

      {/* dragging arms */}
      <path d={ROT_ARM2} fill="#45452c" />
      <path d={ROT_ARM2} filter={`url(#${id('grain')})`} />
      <g fill="none" stroke="#5a5a3a" strokeWidth="2.4" strokeLinecap="round">
        <path d="M80 222 L74 228 M86 223 L84 229 M91 223 L94 228" />
      </g>
      <path d={ROT_ARM} fill="#3a3a24" />
      <path d={ROT_ARM} filter={`url(#${id('grain')})`} />
      <g fill="none" stroke="#5a5a3a" strokeWidth="2.6" strokeLinecap="round">
        <path d="M42 222 L34 228 M48 223 L44 229 M54 223 L56 229" />
      </g>

      {/* sagging head, jaw hanging open */}
      <path d={ROT_HEAD} fill="#5c5840" />
      <path d={ROT_HEAD} fill={`url(#${id('headShade')})`} />
      <path d={ROT_HEAD} filter={`url(#${id('grain')})`} />
      <path d="M43 160 C48 164 56 164 61 160 L59 174 C55 178 48 178 45 174 Z" fill="#0b0a0d" />
      <path d="M46 162 L47 165 L49 162.5 L51 165.5 L53 162.8 L55 165 L57 162.4" fill="#8a8462" opacity="0.75" />
      <path d="M52 174 C52 182 54 188 52 196" fill="none" stroke="#9aa84a" strokeWidth="1.6" opacity="0.7" strokeLinecap="round" />
      <path d="M38 142 C42 140 48 140 51 143 M55 142 C58 140 62 140 65 142" fill="none" stroke="#1e1e10" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
      <ellipse cx={44} cy={146} rx={3.8} ry={3.2} fill="#0b0a0d" />
      <ellipse cx={59} cy={145.5} rx={3.4} ry={3} fill="#0b0a0d" />
      <circle cx={44} cy={146.5} r={3} fill="#c8e070" opacity="0.8" filter={`url(#${id('glow')})`} />
      <circle cx={59} cy={146} r={2.6} fill="#c8e070" opacity="0.7" filter={`url(#${id('glow')})`} />
      <circle cx={44} cy={146.5} r={1} fill="#f4ffd0" />
      <circle cx={59} cy={146} r={0.9} fill="#f4ffd0" />
      <path d="M50 150 L48 156 L52 156 Z" fill="#2a2a18" opacity="0.8" />
      <path d={ROT_HEAD} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="1.1" />

      {/* drifting spores */}
      <Embers
        glowId={id('glow')}
        color="#b8d060"
        core="#f0ffc8"
        points={[
          [120, 70, 1.2],
          [140, 56, 0.9],
          [162, 62, 1.1],
          [104, 82, 0.8],
          [186, 76, 1],
          [150, 40, 0.8],
          [200, 102, 0.9],
          [130, 30, 0.7],
        ]}
      />
    </PortraitSvg>
  );
};
