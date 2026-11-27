import type { FC, ReactNode } from 'react';
import type { StatusIconId } from '../../../content/artIds';
import type { IconProps } from '../types';
import { INK, IconSvg, LG, RG, gearPath, heartPath, skullPath, starPath, useDefs, type Stop } from './iconBase';

/**
 * Status icons: bold glyphs on a 32x32 grid, tuned for 18-22px.
 * Colour code: buffs gold/ember, debuffs crimson/violet, player powers turquoise,
 * boss mechanics pale/white.
 */

const DEFAULT = 20;

type Tone = 'gold' | 'ember' | 'fire' | 'crimson' | 'violet' | 'turq' | 'pale' | 'green' | 'steel' | 'dark';

const TONES: Record<Tone, readonly Stop[]> = {
  gold: [
    [0, '#fff1c4'],
    [0.45, '#e8c87a'],
    [1, '#9a7430'],
  ],
  ember: [
    [0, '#ffe08a'],
    [0.5, '#f0a040'],
    [1, '#b0501a'],
  ],
  fire: [
    [0, '#ffe08a'],
    [0.45, '#f07a2a'],
    [1, '#a81e1e'],
  ],
  crimson: [
    [0, '#ff8a7a'],
    [0.5, '#c23a3a'],
    [1, '#6a1018'],
  ],
  violet: [
    [0, '#d4bcf6'],
    [0.5, '#8a68bc'],
    [1, '#3a2458'],
  ],
  turq: [
    [0, '#c8fff6'],
    [0.5, '#3fb6a8'],
    [1, '#16605a'],
  ],
  pale: [
    [0, '#ffffff'],
    [0.55, '#e0d8cc'],
    [1, '#8a8290'],
  ],
  green: [
    [0, '#eefaa8'],
    [0.5, '#a4b44e'],
    [1, '#3e4a1a'],
  ],
  steel: [
    [0, '#eef1f5'],
    [0.5, '#a0a6b0'],
    [1, '#4a4e58'],
  ],
  dark: [
    [0, '#3a3046'],
    [1, '#120e18'],
  ],
};

type Fills = Record<Tone, string>;

function Status(props: {
  p: IconProps;
  tones: Tone[];
  defs?: (id: (n: string) => string) => ReactNode;
  children: (t: Fills, u: (n: string) => string) => ReactNode;
}) {
  const { id, u } = useDefs();
  const t = {} as Fills;
  for (const k of props.tones) t[k] = u(k);
  return (
    <IconSvg p={props.p} viewBox="0 0 32 32" defaultSize={DEFAULT}>
      <defs>
        {props.tones.map((k) => (
          <LG key={k} id={id(k)} stops={TONES[k]} />
        ))}
        {props.defs?.(id)}
      </defs>
      <g stroke={INK} strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" paintOrder="stroke">
        {props.children(t, u)}
      </g>
    </IconSvg>
  );
}

/** Two-pass stroke (ink outline + coloured core) for line-based glyph parts. */
function Line(props: { d: string; color: string; w?: number }) {
  const w = props.w ?? 2.4;
  return (
    <>
      <path d={props.d} fill="none" stroke={INK} strokeWidth={w + 2.2} />
      <path d={props.d} fill="none" stroke={props.color} strokeWidth={w} />
    </>
  );
}

const SHIELD = 'M16 3 L27 7 C 27 17.5, 23 24.5, 16 29 C 9 24.5, 5 17.5, 5 7 Z';
const FLAME =
  'M16 2.5 C 19 7.5, 25.5 10.5, 25.5 19 C 25.5 25, 21.5 29.5, 16 29.5 C 10.5 29.5, 6.5 25, 6.5 19 C 6.5 14, 9.5 12, 10.5 7.5 C 12.5 10.5, 13.2 12.5, 14 14 C 15.5 10.5, 15.5 6.5, 16 2.5 Z';
const FLAME_CORE =
  'M16 14 C 18 17, 21 19, 20.5 23 C 20 26, 18 27.5, 16 27.5 C 13.5 27.5, 11.5 25.5, 12 22.5 C 12.5 20, 14.5 19, 14.5 17 C 15.5 18, 16 17, 16 14 Z';

function Fist(props: { fill: string; cuff: string }) {
  return (
    <>
      <path d="M7 13 L7 21 C 7 25, 10 27, 14 27 L19 27 C 23 27, 25.5 24.5, 25.5 21 L25.5 13 Z" fill={props.fill} />
      <rect x="6.5" y="6.5" width="19" height="10.5" rx="3.6" fill={props.fill} />
      <path d="M11.3 7.5 L11.3 14 M16 7.5 L16 14 M20.7 7.5 L20.7 14" fill="none" strokeWidth="1.3" />
      <path d="M6.8 16.5 C 11 15.4, 16.5 16, 19 19.5 C 17.5 21.3, 13 21.4, 8.5 20.8" fill={props.fill} />
      <rect x="10" y="26" width="12.5" height="4" rx="1" fill={props.cuff} />
    </>
  );
}

function Sword(props: { blade: string; hilt: string; transform?: string }) {
  return (
    <g transform={props.transform}>
      <path d="M16 2.5 L18.2 5.5 L18.2 19 L13.8 19 L13.8 5.5 Z" fill={props.blade} />
      <rect x="10" y="18.6" width="12" height="2.8" rx="1" fill={props.hilt} />
      <rect x="14.9" y="21.4" width="2.2" height="5" fill={props.hilt} />
      <circle cx="16" cy="28" r="1.9" fill={props.hilt} />
    </g>
  );
}

const Might: FC<IconProps> = (p) => <Status p={p} tones={['gold', 'ember']}>{(t) => <Fist fill={t.gold} cuff={t.ember} />}</Status>;

const Resolve: FC<IconProps> = (p) => (
  <Status p={p} tones={['gold']}>
    {(t) => (
      <>
        <path d={SHIELD} fill={t.gold} />
        <path d="M14.2 9 h3.6 v4.4 h4.4 v3.6 h-4.4 v4.4 h-3.6 v-4.4 h-4.4 v-3.6 h4.4 Z" fill="#fffbe8" strokeWidth="1.6" />
      </>
    )}
  </Status>
);

const Vulnerable: FC<IconProps> = (p) => (
  <Status p={p} tones={['crimson']}>
    {(t) => (
      <>
        <path d={SHIELD} fill={t.crimson} />
        <path d="M17.5 3.5 L14 10.5 L18.5 15 L13 21 L16 28.5" fill="none" strokeWidth="2.4" />
        <path d="M17.5 3.5 L14 10.5 L18.5 15 L13 21 L16 28.5" fill="none" stroke="#ffd0c8" strokeWidth=".8" />
      </>
    )}
  </Status>
);

const Weak: FC<IconProps> = (p) => (
  <Status p={p} tones={['violet', 'pale']}>
    {(t) => (
      <g transform="rotate(42 16 16)">
        <path d="M12.6 11 L14.8 13.2 L16.4 10.6 L18.4 12.8 L19.4 11.8 L19.4 19.5 L12.6 19.5 Z" fill={t.pale} />
        <path d="M16 0.5 L19.4 4.6 L19.4 7.4 L17.8 9 L16.2 7.6 L14.2 9.2 L12.6 7.4 L12.6 4.6 Z" fill={t.pale} transform="translate(1.6 -1.4) rotate(14 16 5)" />
        <rect x="8.4" y="19" width="15.2" height="3.6" rx="1.2" fill={t.violet} />
        <rect x="14.4" y="22.6" width="3.2" height="5" fill={t.violet} />
        <circle cx="16" cy="28.6" r="2.4" fill={t.violet} />
      </g>
    )}
  </Status>
);

const Brittle: FC<IconProps> = (p) => (
  <Status p={p} tones={['violet']}>
    {(t) => (
      <>
        <rect x="5" y="5" width="22" height="22" rx="2.5" fill={t.violet} />
        <path d="M5 5 L13 13.5 L5 19 Z" fill={INK} stroke="none" />
        <path d="M13 13.5 L27 9 M13 13.5 L20 27 M13 13.5 L11 27 M13 13.5 L24 19" fill="none" stroke="#f4ecff" strokeWidth="1.2" />
        <path d="M24 26 L27.5 29.5 L23.5 30 Z" fill={t.violet} strokeWidth="1.6" />
      </>
    )}
  </Status>
);

const Poison: FC<IconProps> = (p) => (
  <Status p={p} tones={['green']}>
    {(t) => (
      <>
        <path d="M16 2.5 C 20 9.5, 26.5 14.5, 26.5 20.5 C 26.5 26.2, 21.8 30, 16 30 C 10.2 30, 5.5 26.2, 5.5 20.5 C 5.5 14.5, 12 9.5, 16 2.5 Z" fill={t.green} />
        <ellipse cx="12.4" cy="19.5" rx="2.4" ry="2.7" fill={INK} stroke="none" />
        <ellipse cx="19.6" cy="19.5" rx="2.4" ry="2.7" fill={INK} stroke="none" />
        <path d="M16 22 L14.8 24.4 L17.2 24.4 Z" fill={INK} stroke="none" />
        <path d="M11.5 26.5 L20.5 26.5 M13.8 25.6 L13.8 27.4 M16 25.6 L16 27.4 M18.2 25.6 L18.2 27.4" fill="none" strokeWidth="1.1" />
      </>
    )}
  </Status>
);

const Burn: FC<IconProps> = (p) => (
  <Status p={p} tones={['fire']}>
    {(t) => (
      <>
        <path d={FLAME} fill={t.fire} />
        <path d={FLAME_CORE} fill="#fff3b0" stroke="none" />
      </>
    )}
  </Status>
);

const Riposte: FC<IconProps> = (p) => (
  <Status p={p} tones={['gold', 'ember']}>
    {(t) => (
      <>
        <Sword blade={t.gold} hilt={t.ember} transform="rotate(42 16 16) translate(0 -1)" />
        <Line d="M27.5 13 C 29 21, 22 27.5, 13.5 26.5" color="#f0a040" w={2.6} />
        <path d="M15.5 22 L9 26.3 L15.2 30.5 Z" fill={t.ember} strokeWidth="2" />
      </>
    )}
  </Status>
);

const Bulwark: FC<IconProps> = (p) => (
  <Status p={p} tones={['gold']}>
    {(t) => (
      <>
        {[0, 6.8, 13.6].map((dy) => (
          <g key={dy} transform={`translate(0 ${dy})`}>
            <path d="M4 9.5 Q16 3 28 9.5 L28 14.5 Q16 8 4 14.5 Z" fill={t.gold} />
            <circle cx="9" cy="10" r=".9" fill={INK} stroke="none" />
            <circle cx="23" cy="10" r=".9" fill={INK} stroke="none" />
          </g>
        ))}
      </>
    )}
  </Status>
);

const Fortress: FC<IconProps> = (p) => (
  <Status p={p} tones={['gold']}>
    {(t) => (
      <>
        <path d="M8 29 L8 11.5 L5.5 11.5 L5.5 4.5 L10 4.5 L10 7.5 L13.7 7.5 L13.7 4.5 L18.3 4.5 L18.3 7.5 L22 7.5 L22 4.5 L26.5 4.5 L26.5 11.5 L24 11.5 L24 29 Z" fill={t.gold} />
        <path d="M12.8 29 L12.8 23 C 12.8 19.2, 19.2 19.2, 19.2 23 L19.2 29 Z" fill={INK} stroke="none" />
        <rect x="14.9" y="12.5" width="2.2" height="4.5" fill={INK} stroke="none" />
        <path d="M8.5 11.5 L23.5 11.5" fill="none" strokeWidth="1.1" />
      </>
    )}
  </Status>
);

const Fervor: FC<IconProps> = (p) => (
  <Status p={p} tones={['fire', 'ember', 'crimson']}>
    {(t) => (
      <>
        <path d="M16 1 C 19 5.5, 26.5 8, 27 15 C 27.4 19, 25 22, 23 23 L9 23 C 7 22, 4.6 19, 5 15 C 5.5 10, 9.5 8.5, 10.5 4 C 12.5 7.5, 13 9, 14 10.5 C 15 7.5, 15.5 4.5, 16 1 Z" fill={t.fire} />
        <g transform="translate(3.2 5.4) scale(.8)">
          <Fist fill={t.ember} cuff={t.crimson} />
        </g>
      </>
    )}
  </Status>
);

const Charged: FC<IconProps> = (p) => (
  <Status
    p={p}
    tones={['gold']}
    defs={(id) => (
      <RG id={id('orb')} cx={0.4} cy={0.35} r={0.7} stops={[[0, '#5a4870'], [1, '#0e0a14']]} />
    )}
  >
    {(t, u) => (
      <>
        <circle cx="16" cy="16" r="13.2" fill={INK} stroke="none" />
        <circle cx="16" cy="16" r="11.4" fill={u('orb')} stroke={t.gold} strokeWidth="2.4" />
        <path d="M18.5 4.5 L9.5 17.5 L15 17.5 L12.8 27.5 L22.8 13.5 L17.2 13.5 Z" fill={t.gold} strokeWidth="1.8" />
      </>
    )}
  </Status>
);

const Foresight: FC<IconProps> = (p) => (
  <Status p={p} tones={['gold', 'ember']}>
    {(t) => (
      <>
        <rect x="9" y="2.5" width="14" height="19" rx="2" fill={t.gold} transform="rotate(-8 16 12)" />
        <path d="M16 6 L18.5 10 L16 14 L13.5 10 Z" fill={INK} stroke="none" transform="rotate(-8 16 12)" />
        <path d="M3 21 C 8 14, 24 14, 29 21 C 24 28, 8 28, 3 21 Z" fill="#f4ecdc" />
        <circle cx="16" cy="21" r="4.4" fill={t.ember} strokeWidth="1.4" />
        <circle cx="16" cy="21" r="1.8" fill={INK} stroke="none" />
      </>
    )}
  </Status>
);

const Mending: FC<IconProps> = (p) => (
  <Status p={p} tones={['green']}>
    {(t) => (
      <>
        <path d={heartPath(3.5, 4.5, 25, 24)} fill={t.green} />
        <path d="M16 9 L16 26" fill="none" strokeWidth="1.4" />
        <path d="M13.5 11.5 L18.5 13.5 M13.5 15.5 L18.5 17.5 M13.5 19.5 L18.5 21.5" fill="none" stroke="#fffbe0" strokeWidth="1.3" />
      </>
    )}
  </Status>
);

const Ward: FC<IconProps> = (p) => (
  <Status p={p} tones={['gold']}>
    {(t) => (
      <>
        <circle cx="16" cy="16" r="13" fill={t.gold} />
        <circle cx="16" cy="16" r="9.6" fill="none" strokeWidth="1.2" />
        <Line d="M16 8 L16 24.5 M16 15.5 L10.5 9.5 M16 15.5 L21.5 9.5" color="#7fe0d4" w={2.2} />
      </>
    )}
  </Status>
);

const Ascension: FC<IconProps> = (p) => (
  <Status p={p} tones={['gold', 'pale']}>
    {(t) => (
      <>
        <path d="M14.5 21 C 10 20, 5 16, 2.5 8 C 5.5 9.8, 7.5 10, 9.5 11.4 C 8.6 9, 8.6 7, 9.6 5 C 11.6 9.5, 13.6 13.5, 15 16.5 Z" fill={t.pale} />
        <path d="M17.5 21 C 22 20, 27 16, 29.5 8 C 26.5 9.8, 24.5 10, 22.5 11.4 C 23.4 9, 23.4 7, 22.4 5 C 20.4 9.5, 18.4 13.5, 17 16.5 Z" fill={t.pale} />
        <path d="M16 4 L21 11 L18 11 L18 28.5 L14 28.5 L14 11 L11 11 Z" fill={t.gold} />
      </>
    )}
  </Status>
);

const Wrath: FC<IconProps> = (p) => (
  <Status p={p} tones={['crimson', 'pale']}>
    {(t) => (
      <>
        <path d="M9.5 12.5 C 5.5 10.5, 3 6.5, 4 1.5 C 6 4.5, 8.5 6.5, 12.5 8" fill={t.pale} />
        <path d="M22.5 12.5 C 26.5 10.5, 29 6.5, 28 1.5 C 26 4.5, 23.5 6.5, 19.5 8" fill={t.pale} />
        <path d="M16 7.5 C 22.5 7.5, 25.5 12, 25.5 17 C 25.5 23.5, 21 29, 16 29 C 11 29, 6.5 23.5, 6.5 17 C 6.5 12, 9.5 7.5, 16 7.5 Z" fill={t.crimson} />
        <path d="M9.5 15.2 L14.6 17.6 L10.4 19.2 Z M22.5 15.2 L17.4 17.6 L21.6 19.2 Z" fill="#ffd27a" strokeWidth="1.1" />
        <path d="M11 24 L13 22.3 L14.7 24 L16.4 22.3 L18.1 24 L20.6 22.3" fill="none" strokeWidth="1.3" />
      </>
    )}
  </Status>
);

const Lifesteal: FC<IconProps> = (p) => (
  <Status p={p} tones={['pale', 'crimson']}>
    {(t) => (
      <>
        <path d="M3 4 C 10 9, 22 9, 29 4 L29 9 C 22 14, 10 14, 3 9 Z" fill={t.crimson} />
        <path d="M6.5 9.5 L13.5 11.4 C 13 15.5, 11.5 19, 9.4 22.5 C 8.4 19, 7 14.5, 6.5 9.5 Z" fill={t.pale} />
        <path d="M25.5 9.5 L18.5 11.4 C 19 15.5, 20.5 19, 22.6 22.5 C 23.6 19, 25 14.5, 25.5 9.5 Z" fill={t.pale} />
        <path d="M22.6 23.5 C 25 26.5, 26 27.8, 26 29 C 26 30.6, 24.4 31.4, 22.6 31.4 C 20.8 31.4, 19.2 30.6, 19.2 29 C 19.2 27.8, 20.2 26.5, 22.6 23.5 Z" fill={t.crimson} strokeWidth="1.8" />
        <path d="M9.4 22.5 C 9.6 24, 9.8 24.6, 10 25.4" fill="none" stroke="#c23a3a" strokeWidth="1.6" />
      </>
    )}
  </Status>
);

const EmberEngine: FC<IconProps> = (p) => (
  <Status p={p} tones={['turq', 'fire']}>
    {(t) => (
      <>
        <path d={gearPath(16, 16, 14, 10.6, 8)} fill={t.turq} />
        <circle cx="16" cy="16" r="6.4" fill={INK} stroke="none" />
        <path d="M16 9.6 C 18.2 12.4, 20.4 14, 19.9 16.9 C 19.4 19.7, 17.7 20.9, 16 20.9 C 14.3 20.9, 12.4 19.7, 12.2 17.2 C 12 14.8, 13.8 14.2, 14.2 12.2 C 15 13.2, 15.4 13.7, 15.6 14.4 C 16.3 12.6, 16.2 11.2, 16 9.6 Z" fill={t.fire} strokeWidth="1" />
      </>
    )}
  </Status>
);

const PyreSigil: FC<IconProps> = (p) => (
  <Status p={p} tones={['turq', 'fire']}>
    {(t) => (
      <>
        <Line d="M16 3.2 A12.8 12.8 0 1 1 15.99 3.2" color="#3fb6a8" w={2.6} />
        <path d="M16 1 L16 5.5 M16 26.5 L16 31 M1 16 L5.5 16 M26.5 16 L31 16" fill="none" stroke="#c8fff6" strokeWidth="1.6" />
        <g transform="translate(16 16.6) scale(.62) translate(-16 -16)">
          <path d={FLAME} fill={t.fire} strokeWidth="3.4" />
          <path d={FLAME_CORE} fill="#fff3b0" stroke="none" />
        </g>
      </>
    )}
  </Status>
);

const RotBloom: FC<IconProps> = (p) => (
  <Status p={p} tones={['turq', 'pale', 'green']}>
    {(t) => (
      <>
        <rect x="7" y="17" width="3.4" height="10" rx="1" fill={t.pale} />
        <rect x="21.4" y="19" width="3" height="8.5" rx="1" fill={t.pale} />
        <rect x="14.2" y="13" width="3.8" height="15" rx="1.2" fill={t.pale} />
        <path d="M2.5 18.5 C 2.5 11.5, 15 11.5, 15 18.5 Z" fill={t.turq} />
        <path d="M17.5 20.5 C 17.5 14.5, 29 14.5, 29 20.5 Z" fill={t.turq} />
        <path d="M8 14 C 8 4.5, 24.2 4.5, 24.2 14 Z" fill={t.turq} />
        <circle cx="12.5" cy="10" r="1.3" fill={t.green} strokeWidth="1" />
        <circle cx="18.5" cy="8.6" r="1.1" fill={t.green} strokeWidth="1" />
        <circle cx="20" cy="12" r=".9" fill={t.green} strokeWidth="1" />
        <circle cx="6.5" cy="16" r=".9" fill={t.green} strokeWidth="1" />
        <path d="M3 30 L29 30" fill="none" strokeWidth="1.6" />
      </>
    )}
  </Status>
);

const VeilCommunion: FC<IconProps> = (p) => (
  <Status p={p} tones={['turq']}>
    {(t) => (
      <>
        <path d="M3.5 29 C 4.5 18, 8 5.5, 16 3 C 24 5.5, 27.5 18, 28.5 29 C 25.5 27, 22.5 29.5, 20 27.3 C 17.8 29.5, 14.2 29.5, 12 27.3 C 9.5 29.5, 6.5 27, 3.5 29 Z" fill={t.turq} />
        <path d="M8.5 16.5 C 11.8 11.5, 20.2 11.5, 23.5 16.5 C 20.2 21.5, 11.8 21.5, 8.5 16.5 Z" fill="#0e2a28" strokeWidth="1.4" />
        <circle cx="16" cy="16.5" r="3" fill="#e8fffb" stroke="none" />
        <circle cx="16" cy="16.5" r="1.2" fill={INK} stroke="none" />
        <path d="M11 24 L11.6 20.5 M21 24 L20.4 20.5" fill="none" stroke="#16605a" strokeWidth="1" />
      </>
    )}
  </Status>
);

const CinderFamiliar: FC<IconProps> = (p) => (
  <Status p={p} tones={['turq', 'fire']}>
    {(t) => (
      <>
        <Line d="M5 25 A13 13 0 0 1 4.5 11 M27 25 A13 13 0 0 0 27.5 11" color="#3fb6a8" w={2.2} />
        <path d="M16 2.5 C 18 6.5, 24 9, 24 17 C 24 23.5, 20.5 28, 16 28 C 11.5 28, 8 23.5, 8 17 C 8 12, 11 10, 12 6 C 13 9, 14 10, 14.5 11 C 15.5 8.5, 15.8 6, 16 2.5 Z" fill={t.fire} />
        <ellipse cx="13" cy="18.5" rx="1.7" ry="2.3" fill="#e8fffb" strokeWidth="1.4" />
        <ellipse cx="19" cy="18.5" rx="1.7" ry="2.3" fill="#e8fffb" strokeWidth="1.4" />
        <path d="M13.5 23.5 C 15 24.8, 17 24.8, 18.5 23.5" fill="none" strokeWidth="1.2" />
      </>
    )}
  </Status>
);

const ShieldCreed: FC<IconProps> = (p) => (
  <Status p={p} tones={['turq', 'pale']}>
    {(t) => (
      <>
        <path d={starPath(16, 16, 15.2, 10, 10)} fill={t.pale} strokeWidth="1.8" />
        <path d="M16 6 L24 9 C 24 16.5, 21 21.5, 16 25 C 11 21.5, 8 16.5, 8 9 Z" fill={t.turq} />
        <path d="M16 9.5 L16 21" fill="none" stroke="#c8fff6" strokeWidth="1.3" />
      </>
    )}
  </Status>
);

const WarHymn: FC<IconProps> = (p) => (
  <Status p={p} tones={['turq', 'gold']}>
    {(t) => (
      <>
        <path d="M8 4.5 L28.5 4.5 L24 12 L28.5 19.5 L8 19.5 Z" fill={t.turq} />
        <path d="M14 8.5 L18 8.5 L19.5 12 L18 15.5 L14 15.5 L12.5 12 Z" fill="#e8fffb" strokeWidth="1.4" />
        <rect x="5" y="2" width="3.6" height="28.5" rx="1.4" fill={t.gold} />
        <circle cx="6.8" cy="2.6" r="2.2" fill={t.gold} strokeWidth="1.8" />
        <path d="M9 22 C 12 23.5, 13 26, 12 28.5" fill="none" stroke="#c8fff6" strokeWidth="1.4" />
      </>
    )}
  </Status>
);

const BloodPact: FC<IconProps> = (p) => (
  <Status p={p} tones={['turq', 'crimson']}>
    {(t) => (
      <>
        <path d="M3.5 17.5 C 3.5 25, 9 30, 16 30 C 23 30, 28.5 25, 28.5 17.5 C 25 19.8, 20.5 21, 16 21 C 11.5 21, 7 19.8, 3.5 17.5 Z" fill={t.turq} />
        <path d="M9 20.5 L9.8 24 M13.5 21.2 L13.8 25 M18.5 21.2 L18.2 25 M23 20.5 L22.2 24" fill="none" strokeWidth="1.1" />
        <path d="M16 2 C 19 6.5, 20.6 9, 20.6 11.4 C 20.6 14.2, 18.4 16, 16 16 C 13.6 16, 11.4 14.2, 11.4 11.4 C 11.4 9, 13 6.5, 16 2 Z" fill={t.crimson} />
      </>
    )}
  </Status>
);

const Martyrdom: FC<IconProps> = (p) => {
  const thorns = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const x = 16 + 11 * Math.cos(a);
    const y = 15 + 6 * Math.sin(a);
    const ox = 16 + 15.5 * Math.cos(a);
    const oy = 15 + 10.5 * Math.sin(a);
    const nx = -Math.sin(a) * 1.9;
    const ny = Math.cos(a) * 1.9;
    return `M${(x + nx).toFixed(2)} ${(y + ny).toFixed(2)} L${ox.toFixed(2)} ${oy.toFixed(2)} L${(x - nx).toFixed(2)} ${(y - ny).toFixed(2)} Z`;
  }).join(' ');
  return (
    <Status p={p} tones={['turq', 'crimson']}>
      {(t) => (
        <>
          <path d={thorns} fill={t.turq} strokeWidth="1.8" />
          <Line d="M5 15 C 5 8, 27 8, 27 15 C 27 22, 5 22, 5 15 Z" color="#3fb6a8" w={3.6} />
          <path d="M6 13 C 12 18, 20 18, 26 13" fill="none" stroke="#16605a" strokeWidth="1.2" />
          <path d="M12 24 C 13.5 26, 14 27, 14 28 C 14 29.3, 13 30, 12 30 C 11 30, 10 29.3, 10 28 C 10 27, 10.5 26, 12 24 Z" fill={t.crimson} strokeWidth="1.4" />
          <path d="M21 23 C 22.2 24.6, 22.6 25.4, 22.6 26.2 C 22.6 27.2, 21.8 27.8, 21 27.8 C 20.2 27.8, 19.4 27.2, 19.4 26.2 C 19.4 25.4, 19.8 24.6, 21 23 Z" fill={t.crimson} strokeWidth="1.4" />
        </>
      )}
    </Status>
  );
};

const DeathlessVow: FC<IconProps> = (p) => (
  <Status p={p} tones={['turq', 'pale']}>
    {(t) => (
      <>
        <Line d="M7 6 C 7 2, 25 2, 25 6 C 25 10, 7 10, 7 6 Z" color="#3fb6a8" w={2.2} />
        <path d={skullPath(7, 10, 18, 20)} fill={t.pale} />
        <ellipse cx="12.4" cy="19.5" rx="2.5" ry="2.8" fill={INK} stroke="none" />
        <ellipse cx="19.6" cy="19.5" rx="2.5" ry="2.8" fill={INK} stroke="none" />
        <circle cx="12.4" cy="19.5" r="1" fill="#7fe0d4" stroke="none" />
        <circle cx="19.6" cy="19.5" r="1" fill="#7fe0d4" stroke="none" />
        <path d="M16 22.5 L15 24.5 L17 24.5 Z" fill={INK} stroke="none" />
        <path d="M13 27 L13 29.5 M16 27 L16 29.7 M19 27 L19 29.5" fill="none" strokeWidth="1.1" />
      </>
    )}
  </Status>
);

const UndyingFlame: FC<IconProps> = (p) => (
  <Status p={p} tones={['turq']}>
    {(t) => (
      <>
        <path d="M17 2 C 17.5 6, 21 8, 23.5 11.5 C 26.5 15.5, 26.5 21, 24 25 C 22 28.2, 19 30, 16 30 C 11 30, 6.5 26, 6.5 20 C 6.5 16, 8.5 13.5, 10 11 C 10.5 14, 11.5 15.5, 12.5 16.5 C 12 12, 13.5 6.5, 17 2 Z" fill={t.turq} />
        <path d="M16.5 13 C 18.5 16, 21.5 18.5, 21 22.5 C 20.6 25.6, 18.5 27.5, 16 27.5 C 13.5 27.5, 11.5 25.5, 11.8 22.8 C 12 20.5, 13.8 19.6, 14.4 17.4 C 15.4 18.6, 16 19, 16.3 19.8 C 16.9 17.5, 16.8 15.2, 16.5 13 Z" fill="#e8fffb" stroke="none" />
        <circle cx="25" cy="5" r="1.2" fill="#c8fff6" strokeWidth="1" />
        <circle cx="7" cy="7" r=".9" fill="#c8fff6" strokeWidth="1" />
      </>
    )}
  </Status>
);

const GraveFeast: FC<IconProps> = (p) => (
  <Status p={p} tones={['turq', 'crimson']}>
    {(t) => (
      <>
        <path d="M5.5 5.5 L26.5 5.5 C 26.5 13.5, 22 18.5, 16 19 C 10 18.5, 5.5 13.5, 5.5 5.5 Z" fill={t.turq} />
        <ellipse cx="16" cy="5.7" rx="10.5" ry="2.6" fill={t.crimson} strokeWidth="1.6" />
        <path d="M24.5 7 C 25 10, 24.6 12, 24.2 13.4" fill="none" stroke="#c23a3a" strokeWidth="1.6" />
        <rect x="14.2" y="18.5" width="3.6" height="6" fill={t.turq} />
        <path d="M8.5 29.5 C 9.5 26, 12.5 24.5, 16 24.5 C 19.5 24.5, 22.5 26, 23.5 29.5 Z" fill={t.turq} />
        <path d={skullPath(12.6, 9.4, 6.8, 6.6)} fill="#0e2a28" stroke="none" />
        <circle cx="14.6" cy="12.4" r=".9" fill="#c8fff6" stroke="none" />
        <circle cx="17.4" cy="12.4" r=".9" fill="#c8fff6" stroke="none" />
      </>
    )}
  </Status>
);

// ---- boss mechanics (pale / white) ----

const Shroud: FC<IconProps> = (p) => (
  <Status p={p} tones={['pale', 'gold']}>
    {(t) => (
      <>
        <path d="M5 6.5 L27 6.5 C 27.6 15, 28 22, 27.2 28 C 25.3 29.5, 23.6 27, 21.6 28.5 C 19.6 30, 18 27.5, 16 29 C 14 27.5, 12.4 30, 10.4 28.5 C 8.4 27, 6.7 29.5, 4.8 28 C 4 22, 4.4 15, 5 6.5 Z" fill={t.pale} />
        <path d="M10.4 8 C 9.6 15, 11.2 21, 10.4 27.5 M16 8 C 16.8 15, 15.2 21, 16 28 M21.6 8 C 20.8 15, 22.4 21, 21.6 27.5" fill="none" stroke="#8a8290" strokeWidth="1.2" />
        <rect x="2.5" y="3.5" width="27" height="3.4" rx="1.4" fill={t.gold} />
      </>
    )}
  </Status>
);

const Heat: FC<IconProps> = (p) => (
  <Status
    p={p}
    tones={['pale']}
    defs={(id) => (
      <RG
        id={id('core')}
        stops={[
          [0, '#ffffff'],
          [0.3, '#fff3b0'],
          [0.6, '#f07a2a'],
          [1, '#5a0e0e'],
        ]}
      />
    )}
  >
    {(t, u) => (
      <>
        <circle cx="16" cy="16" r="13.5" fill={t.pale} />
        <circle cx="16" cy="16" r="10.5" fill={u('core')} strokeWidth="1.6" />
        <path d="M6 9 L10.5 12 M26 9 L21.5 12 M6 23 L10.5 20 M26 23 L21.5 20 M16 2.5 L16 6" fill="none" strokeWidth="1.5" />
        <path d="M12 15 L15 17 L14 20 M19 12 L18 15 L21 17" fill="none" stroke="#7a1a0a" strokeWidth="1" />
      </>
    )}
  </Status>
);

const Undying: FC<IconProps> = (p) => (
  <Status p={p} tones={['pale']}>
    {(t) => (
      <>
        <path d="M9 15 C 9 21, 12.5 23, 11 30 C 13.4 27.6, 14.6 28.6, 16 31 C 17.4 28.6, 18.6 27.6, 21 30 C 19.5 23, 23 21, 23 15 Z" fill={t.pale} opacity=".75" />
        <path d={skullPath(7.5, 1.5, 17, 18.5)} fill={t.pale} />
        <ellipse cx="12.6" cy="10.6" rx="2.4" ry="2.7" fill={INK} stroke="none" />
        <ellipse cx="19.4" cy="10.6" rx="2.4" ry="2.7" fill={INK} stroke="none" />
        <path d="M16 13.4 L15 15.3 L17 15.3 Z" fill={INK} stroke="none" />
        <path d="M5 26 L5 18 M3 20 L5 17.5 L7 20 M27 26 L27 18 M25 20 L27 17.5 L29 20" fill="none" stroke="#e0d8cc" strokeWidth="1.3" />
      </>
    )}
  </Status>
);

const Brood: FC<IconProps> = (p) => (
  <Status p={p} tones={['pale', 'violet']}>
    {(t) => (
      <>
        <ellipse cx="16" cy="27.5" rx="13" ry="3" fill={t.violet} strokeWidth="1.6" />
        <ellipse cx="16" cy="13" rx="5.6" ry="8" fill={t.pale} />
        <ellipse cx="9.5" cy="19.5" rx="5.6" ry="7.6" fill={t.pale} />
        <ellipse cx="22.5" cy="19.5" rx="5.6" ry="7.6" fill={t.pale} />
        <path d="M8 15 L10 18 L8.5 21 M21 16 L23.5 18.5 L22.5 22 M15 8 L17 11 L15.5 13" fill="none" stroke="#6a4c93" strokeWidth="1.1" />
      </>
    )}
  </Status>
);

export const STATUS_ICONS: Record<StatusIconId, FC<IconProps>> = {
  might: Might,
  resolve: Resolve,
  vulnerable: Vulnerable,
  weak: Weak,
  brittle: Brittle,
  poison: Poison,
  burn: Burn,
  riposte: Riposte,
  bulwark: Bulwark,
  fortress: Fortress,
  fervor: Fervor,
  charged: Charged,
  foresight: Foresight,
  mending: Mending,
  ward: Ward,
  ascension: Ascension,
  wrath: Wrath,
  lifesteal: Lifesteal,
  ember_engine: EmberEngine,
  pyre_sigil: PyreSigil,
  rot_bloom: RotBloom,
  veil_communion: VeilCommunion,
  cinder_familiar: CinderFamiliar,
  shield_creed: ShieldCreed,
  war_hymn: WarHymn,
  blood_pact: BloodPact,
  martyrdom: Martyrdom,
  deathless_vow: DeathlessVow,
  undying_flame: UndyingFlame,
  grave_feast: GraveFeast,
  shroud: Shroud,
  heat: Heat,
  undying: Undying,
  brood: Brood,
};
