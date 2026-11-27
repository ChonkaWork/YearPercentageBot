import type { FC } from 'react';
import type { ArtProps } from '../../types';
import { useSvgId } from '../../useSvgId';
import { Embers, GlowFilter, GrainFilter, GroundShadow, PortraitSvg, RimGradient } from './shared';

/* ------------------------------------------------------------------ */
/* Cinder Hound                                                        */
/* ------------------------------------------------------------------ */

const HOUND_BODY =
  'M16 133 C22 127 34 120 47 115 C53 110 59 106 65 103 L86 85 L81 102 C87 100 92 97 96 93 L98 101 L104 95 L106 103 L112 98 L114 104 C124 102 136 102 148 103 C162 104 172 106 180 108 C188 110 193 114 196 118 C206 121 214 131 224 145 L231 151 L222 151 L226 158 C216 152 208 140 197 131 C198 143 194 155 186 164 L176 167 C162 161 148 158 134 160 C120 162 110 163 101 159 C95 152 88 146 79 145 C69 147 58 150 48 152 L32 150 L48 140 L20 137 Z';
const HOUND_LEG_FRONT_NEAR =
  'M104 146 C110 166 107 186 102 203 L100 219 L92 223 L91 227 L109 227 L108 219 C113 200 119 178 121 150 Z';
const HOUND_LEG_FRONT_FAR =
  'M88 144 C89 166 84 186 79 203 L76 220 L69 224 L68 227 L85 227 L85 220 C92 200 99 178 102 148 Z';
const HOUND_LEG_HIND_NEAR =
  'M164 118 C184 112 201 123 200 146 C199 160 193 168 188 173 C196 184 206 194 208 206 L207 220 L213 224 L214 227 L196 227 L198 218 C195 202 183 191 174 182 C162 170 155 140 164 118 Z';
const HOUND_LEG_HIND_FAR =
  'M150 124 C167 121 178 134 176 151 C175 164 170 172 166 176 C172 186 178 196 178 208 L176 221 L181 225 L181 227 L165 227 L167 219 C165 204 158 193 152 183 C143 168 141 140 150 124 Z';
const HOUND_CRACKS = [
  'M84 110 L90 119 L86 127 L93 134',
  'M99 115 L106 126 L102 136 L110 145',
  'M139 109 L146 120 L141 129 L148 139 L145 150',
  'M121 107 L125 115 L120 121',
  'M176 126 L185 137 L180 148 L189 158',
  'M112 168 L107 183 L110 196',
  'M190 186 L198 197 L196 208',
  'M40 123 L49 127 L58 122',
  'M160 111 L166 117 L163 125',
  'M212 134 L218 140',
];

export const CinderHound: FC<ArtProps> = (props) => {
  const id = useSvgId();
  return (
    <PortraitSvg {...props}>
      <defs>
        <linearGradient id={id('body')} x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0" stopColor="#45362f" />
          <stop offset="0.5" stopColor="#241b1a" />
          <stop offset="1" stopColor="#110c0e" />
        </linearGradient>
        <linearGradient id={id('far')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c1516" />
          <stop offset="1" stopColor="#0c0809" />
        </linearGradient>
        <radialGradient id={id('under')} cx="0.42" cy="1" r="0.75">
          <stop offset="0" stopColor="#f07a20" stopOpacity="0.5" />
          <stop offset="0.5" stopColor="#c2501c" stopOpacity="0.16" />
          <stop offset="1" stopColor="#c2501c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('light')} cx="0.3" cy="0.15" r="0.5">
          <stop offset="0" stopColor="#8a6a58" stopOpacity="0.45" />
          <stop offset="1" stopColor="#8a6a58" stopOpacity="0" />
        </radialGradient>
        <RimGradient gid={id('rim')} color="#d98a4a" opacity={0.85} fade={0.4} />
        <radialGradient id={id('mouth')} cx="0.3" cy="0.6" r="0.8">
          <stop offset="0" stopColor="#ffd27a" />
          <stop offset="0.5" stopColor="#f07a20" />
          <stop offset="1" stopColor="#7a2410" />
        </radialGradient>
        <radialGradient id={id('smoke')}>
          <stop offset="0" stopColor="#8a8490" stopOpacity="0.3" />
          <stop offset="1" stopColor="#6b6670" stopOpacity="0" />
        </radialGradient>
        <GlowFilter fid={id('glow')} blur={2.2} />
        <GlowFilter fid={id('soft')} blur={5} />
        <GrainFilter fid={id('grain')} freq={0.07} strength={0.42} seed={11} />
      </defs>

      <GroundShadow gid={id('shadow')} cx={130} rx={98} ry={7} />
      <ellipse cx={124} cy={226} rx={72} ry={6} fill="#f07a20" opacity="0.14" filter={`url(#${id('soft')})`} />

      {/* smoke rising from the back */}
      <g filter={`url(#${id('soft')})`}>
        <ellipse cx={128} cy={78} rx={20} ry={26} fill={`url(#${id('smoke')})`} />
        <ellipse cx={150} cy={58} rx={18} ry={30} fill={`url(#${id('smoke')})`} />
        <ellipse cx={136} cy={30} rx={14} ry={22} fill={`url(#${id('smoke')})`} />
        <ellipse cx={170} cy={82} rx={14} ry={20} fill={`url(#${id('smoke')})`} />
      </g>
      <g fill="none" stroke="#7a7480" strokeLinecap="round" opacity="0.2">
        <path d="M132 103 C124 88 138 76 130 60 C124 48 134 36 128 22" strokeWidth="5" />
        <path d="M152 105 C148 92 160 82 154 66 C150 54 158 46 156 34" strokeWidth="3.5" />
        <path d="M172 107 C170 98 178 92 174 80" strokeWidth="3" />
      </g>

      {/* far legs and far ear */}
      <path d={HOUND_LEG_FRONT_FAR} fill={`url(#${id('far')})`} />
      <path d={HOUND_LEG_HIND_FAR} fill={`url(#${id('far')})`} />
      <path d="M70 101 L78 84 L80 100 Z" fill="#160f10" />
      {/* near legs tucked beneath the torso silhouette */}
      <path d={HOUND_LEG_FRONT_NEAR} fill={`url(#${id('body')})`} />
      <path d={HOUND_LEG_HIND_NEAR} fill={`url(#${id('body')})`} />
      <path d={HOUND_LEG_HIND_NEAR} fill={`url(#${id('under')})`} />
      <path d={HOUND_LEG_FRONT_NEAR} filter={`url(#${id('grain')})`} />
      <path d={HOUND_LEG_HIND_NEAR} filter={`url(#${id('grain')})`} />

      {/* body */}
      <path d={HOUND_BODY} fill={`url(#${id('body')})`} />
      <path d={HOUND_BODY} fill={`url(#${id('light')})`} />
      <path d={HOUND_BODY} fill={`url(#${id('under')})`} />
      <path d={HOUND_BODY} filter={`url(#${id('grain')})`} />
      {/* haunch + shoulder modelling */}
      <g fill="none" strokeLinecap="round">
        <path d="M168 114 C188 114 199 132 193 154" stroke="#0c0809" strokeWidth="3" opacity="0.55" />
        <path d="M171 112 C188 113 196 126 195 140" stroke="#7a5a48" strokeWidth="1.2" opacity="0.6" />
        <path d="M96 112 C108 120 112 136 106 150" stroke="#0c0809" strokeWidth="2.5" opacity="0.5" />
      </g>
      {/* furnace mouth */}
      <path d="M32 150 L48 140 L20 137 Z" fill={`url(#${id('mouth')})`} />
      <path d="M32 150 L48 140 L20 137 Z" fill="#f07a20" opacity="0.6" filter={`url(#${id('glow')})`} />

      {/* spine knuckles */}
      <g fill="#4a3a33">
        {[118, 127, 136, 145, 154, 163, 171].map((x, i) => (
          <ellipse key={x} cx={x} cy={103.5 + (i % 3) * 0.4} rx={2.6 - (i % 2) * 0.5} ry={2} />
        ))}
      </g>
      {/* ribs */}
      <g fill="none" strokeLinecap="round">
        {[114, 122, 130, 138, 146].map((x, i) => (
          <g key={x}>
            <path d={`M${x} ${115 + i * 0.5} C${x + 4} 130 ${x + 5} 144 ${x + 2} ${157 - i * 0.4}`} stroke="#0a0607" strokeWidth="3.2" opacity="0.6" />
            <path d={`M${x + 2.8} ${116 + i * 0.5} C${x + 6.8} 130 ${x + 7.6} 143 ${x + 4.8} 155`} stroke="#6a5248" strokeWidth="1.3" opacity="0.7" />
          </g>
        ))}
      </g>

      {/* rim light */}
      <path d={HOUND_BODY} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="1.5" />

      {/* claws */}
      <g fill="#c9bba8">
        <path d="M91 227 L87 229 L94 227 Z" />
        <path d="M68 227 L64 229 L71 227 Z" />
        <path d="M196 227 L192 229 L199 227 Z" />
      </g>

      {/* teeth */}
      <path d="M21 137.5 L23 142 L25.5 138.2 L28 143 L30.5 138.8 L33 143.6 L36 139.4 L39 143 L42 140" fill="#e6dccb" />
      <path d="M33 149.2 L35 145 L37.5 148.5 L40 144 L42.5 147.5 L45 143" fill="#d8cfbf" />
      {/* ear inner */}
      <path d="M67 102 L84 88 L80 100 Z" fill="#5a2a1c" />
      {/* brow */}
      <path d="M44 114 C50 110 58 109 64 111" fill="none" stroke="#0c0809" strokeWidth="2.2" strokeLinecap="round" />

      {/* ember cracks */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g stroke="#f07a20" strokeWidth="4" opacity="0.6" filter={`url(#${id('glow')})`}>
          {HOUND_CRACKS.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <g stroke="#ffc26a" strokeWidth="1.2">
          {HOUND_CRACKS.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
      </g>
      {/* tail ember tip */}
      <circle cx={227} cy={152} r={6} fill="#f07a20" opacity="0.7" filter={`url(#${id('glow')})`} />

      {/* eye */}
      <ellipse cx={52} cy={117} rx={7} ry={4.6} fill="#f07a20" opacity="0.85" filter={`url(#${id('glow')})`} />
      <path d="M48 118 C50 115.5 54 115 57 116.5 C55 119 51 119.5 48 118 Z" fill="#fff0c0" />

      <Embers
        glowId={id('glow')}
        points={[
          [140, 70, 1.4],
          [126, 50, 1],
          [160, 40, 1.2],
          [112, 86, 0.9],
          [178, 66, 1],
          [148, 22, 0.8],
          [30, 128, 0.8],
          [222, 140, 0.9],
          [232, 160, 0.7],
        ]}
      />
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* Bone Rat                                                            */
/* ------------------------------------------------------------------ */

const RAT_SKULL =
  'M48 198 C55 189 66 181 80 177 C91 174 101 177 104 185 C106 194 99 202 88 204 C77 206 64 204 54 202 Z';
const RAT_JAW = 'M55 203 C66 208 78 210 88 206 L86 211 C76 215 62 213 53 207 Z';
const RAT_FUR =
  'M96 184 C108 168 132 164 152 168 C160 170 166 174 168 178 L160 180 L156 175 L148 181 L142 174 L134 181 L127 174 L120 182 L113 175 L107 184 L101 179 Z';

export const BoneRat: FC<ArtProps> = (props) => {
  const id = useSvgId();
  return (
    <PortraitSvg {...props}>
      <defs>
        <linearGradient id={id('bone')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e8dfcf" />
          <stop offset="0.55" stopColor="#b5aa96" />
          <stop offset="1" stopColor="#6e6455" />
        </linearGradient>
        <linearGradient id={id('fur')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a4450" />
          <stop offset="1" stopColor="#1d1a20" />
        </linearGradient>
        <RimGradient gid={id('rim')} color="#f0a040" opacity={0.5} fade={0.5} />
        <GlowFilter fid={id('glow')} blur={2} />
      </defs>
      <GroundShadow gid={id('shadow')} cx={132} rx={78} ry={6} />

      {/* tail */}
      <path
        d="M164 180 C184 172 200 152 218 154 C229 156 230 170 222 176 C218 179 214 178 213 175"
        fill="none"
        stroke="#8a8070"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeDasharray="5 1.6"
      />
      <path
        d="M164 180 C184 172 200 152 218 154"
        fill="none"
        stroke="#e0d6c4"
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.5"
      />

      {/* far legs */}
      <g fill="none" stroke="#6e6455" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M112 196 L110 210 L104 224" />
        <path d="M150 184 L160 202 L152 212 L158 224" />
      </g>

      {/* spine & ribs */}
      <path d="M100 186 C118 175 140 171 162 178" fill="none" stroke={`url(#${id('bone')})`} strokeWidth="4.5" strokeLinecap="round" />
      <g fill="none" stroke={`url(#${id('bone')})`} strokeWidth="2.2" strokeLinecap="round">
        {[108, 115, 122, 129, 136, 143].map((x, i) => (
          <path key={x} d={`M${x} ${181 - i * 0.9} C${x - 5} ${192} ${x - 3} ${204 - i} ${x + 4} ${210 - i * 1.4}`} />
        ))}
      </g>
      <g fill="none" stroke="#1d1a20" strokeWidth="1" opacity="0.6">
        {[111, 118, 125, 132, 139].map((x) => (
          <path key={x} d={`M${x} 183 C${x - 4} 193 ${x - 2} 203 ${x + 4} 208`} />
        ))}
      </g>
      {/* vertebrae */}
      <g fill="#d8cfbf" stroke="#5a5246" strokeWidth="0.7">
        {[104, 112, 120, 128, 136, 144, 152, 159].map((x, i) => (
          <circle key={x} cx={x} cy={184 - Math.sin((i / 7) * Math.PI) * 7.5} r={2.3} />
        ))}
      </g>
      {/* pelvis */}
      <path d="M152 178 C160 170 172 172 174 180 C172 188 162 190 154 186 Z" fill={`url(#${id('bone')})`} stroke="#4a4238" strokeWidth="0.8" />
      <circle cx={163} cy={180} r={2.4} fill="#1d1a20" />

      {/* ragged fur */}
      <path d={RAT_FUR} fill={`url(#${id('fur')})`} opacity="0.92" />
      <path d={RAT_FUR} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="1" />

      {/* near legs */}
      <g fill="none" stroke={`url(#${id('bone')})`} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M104 198 L98 212 L90 225" />
        <path d="M164 184 L176 202 L166 214 L174 225" />
      </g>
      <g fill="none" stroke="#d8cfbf" strokeWidth="1.2" strokeLinecap="round">
        <path d="M90 225 L84 227 M90 225 L88 228 M90 225 L93 228" />
        <path d="M174 225 L168 227 M174 225 L172 228 M174 225 L177 228" />
      </g>

      {/* skull */}
      <path d={RAT_JAW} fill="#9a8f7c" stroke="#3a342c" strokeWidth="0.8" />
      <path d={RAT_SKULL} fill={`url(#${id('bone')})`} stroke="#3a342c" strokeWidth="0.9" />
      <path d="M58 192 C70 186 84 182 98 182" fill="none" stroke="#fff6e4" strokeWidth="1" opacity="0.6" />
      {/* ear membrane */}
      <path d="M88 178 C87 165 96 158 105 163 C105 172 101 178 95 182 Z" fill="#5a4a50" stroke="#2a2226" strokeWidth="0.8" />
      <path d="M92 176 C92 168 97 164 102 166" fill="none" stroke="#8a6a70" strokeWidth="0.8" />
      {/* nasal & teeth */}
      <path d="M52 196 L60 194" stroke="#3a342c" strokeWidth="1" />
      <path d="M48 198 L50 208 L53.5 200 Z" fill="#f2e6c8" stroke="#6e6455" strokeWidth="0.5" />
      <path d="M54 202 L56 210 L58.5 203 Z" fill="#f2e6c8" stroke="#6e6455" strokeWidth="0.5" />
      {/* eye socket */}
      <ellipse cx={82} cy={188} rx={6} ry={4.6} fill="#120d0f" />
      <circle cx={81} cy={188} r={5} fill="#f07a20" opacity="0.8" filter={`url(#${id('glow')})`} />
      <circle cx={81} cy={188} r={1.8} fill="#ffe2a8" />
      <path d="M92 194 C94 198 92 201 88 202" fill="none" stroke="#3a342c" strokeWidth="0.8" />
    </PortraitSvg>
  );
};

/* ------------------------------------------------------------------ */
/* Chimeric Horror                                                     */
/* ------------------------------------------------------------------ */

const CHIM_BODY =
  'M70 118 C78 96 96 80 120 76 C140 74 158 82 174 92 C188 98 200 104 206 116 C212 130 210 150 202 162 L196 170 C184 174 172 172 162 168 C146 174 124 176 108 172 C94 170 84 162 78 150 C72 140 68 128 70 118 Z';
const CHIM_WOLF =
  'M18 132 C24 121 36 113 50 110 C56 101 62 95 68 90 L72 103 C82 107 88 117 86 129 C84 141 74 149 60 151 L40 149 L54 140 L24 138 Z';
const CHIM_GOAT_NECK = 'M96 100 C90 86 86 72 88 61 L112 56 C116 68 122 80 132 90 Z';
const CHIM_GOAT_HEAD =
  'M98 42 C108 44 113 52 111 62 C109 68 104 72 98 74 C90 78 82 84 74 87 C68 88 64 84 66 79 C70 70 76 62 82 54 C86 46 92 42 98 42 Z';
const CHIM_MANE =
  'M60 96 C72 80 96 78 114 90 C118 104 112 122 104 138 L97 128 L93 142 L86 128 L80 146 L75 128 L66 138 L64 120 Z';
const CHIM_FRONT_NEAR =
  'M90 148 C97 172 95 196 90 216 L85 223 L83 227 L102 227 L101 216 C108 196 111 172 110 150 Z';
const CHIM_FRONT_FAR =
  'M78 144 C80 170 76 194 71 214 L66 222 L64 227 L82 227 L82 216 C88 194 93 170 96 148 Z';
const CHIM_HIND_NEAR =
  'M172 140 C196 146 206 172 198 190 L202 218 L208 223 L209 227 L188 227 L188 214 C180 202 170 184 168 160 Z';
const CHIM_HIND_FAR =
  'M156 146 C174 150 182 174 176 190 L180 216 L185 222 L186 227 L167 227 L167 214 C160 200 152 184 151 162 Z';
const CHIM_SINEWS = [
  'M108 86 C118 104 120 128 112 150',
  'M120 80 C132 100 134 126 128 158',
  'M134 82 C142 98 146 112 144 128',
  'M180 100 C188 118 190 138 184 160',
  'M192 108 C200 124 202 142 196 158',
  'M100 120 C110 124 122 124 134 120',
  'M114 158 C126 162 140 162 152 160',
  'M168 96 C172 108 172 118 170 126',
];

export const ChimeraHorror: FC<ArtProps> = (props) => {
  const id = useSvgId();
  return (
    <PortraitSvg {...props}>
      <defs>
        <linearGradient id={id('flesh')} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#82262c" />
          <stop offset="0.45" stopColor="#4a141a" />
          <stop offset="1" stopColor="#1c070a" />
        </linearGradient>
        <linearGradient id={id('far')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a1014" />
          <stop offset="1" stopColor="#120406" />
        </linearGradient>
        <linearGradient id={id('fur')} x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0" stopColor="#544a50" />
          <stop offset="1" stopColor="#1a161a" />
        </linearGradient>
        <linearGradient id={id('horn')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ece3d2" />
          <stop offset="1" stopColor="#6e6455" />
        </linearGradient>
        <radialGradient id={id('light')} cx="0.35" cy="0.1" r="0.6">
          <stop offset="0" stopColor="#e05a4a" stopOpacity="0.35" />
          <stop offset="1" stopColor="#e05a4a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('wound')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#0a0204" />
          <stop offset="0.7" stopColor="#2a080c" />
          <stop offset="1" stopColor="#5a141a" stopOpacity="0" />
        </radialGradient>
        <RimGradient gid={id('rim')} color="#e86a58" opacity={0.75} fade={0.45} />
        <RimGradient gid={id('rimFur')} color="#cbbcae" opacity={0.65} fade={0.5} />
        <GlowFilter fid={id('glow')} blur={2} />
        <GrainFilter fid={id('grain')} freq={0.08} strength={0.3} seed={5} />
      </defs>
      <GroundShadow gid={id('shadow')} cx={136} rx={96} ry={8} />

      {/* tail */}
      <path d="M202 122 C218 118 228 130 230 146 C232 162 224 178 214 184" fill="none" stroke="#2a0a0e" strokeWidth="8" strokeLinecap="round" />
      <path d="M202 122 C218 118 228 130 230 146 C232 162 224 178 214 184" fill="none" stroke="#8a2a30" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      <g fill={`url(#${id('horn')})`}>
        <path d="M223 130 L234 124 L228 136 Z" />
        <path d="M230 148 L240 147 L231 156 Z" />
        <path d="M223 168 L233 172 L222 176 Z" />
      </g>

      <path d={CHIM_FRONT_FAR} fill={`url(#${id('far')})`} />
      <path d={CHIM_HIND_FAR} fill={`url(#${id('far')})`} />
      <path d={CHIM_FRONT_NEAR} fill={`url(#${id('flesh')})`} />
      <path d={CHIM_HIND_NEAR} fill={`url(#${id('flesh')})`} />
      <path d={CHIM_FRONT_NEAR} filter={`url(#${id('grain')})`} />
      <path d={CHIM_HIND_NEAR} filter={`url(#${id('grain')})`} />
      <g fill="none" stroke="#c23a3a" strokeWidth="1.1" opacity="0.55" strokeLinecap="round">
        <path d="M101 166 C103 182 99 200 95 214" />
        <path d="M186 170 C194 182 192 194 196 208" />
      </g>
      <g fill="#d8cfbf">
        <path d="M83 227 L78 229 L87 227 Z" />
        <path d="M188 227 L183 229 L192 227 Z" />
        <path d="M64 227 L60 229 L67 227 Z" />
      </g>

      {/* goat neck (under the mane) */}
      <path d={CHIM_GOAT_NECK} fill={`url(#${id('flesh')})`} />
      <path d="M100 98 C95 86 92 74 93 63" fill="none" stroke="#c23a3a" strokeWidth="1.2" opacity="0.6" />

      {/* body */}
      <path d={CHIM_BODY} fill={`url(#${id('flesh')})`} />
      <path d={CHIM_BODY} fill={`url(#${id('light')})`} />
      <path d={CHIM_BODY} filter={`url(#${id('grain')})`} />
      {/* torn flank with ribs */}
      <ellipse cx={156} cy={128} rx={20} ry={18} fill={`url(#${id('wound')})`} />
      <g fill="none" stroke={`url(#${id('horn')})`} strokeWidth="2.6" strokeLinecap="round">
        <path d="M144 114 C150 124 150 136 146 146" />
        <path d="M153 112 C160 124 160 138 156 148" />
        <path d="M162 113 C169 125 169 138 165 147" />
      </g>
      {/* sinew fibres */}
      <g fill="none" strokeLinecap="round">
        {CHIM_SINEWS.map((d) => (
          <path key={`s${d}`} d={d} stroke="#140406" strokeWidth="3.4" opacity="0.5" transform="translate(-1.5 0)" />
        ))}
        {CHIM_SINEWS.map((d) => (
          <path key={d} d={d} stroke="#c8423e" strokeWidth="1.3" opacity="0.75" />
        ))}
      </g>
      {/* bone spurs on spine */}
      <g fill={`url(#${id('horn')})`} stroke="#3a342c" strokeWidth="0.5">
        {[
          [132, 78, 11],
          [148, 80, 14],
          [163, 86, 12],
          [178, 93, 15],
          [193, 102, 10],
        ].map(([x, y, h]) => (
          <path key={x} d={`M${x - 4} ${y + 3} L${x + 4} ${y - h} L${x + 5} ${y + 3} Z`} />
        ))}
      </g>
      <path d={CHIM_BODY} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="1.4" />

      {/* shaggy wolf mane */}
      <path d={CHIM_MANE} fill={`url(#${id('fur')})`} />
      <path d={CHIM_MANE} filter={`url(#${id('grain')})`} />
      <g fill="none" stroke="#7a6e70" strokeWidth="0.9" opacity="0.6" strokeLinecap="round">
        <path d="M74 94 C80 104 82 116 80 128" />
        <path d="M86 88 C92 100 94 112 92 124" />
        <path d="M98 88 C104 100 104 112 102 124" />
      </g>

      {/* goat head */}
      <path d="M92 46 C88 32 96 20 110 18" fill="none" stroke="#5a5046" strokeWidth="6" strokeLinecap="round" />
      <path d={CHIM_GOAT_HEAD} fill="#544640" />
      <path d={CHIM_GOAT_HEAD} filter={`url(#${id('grain')})`} />
      <path d={CHIM_GOAT_HEAD} fill="none" stroke={`url(#${id('rimFur')})`} strokeWidth="1.2" />
      <path d="M104 58 C112 60 118 66 120 74 C114 72 108 68 103 64 Z" fill="#3a302e" />
      <path d="M74 87 L72 102 L78 92 L81 104 L84 90 L86 82 Z" fill="#2a2226" />
      <ellipse cx={69.5} cy={80} rx={1.4} ry={1} fill="#140c0c" />
      <path d="M72 84 C78 82 84 80 90 76" fill="none" stroke="#2a2020" strokeWidth="0.8" />
      <path
        d="M100 45 C102 28 119 17 133 23 C145 29 147 46 137 54 C131 58 123 56 123 50"
        fill="none"
        stroke={`url(#${id('horn')})`}
        strokeWidth="7.5"
        strokeLinecap="round"
      />
      <g stroke="#6e6455" strokeWidth="0.9" strokeLinecap="round" opacity="0.6" fill="none">
        <path d="M101 36 C104 37 106 38 107 40 M108 27 C110 29 112 31 112 33 M118 21 C119 24 119 26 118 28 M129 21 C128 24 127 26 125 27 M140 31 C137 32 135 33 133 35 M143 44 C140 44 138 44 136 43" />
      </g>
      <ellipse cx={93} cy={54} rx={5} ry={3.4} fill="#e0c040" opacity="0.8" filter={`url(#${id('glow')})`} />
      <ellipse cx={93} cy={54} rx={3} ry={1.8} fill="#ffe680" />
      <rect x={91.3} y={53.5} width={3.4} height={1} fill="#1a1010" />

      {/* wolf head */}
      <path d={CHIM_WOLF} fill={`url(#${id('fur')})`} />
      <path d={CHIM_WOLF} filter={`url(#${id('grain')})`} />
      <path d={CHIM_WOLF} fill="none" stroke={`url(#${id('rimFur')})`} strokeWidth="1.3" />
      <path d="M24 138 L54 140 L40 149 Z" fill="#5a1418" />
      <path d="M24 138 L54 140 L40 149 Z" fill="#e05040" opacity="0.3" />
      <path d="M22 133 L24.5 138 L27 134 L29.5 139 L32 135 L34.5 139.5 L37 136 L40 140 L43 137" fill="#e6dccb" />
      <path d="M36 148 L38.5 143.5 L41 147.5 L43.5 143 L46 146.5" fill="#d8cfbf" />
      <path d="M68 92 L70 104 L74 102 Z" fill="#2a1010" />
      <path d="M40 118 C46 114 54 113 60 115" fill="none" stroke="#0c0809" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx={48} cy={120} rx={6} ry={4} fill="#f0a040" opacity="0.85" filter={`url(#${id('glow')})`} />
      <path d="M44 121 C46 118.5 50 118 53 119.5 C51 122 47 122.5 44 121 Z" fill="#fff0b0" />
      {/* drool / blood */}
      <path d="M42 149 C42 156 44 160 43 165 C41 160 40 155 42 149 Z" fill="#8e1f2a" />
      <g fill="#8e1f2a">
        <path d="M122 172 C122 178 124 182 123 186 C121 182 120 178 122 172 Z" />
        <path d="M150 172 C150 178 152 181 151 186 C149 182 148 178 150 172 Z" />
      </g>
    </PortraitSvg>
  );
};
