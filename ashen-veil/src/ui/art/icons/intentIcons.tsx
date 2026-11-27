import type { FC, ReactNode } from 'react';
import type { IntentIconId } from '../../../content/artIds';
import type { IconProps } from '../types';
import { INK, IconSvg, LG, RG, skullPath, starPath, useDefs } from './iconBase';

/**
 * Enemy intent icons, viewBox 48x48. Each family has a distinct silhouette and colour:
 * attack = crimson-steel downward blade, defend = steel-blue shield, buff = gold chevrons,
 * debuff = violet dripping hex, summon = turquoise portal, charge = white-ember vortex,
 * heal = green-gold cross, unknown = veiled question.
 */

const DEFAULT = 40;

function Intent(props: { p: IconProps; children: ReactNode }) {
  return (
    <IconSvg p={props.p} viewBox="0 0 48 48" defaultSize={DEFAULT}>
      {props.children}
    </IconSvg>
  );
}

/** Downward blade used by every attack-type intent. */
function Blade(props: { u: (n: string) => string; transform?: string }) {
  const { u } = props;
  return (
    <g transform={props.transform} strokeLinejoin="round">
      <circle cx="24" cy="24" r="17" fill={u('aura')} />
      <path d="M19 17.5 L29 17.5 L28 37 L24 46 L20 37 Z" fill={u('blade')} stroke={INK} strokeWidth="1.8" />
      <path d="M24 19 L24 40" stroke="#ffffff" strokeOpacity=".55" strokeWidth="1.1" />
      <path d="M27 19 L26.3 37.5 M21 19 L21.7 37.5" stroke="#8e1f2a" strokeOpacity=".7" strokeWidth="1" />
      <path d="M11.5 14 C 16 15.5, 32 15.5, 36.5 14 L35.5 18.5 C 31 17.6, 17 17.6, 12.5 18.5 Z" fill={u('guard')} stroke={INK} strokeWidth="1.6" />
      <rect x="22" y="6.5" width="4" height="8" rx="1.2" fill="#4a2018" stroke={INK} strokeWidth="1.4" />
      <path d="M22 9 L26 10.2 M22 11.6 L26 12.8" stroke="#c9a35b" strokeWidth=".8" />
      <circle cx="24" cy="5.2" r="3" fill={u('guard')} stroke={INK} strokeWidth="1.4" />
    </g>
  );
}

function BladeDefs(props: { id: (n: string) => string }) {
  const { id } = props;
  return (
    <>
      <LG id={id('blade')} x2={1} y2={0} stops={[[0, '#7a2a30'], [0.35, '#e6e2e6'], [0.6, '#b8b2bc'], [1, '#6a1a22']]} />
      <LG id={id('guard')} stops={[[0, '#e8c87a'], [1, '#6a4f22']]} />
      <RG id={id('aura')} stops={[[0, '#c23a3a', 0.55], [0.6, '#8e1f2a', 0.2], [1, '#8e1f2a', 0]]} />
    </>
  );
}

const SHIELD = 'M24 4 L41 9.5 C 41 26, 34.5 37.5, 24 44.5 C 13.5 37.5, 7 26, 7 9.5 Z';

function ShieldShape(props: { u: (n: string) => string; transform?: string }) {
  const { u } = props;
  return (
    <g transform={props.transform}>
      <path d={SHIELD} fill={u('shield')} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M24 7.5 L37.5 11.8 C 37.5 25, 32.2 34.5, 24 40.5 C 15.8 34.5, 10.5 25, 10.5 11.8 Z" fill="none" stroke="#dce8f4" strokeOpacity=".7" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M24 8 L24 40" stroke="#1e2a38" strokeWidth="1.4" />
      <path d="M13 14 C 13.5 22, 16 29, 20 34" stroke="#ffffff" strokeOpacity=".5" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <circle cx="24" cy="21" r="3.6" fill="#dce8f4" stroke={INK} strokeWidth="1.2" />
    </g>
  );
}

function ShieldDefs(props: { id: (n: string) => string }) {
  return <LG id={props.id('shield')} x2={0.7} y2={1} stops={[[0, '#c8dcf0'], [0.45, '#6a86a4'], [1, '#1c2838']]} />;
}

function Hex(props: { u: (n: string) => string; transform?: string; drips?: boolean }) {
  const { u } = props;
  return (
    <g transform={props.transform} strokeLinejoin="round">
      {props.drips === false ? null : (
        <path
          d="M15 31 C 15 36, 14 39, 15 41 C 15.8 43, 18 42.6, 17.6 40.4 C 17.2 38, 17 35, 17.5 32 Z M24 34 C 24 39, 22.8 42.5, 24 45 C 25 47, 27.2 46.4, 26.6 44 C 26 41.5, 26 38, 26.4 34.5 Z M31.5 31 C 31.8 35, 31 37.5, 31.8 39.4 C 32.6 41.2, 34.6 40.6, 34.2 38.6 C 33.8 36.6, 33.6 34, 33.8 31.5 Z"
          fill={u('hex')}
          stroke={INK}
          strokeWidth="1.4"
        />
      )}
      <circle cx="24" cy="21" r="15" fill={u('hex')} stroke={INK} strokeWidth="2.2" />
      <circle cx="24" cy="21" r="11.5" fill="none" stroke="#d4bcf6" strokeOpacity=".6" strokeWidth="1" />
      <path d={starPath(24, 21.6, 10.5, 4.2, 5)} fill="#e8dcff" stroke={INK} strokeWidth="1.2" />
      <circle cx="24" cy="21.6" r="2.4" fill="#3a2458" />
    </g>
  );
}

function HexDefs(props: { id: (n: string) => string }) {
  return <RG id={props.id('hex')} cx={0.4} cy={0.35} r={0.75} stops={[[0, '#a888d8'], [0.5, '#6a4c93'], [1, '#2a1a3a']]} />;
}

const Attack: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Intent p={p}>
      <defs>
        <BladeDefs id={id} />
      </defs>
      <path d="M7 30 C 11 37, 17 41, 21 42 M41 30 C 37 37, 31 41, 27 42" stroke="#c23a3a" strokeOpacity=".7" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <Blade u={u} />
    </Intent>
  );
};

const Defend: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Intent p={p}>
      <defs>
        <ShieldDefs id={id} />
      </defs>
      <ShieldShape u={u} />
    </Intent>
  );
};

const Buff: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  const chev = 'M7 22 L24 7 L41 22 L41 30 L24 15 L7 30 Z';
  return (
    <Intent p={p}>
      <defs>
        <LG id={id('gold')} stops={[[0, '#fff1c4'], [0.5, '#e8c87a'], [1, '#8a6428']]} />
        <RG id={id('glow')} stops={[[0, '#e8c87a', 0.4], [1, '#e8c87a', 0]]} />
      </defs>
      <circle cx="24" cy="24" r="22" fill={u('glow')} />
      {[0, 10, 20].map((dy, i) => (
        <path key={dy} d={chev} transform={`translate(0 ${dy - 2})`} fill={u('gold')} stroke={INK} strokeWidth="2" strokeLinejoin="round" opacity={1 - i * 0.18} />
      ))}
    </Intent>
  );
};

const Debuff: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Intent p={p}>
      <defs>
        <HexDefs id={id} />
      </defs>
      <Hex u={u} />
    </Intent>
  );
};

const AttackDebuff: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Intent p={p}>
      <defs>
        <BladeDefs id={id} />
        <HexDefs id={id} />
      </defs>
      <Blade u={u} transform="translate(-5 0) scale(1)" />
      <Hex u={u} transform="translate(25 25) scale(.5)" drips={false} />
    </Intent>
  );
};

const AttackDefend: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Intent p={p}>
      <defs>
        <BladeDefs id={id} />
        <ShieldDefs id={id} />
      </defs>
      <Blade u={u} transform="translate(-5 0)" />
      <ShieldShape u={u} transform="translate(25.5 23.5) scale(.5)" />
    </Intent>
  );
};

const Summon: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Intent p={p}>
      <defs>
        <RG id={id('portal')} stops={[[0, '#020606'], [0.55, '#0e3a36'], [0.85, '#3fb6a8'], [1, '#c8fff6']]} />
        <LG id={id('bone')} stops={[[0, '#ffffff'], [0.6, '#d8cfbf'], [1, '#7a7468']]} />
        <LG id={id('wisp')} stops={[[0, '#7fe0d4', 0], [1, '#7fe0d4', 0.85]]} />
      </defs>
      <ellipse cx="24" cy="39" rx="19" ry="6.5" fill={u('portal')} stroke={INK} strokeWidth="1.8" />
      <path d="M14 39 C 13 30, 17 26, 16 20 C 19 24, 20 30, 19 38 Z M34 39 C 35 30, 31 26, 32 20 C 29 24, 28 30, 29 38 Z M21 39 C 21 34, 22 31, 24 28 C 26 31, 27 34, 27 39 Z" fill={u('wisp')} />
      <path d={skullPath(14.5, 4, 19, 21)} fill={u('bone')} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      <ellipse cx="20" cy="14" rx="2.7" ry="3" fill={INK} />
      <ellipse cx="28" cy="14" rx="2.7" ry="3" fill={INK} />
      <circle cx="20" cy="14" r="1.2" fill="#7fe0d4" />
      <circle cx="28" cy="14" r="1.2" fill="#7fe0d4" />
      <path d="M24 17.2 L22.8 19.6 L25.2 19.6 Z" fill={INK} />
      <path d="M20.5 22.5 L20.5 24.6 M24 22.8 L24 24.9 M27.5 22.5 L27.5 24.6" stroke={INK} strokeWidth="1.1" />
    </Intent>
  );
};

const Charge: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  const arm = 'M24 24 C 24 16, 30 9, 40 8 C 34 11, 30 16, 29.5 23 Z';
  return (
    <Intent p={p}>
      <defs>
        <RG id={id('core')} stops={[[0, '#ffffff'], [0.35, '#fff3b0'], [0.7, '#f0a040'], [1, '#d0702a', 0]]} />
        <LG id={id('arm')} x2={1} y2={0} stops={[[0, '#fff8e0'], [1, '#f0a040']]} />
      </defs>
      <circle cx="24" cy="24" r="21" fill={u('core')} opacity=".35" />
      {[0, 90, 180, 270].map((r) => (
        <path key={r} d={arm} transform={`rotate(${r} 24 24)`} fill={u('arm')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      ))}
      <circle cx="24" cy="24" r="6.5" fill={u('core')} />
      <circle cx="24" cy="24" r="3.4" fill="#ffffff" />
      <path d={starPath(8, 9, 3, 0.8, 4)} fill="#fff8e0" />
      <path d={starPath(41, 37, 2.6, 0.7, 4)} fill="#fff8e0" />
      <path d={starPath(39, 13, 1.8, 0.5, 4)} fill="#ffe08a" />
      <path d={starPath(9, 38, 1.8, 0.5, 4)} fill="#ffe08a" />
    </Intent>
  );
};

const Heal: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Intent p={p}>
      <defs>
        <LG id={id('g')} stops={[[0, '#f2ffc0'], [0.5, '#a8c850'], [1, '#4a6a1a']]} />
      </defs>
      <circle cx="24" cy="24" r="20" fill="none" stroke="#c8e070" strokeOpacity=".35" strokeWidth="1.6" />
      <circle cx="24" cy="24" r="15.5" fill="none" stroke="#e8c87a" strokeOpacity=".55" strokeWidth="1.4" />
      <path d="M19.5 9 L28.5 9 L28.5 19.5 L39 19.5 L39 28.5 L28.5 28.5 L28.5 39 L19.5 39 L19.5 28.5 L9 28.5 L9 19.5 L19.5 19.5 Z" fill={u('g')} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M21.5 11.5 L21.5 21.5 L11.5 21.5" stroke="#ffffff" strokeOpacity=".6" strokeWidth="1.3" fill="none" />
    </Intent>
  );
};

const Unknown: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Intent p={p}>
      <defs>
        <LG id={id('veil')} x2={0.6} y2={1} stops={[[0, '#8a7aa8'], [0.5, '#4a3c5e'], [1, '#1a1424']]} />
      </defs>
      <path d="M24 3 C 12 3, 8 15, 8 26 C 8 34, 6 40, 4 45 C 9 43, 12 45, 16 43 C 19 45, 22 44, 24 45.5 C 26 44, 29 45, 32 43 C 36 45, 39 43, 44 45 C 42 40, 40 34, 40 26 C 40 15, 36 3, 24 3 Z" fill={u('veil')} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M17.5 17 C 17.5 11, 30.5 11, 30.5 18 C 30.5 23, 24.5 23.5, 24.5 28.5" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d="M17.5 17 C 17.5 11, 30.5 11, 30.5 18 C 30.5 23, 24.5 23.5, 24.5 28.5" fill="none" stroke="#efe8f8" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="24.5" cy="35" r="2.8" fill="#efe8f8" stroke={INK} strokeWidth="1.4" />
    </Intent>
  );
};

export const INTENT_ICONS: Record<IntentIconId, FC<IconProps>> = {
  attack: Attack,
  defend: Defend,
  buff: Buff,
  debuff: Debuff,
  attack_debuff: AttackDebuff,
  attack_defend: AttackDefend,
  summon: Summon,
  charge: Charge,
  heal: Heal,
  unknown: Unknown,
};
