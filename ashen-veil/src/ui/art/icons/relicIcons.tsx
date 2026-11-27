import type { FC, ReactNode } from 'react';
import type { RelicIconId } from '../../../content/artIds';
import type { IconProps } from '../types';
import { INK, IconSvg, LG, RG, heartPath, scallopPath, skullPath, starPath, useDefs } from './iconBase';

/**
 * Relic icons: small painted objects, viewBox 64x64, tuned for 36-44px on a dark bar.
 * Each relic sits on a faint coloured halo with a contact shadow so it reads on any panel.
 */

const DEFAULT = 44;

// Shared material stops
const GOLD: readonly [number, string][] = [
  [0, '#fff1c4'],
  [0.35, '#e8c87a'],
  [0.7, '#c9a35b'],
  [1, '#6a4f22'],
];
const IRON: readonly [number, string][] = [
  [0, '#b9bec6'],
  [0.45, '#6f7480'],
  [1, '#24262e'],
];
const BRONZE: readonly [number, string][] = [
  [0, '#d9a866'],
  [0.45, '#8a6034'],
  [1, '#2a1a0c'],
];
const BONE: readonly [number, string][] = [
  [0, '#f6efe0'],
  [0.55, '#d8cfbf'],
  [1, '#8a7f6c'],
];
const CRIMSON: readonly [number, string][] = [
  [0, '#ff9a8a'],
  [0.4, '#c23a3a'],
  [1, '#4a0a12'],
];
const EMBER: readonly [number, string][] = [
  [0, '#fff3b0'],
  [0.35, '#f0a040'],
  [0.75, '#d0702a'],
  [1, '#6a240a'],
];

function Relic(props: { p: IconProps; glow: string; children: ReactNode; shadow?: boolean }) {
  const { id, u } = useDefs();
  return (
    <IconSvg p={props.p} viewBox="0 0 64 64" defaultSize={DEFAULT}>
      <defs>
        <RG
          id={id('halo')}
          stops={[
            [0, props.glow, 0.42],
            [0.5, props.glow, 0.14],
            [1, props.glow, 0],
          ]}
        />
      </defs>
      <circle cx="32" cy="32" r="31" fill={u('halo')} />
      {props.shadow === false ? null : <ellipse cx="32" cy="57.5" rx="17" ry="3" fill="#000" opacity="0.5" />}
      {props.children}
    </IconSvg>
  );
}

const OathboundAegis: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  const rivets = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    return <circle key={i} cx={32 + 17 * Math.cos(a)} cy={29 + 17 * Math.sin(a)} r="1.1" fill="#f3d898" stroke={INK} strokeWidth=".5" />;
  });
  return (
    <Relic p={p} glow="#e8c87a">
      <defs>
        <RG id={id('steel')} cx={0.38} cy={0.32} r={0.75} stops={IRON} />
        <LG id={id('rim')} stops={GOLD} x2={1} />
        <RG id={id('boss')} cx={0.35} cy={0.3} r={0.75} stops={GOLD} />
        <LG id={id('rib')} x2={1} y2={0} stops={[[0, '#5e1018'], [0.5, '#c23a3a'], [1, '#7a1820']]} />
      </defs>
      <circle cx="32" cy="29" r="22.5" fill={INK} />
      <circle cx="32" cy="29" r="20" fill={u('steel')} stroke={u('rim')} strokeWidth="3.2" />
      <circle cx="32" cy="29" r="12" fill="none" stroke="#2a2c34" strokeWidth="1.4" opacity=".7" />
      <path d="M19 21 q3 -2.5 6 0 M39 38 q3 1 4 4.5 M24 39 q-2 1 -2 3" stroke="#22242a" strokeWidth="1.3" fill="none" />
      <path d="M45 14 l-4 6 l2.5 3 l-5 5.5" stroke={INK} strokeWidth="1.4" fill="none" strokeLinejoin="round" />
      {rivets}
      <circle cx="32" cy="29" r="5.5" fill={u('boss')} stroke="#3a2a10" strokeWidth="1" />
      <path d="M15.5 22 A17.5 17.5 0 0 1 27 12" stroke="#fff" strokeOpacity=".5" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M8.5 41 C 22 35, 40 26, 55 16.5 L 58 22.5 C 43 31.5, 25 40.5, 11.5 47 Z" fill={u('rib')} stroke="#2a0a0e" strokeWidth="1" />
      <path d="M12.5 45.5 L 8.5 59 L 13.5 55.5 L 16.5 60.5 L 18 44 Z" fill="#9a2430" stroke="#2a0a0e" strokeWidth="1" strokeLinejoin="round" />
      <path d="M12 42.5 C 24 37, 40 28.5, 54.5 19.2" stroke="#ff9a8a" strokeOpacity=".55" strokeWidth=".9" fill="none" />
      <path d="M20 41.5 l2 -1 M25 39 l2.5 -1.3 M31 36 l2 -1 M37 32.8 l2.4 -1.3 M43 29.3 l2 -1.1" stroke="#e8c87a" strokeWidth=".9" strokeLinecap="round" />
    </Relic>
  );
};

const CinderedGrimoire: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#f0a040">
      <defs>
        <LG id={id('leather')} x2={1} y2={1} stops={[[0, '#7a3c26'], [0.6, '#4a2014'], [1, '#22100a']]} />
        <LG id={id('page')} stops={[[0, '#f1e6cf'], [1, '#a8977a']]} />
        <RG id={id('sigil')} stops={[[0, '#fff3b0', 1], [0.4, '#f0a040', 0.8], [1, '#d0702a', 0]]} />
      </defs>
      <path d="M40 14 C 35 9, 45 6, 40 1" stroke="#b8b2bc" strokeOpacity=".22" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M40 14 C 35 9, 45 6, 40 1" stroke="#d8d2dc" strokeOpacity=".35" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M47 17 C 45 12, 51 10, 48.5 5.5" stroke="#b8b2bc" strokeOpacity=".2" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      <path d="M12 22 L42 14 L50 44 L20 52 Z" fill={INK} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M42 14 L46 18 L54 48 L50 44 Z" fill={u('page')} stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      <path d="M20 52 L50 44 L54 48 L24 56 Z" fill={u('page')} stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      <path d="M44 17.5 L51.5 46 M46 18.5 L53 47 M24 54 L51 46.8" stroke="#7a6a52" strokeWidth=".5" />
      <path d="M12 22 L42 14 L50 44 L20 52 Z" fill={u('leather')} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M12 22 C 10 32, 15 44, 20 52" stroke="#2a120a" strokeWidth="3" fill="none" />
      <path d="M13 21.5 L18 20.2 L14 25.5 Z M42 14 L36.5 15.5 L41.2 19.5 Z M50 44 L44.5 45.5 L48.8 39.5 Z M20 52 L25.5 50.5 L20.2 47 Z" fill="#c9a35b" stroke={INK} strokeWidth=".5" />
      <circle cx="31" cy="33" r="11" fill={u('sigil')} opacity=".55" />
      <circle cx="31" cy="33" r="7" fill="none" stroke="#f0a040" strokeWidth="1.4" />
      <path d="M31 26.5 L37 37 L25 37 Z" fill="none" stroke="#ffd27a" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="31" cy="33.5" r="1.6" fill="#fff3b0" />
      <path d="M33 15 L42 14 L44 21" stroke="#d0702a" strokeWidth="3" opacity=".45" fill="none" />
      <path d="M33 15 L42 14 L44 21" stroke="#ffb04a" strokeWidth="1.1" fill="none" />
      <path d="M36 15.5 l1 2.5 l2 -1 l1.5 3" stroke={INK} strokeWidth=".9" fill="none" />
      <circle cx="46" cy="9" r="1" fill="#ffcf6a" />
      <circle cx="37" cy="7" r=".8" fill="#ffcf6a" />
      <circle cx="51" cy="13" r=".7" fill="#ff9a40" />
    </Relic>
  );
};

const OssuaryHeart: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  const ribs = [13, 20.5, 28, 35.5].map((y, i) => {
    const spread = 21 - Math.abs(i - 1.2) * 2.2;
    const l = `M30.5 ${y} C ${30.5 - spread * 0.7} ${y - 3}, ${32 - spread * 1.05} ${y + 4}, ${32 - spread} ${y + 13}`;
    const r = `M33.5 ${y} C ${33.5 + spread * 0.7} ${y - 3}, ${32 + spread * 1.05} ${y + 4}, ${32 + spread} ${y + 13}`;
    return (
      <g key={y}>
        <path d={l} stroke={INK} strokeWidth="4.6" fill="none" strokeLinecap="round" />
        <path d={r} stroke={INK} strokeWidth="4.6" fill="none" strokeLinecap="round" />
        <path d={l} stroke={u('bone')} strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d={r} stroke={u('bone')} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      </g>
    );
  });
  return (
    <Relic p={p} glow="#c23a3a">
      <defs>
        <LG id={id('bone')} stops={BONE} />
        <RG id={id('heart')} cx={0.38} cy={0.35} r={0.7} stops={CRIMSON} />
        <RG id={id('pulse')} stops={[[0, '#ff6a5a', 0.55], [1, '#c23a3a', 0]]} />
      </defs>
      {[7, 12.5, 18, 23.5, 29, 34.5, 40, 45.5, 51].map((y) => (
        <rect key={y} x="29.3" y={y} width="5.4" height="4.4" rx="1.6" fill={u('bone')} stroke={INK} strokeWidth="1" />
      ))}
      {ribs}
      <circle cx="32" cy="34" r="14" fill={u('pulse')} />
      <path d={heartPath(20.5, 23, 23, 22)} fill={u('heart')} stroke={INK} strokeWidth="1.5" />
      <path d="M24.5 28 C 25.5 26, 27.5 25.5, 29 26.5" stroke="#ffd0c8" strokeOpacity=".75" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <path d="M32 26.5 L32 21 M29 25 C 27 22, 27 20, 28 18" stroke="#6a1018" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </Relic>
  );
};

const BlackenedHeart: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  const cracks = 'M24 18 L27 25 L23 31 L28 38 M40 17 L37 24 L42 30 L38 37 L33 45 M31 22 L30.5 30 L34 34 M18 28 L22 30';
  return (
    <Relic p={p} glow="#d0702a">
      <defs>
        <RG id={id('coal')} cx={0.35} cy={0.3} r={0.75} stops={[[0, '#4a4248'], [0.45, '#1a1416'], [1, '#050405']]} />
      </defs>
      <path d={heartPath(10, 12, 44, 42)} fill={u('coal')} stroke="#000" strokeWidth="1.6" />
      <path d={cracks} stroke="#d0702a" strokeWidth="3" opacity=".45" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <path d={cracks} stroke="#ffb04a" strokeWidth="1.2" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M15 21 C 16 17, 19 15, 23 15" stroke="#fff" strokeOpacity=".25" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <circle cx="44" cy="12" r="1" fill="#ffcf6a" />
      <circle cx="49" cy="18" r=".7" fill="#ff9a40" />
    </Relic>
  );
};

const EmberCompass: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  const ticks = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8;
    const big = i % 4 === 0;
    const r1 = big ? 12.5 : 14;
    return (
      <line
        key={i}
        x1={32 + r1 * Math.cos(a)}
        y1={35 + r1 * Math.sin(a)}
        x2={32 + 16 * Math.cos(a)}
        y2={35 + 16 * Math.sin(a)}
        stroke={big ? '#e8c87a' : '#8a7f6c'}
        strokeWidth={big ? 1.4 : 0.8}
      />
    );
  });
  return (
    <Relic p={p} glow="#f0a040">
      <defs>
        <LG id={id('brass')} x2={1} y2={1} stops={BRONZE} />
        <RG id={id('face')} cx={0.4} cy={0.35} stops={[[0, '#2e2832'], [1, '#0e0c10']]} />
        <RG id={id('flame')} cx={0.5} cy={0.75} r={0.7} stops={EMBER} />
      </defs>
      <circle cx="32" cy="10" r="4" fill="none" stroke={INK} strokeWidth="4" />
      <circle cx="32" cy="10" r="4" fill="none" stroke="#c9a35b" strokeWidth="2" />
      <circle cx="32" cy="35" r="21" fill={u('brass')} stroke={INK} strokeWidth="1.6" />
      <circle cx="32" cy="35" r="17" fill={u('face')} stroke="#2a1a0c" strokeWidth="1" />
      {ticks}
      <g transform="rotate(35 32 35)">
        <path d="M30.4 36 L32 51 L33.6 36 Z" fill="#6b6670" stroke={INK} strokeWidth=".7" />
        <path d="M32 17 C 35.5 23, 37.5 27, 35.3 32 C 34.8 34, 33.6 35.3, 32 35.6 C 30.4 35.3, 29.2 34, 28.7 32 C 26.5 27, 28.5 23, 32 17 Z" fill={u('flame')} stroke="#5a1a06" strokeWidth=".8" />
        <path d="M32 25 C 33.5 28, 34 30.5, 32 33.5 C 30 30.5, 30.5 28, 32 25 Z" fill="#fff3b0" />
      </g>
      <circle cx="32" cy="35" r="2.1" fill="#e8c87a" stroke={INK} strokeWidth=".8" />
      <path d="M19 28 A14 14 0 0 1 28 21" stroke="#fff" strokeOpacity=".3" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </Relic>
  );
};

const IronLocket: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#b9bec6">
      <defs>
        <RG id={id('iron')} cx={0.38} cy={0.3} r={0.8} stops={IRON} />
        <RG id={id('gem')} cx={0.35} cy={0.3} r={0.7} stops={CRIMSON} />
      </defs>
      {[3, 7.5, 12].map((y, i) => (
        <ellipse key={y} cx="32" cy={y + 1} rx={i % 2 ? 1.4 : 2.4} ry="2.6" fill="none" stroke="#8a8f98" strokeWidth="1.3" />
      ))}
      <circle cx="32" cy="17.5" r="2.8" fill="none" stroke={INK} strokeWidth="3.4" />
      <circle cx="32" cy="17.5" r="2.8" fill="none" stroke="#9aa0a8" strokeWidth="1.6" />
      <rect x="15" y="31" width="3" height="8" rx="1" fill="#4a4e58" stroke={INK} strokeWidth=".8" />
      <ellipse cx="32" cy="37" rx="15.5" ry="18" fill={u('iron')} stroke={INK} strokeWidth="1.6" />
      <ellipse cx="32" cy="37" rx="12" ry="14.5" fill="none" stroke="#2a2c34" strokeWidth="1.2" />
      <ellipse cx="32" cy="37" rx="12" ry="14.5" fill="none" stroke="#d8dce2" strokeOpacity=".35" strokeWidth=".6" transform="translate(-.6 -.6)" />
      <path d="M32 26 C 28 29, 27 32, 32 33 C 37 32, 36 29, 32 26 Z M32 48 C 28 45, 27 42, 32 41 C 37 42, 36 45, 32 48 Z M22.5 37 C 25.5 33.5, 28 33.5, 28 37 C 28 40.5, 25.5 40.5, 22.5 37 Z M41.5 37 C 38.5 33.5, 36 33.5, 36 37 C 36 40.5, 38.5 40.5, 41.5 37 Z" fill="none" stroke="#c9c0b0" strokeOpacity=".7" strokeWidth=".9" />
      <circle cx="32" cy="37" r="3.6" fill={u('gem')} stroke={INK} strokeWidth=".9" />
      <circle cx="31" cy="36" r="1" fill="#fff" opacity=".7" />
      <path d="M21 28 C 23 24, 26 22, 29 21.3" stroke="#fff" strokeOpacity=".45" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </Relic>
  );
};

const WayfarerLantern: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#f0c060">
      <defs>
        <RG id={id('glass')} cx={0.5} cy={0.58} r={0.6} stops={[[0, '#fff6d8'], [0.35, '#ffd27a'], [0.75, '#d0802a'], [1, '#6a3410']]} />
        <LG id={id('iron')} x2={1} y2={0} stops={[[0, '#1a161c'], [0.5, '#5a5460'], [1, '#1a161c']]} />
        <RG id={id('flame')} cx={0.5} cy={0.7} r={0.6} stops={[[0, '#ffffff'], [0.4, '#fff3b0'], [1, '#f0a040']]} />
      </defs>
      <path d="M25 13 C 25 3, 39 3, 39 13" fill="none" stroke={INK} strokeWidth="4" />
      <path d="M25 13 C 25 3, 39 3, 39 13" fill="none" stroke="#6b6670" strokeWidth="2" />
      <path d="M21.5 19 L42.5 19 L38 12 L26 12 Z" fill={u('iron')} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="20.5" y="19" width="23" height="27" rx="2" fill={u('glass')} stroke={INK} strokeWidth="1.2" />
      <path d="M32 26 C 35.5 31, 36 35, 32 40 C 28 35, 28.5 31, 32 26 Z" fill={u('flame')} />
      <path d="M21.5 19 L21.5 46 M32 19 L32 26 M32 40.5 L32 46 M42.5 19 L42.5 46" stroke={INK} strokeWidth="3.4" />
      <path d="M21.5 19 L21.5 46 M32 19 L32 26 M32 40.5 L32 46 M42.5 19 L42.5 46" stroke="#4a4450" strokeWidth="1.6" />
      <rect x="19" y="17.5" width="26" height="3" rx="1" fill="#3a3440" stroke={INK} strokeWidth=".9" />
      <path d="M18.5 46 L45.5 46 L42.5 52.5 L21.5 52.5 Z" fill={u('iron')} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M24 22 L24 42" stroke="#fff" strokeOpacity=".4" strokeWidth="1.3" strokeLinecap="round" />
    </Relic>
  );
};

const RustedSpur: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  const near = 'M9 17 C 6 36, 14 46, 23 46 C 30 46, 35 40, 36 33';
  const far = 'M36 33 C 37 26, 36 20, 34 15';
  return (
    <Relic p={p} glow="#d0702a">
      <defs>
        <LG id={id('rust')} x2={1} y2={1} stops={[[0, '#d08050'], [0.5, '#8a4426'], [1, '#3a160a']]} />
        <RG id={id('rowel')} cx={0.4} cy={0.35} r={0.7} stops={[[0, '#e09a60'], [0.6, '#8a4426'], [1, '#3a160a']]} />
      </defs>
      <path d={far} fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <path d={far} fill="none" stroke="#5a2812" strokeWidth="4.4" strokeLinecap="round" />
      <path d={near} fill="none" stroke={INK} strokeWidth="7.5" strokeLinecap="round" />
      <path d={near} fill="none" stroke={u('rust')} strokeWidth="5" strokeLinecap="round" />
      <path d="M8.5 22 C 8 36, 15 43.5, 23 43.5" fill="none" stroke="#f0b080" strokeOpacity=".45" strokeWidth="1.1" />
      <rect x="5.5" y="12" width="7" height="7" rx="1.5" fill="#6a3418" stroke={INK} strokeWidth="1.1" />
      <circle cx="9" cy="15.5" r="1.3" fill="#d8a070" stroke={INK} strokeWidth=".5" />
      <circle cx="17" cy="42" r="1" fill="#3a160a" />
      <circle cx="29" cy="42.5" r=".9" fill="#3a160a" />
      <path d="M27 44 L42 37" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d="M27 44 L42 37" stroke={u('rust')} strokeWidth="3.4" strokeLinecap="round" />
      <path d={starPath(47.5, 34, 12.5, 4.8, 8, -90)} fill={u('rowel')} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="47.5" cy="34" r="3.2" fill="#5a2812" stroke={INK} strokeWidth="1" />
      <circle cx="47.5" cy="34" r="1.2" fill="#e09a60" />
      <circle cx="43" cy="29" r=".9" fill="#3a160a" />
      <circle cx="52" cy="38" r=".8" fill="#3a160a" />
    </Relic>
  );
};

const CrackedHourglass: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#e8c87a">
      <defs>
        <LG id={id('wood')} stops={[[0, '#8a6034'], [1, '#2a1a0c']]} />
        <LG id={id('sand')} stops={GOLD} />
        <LG id={id('glass')} x2={1} y2={0} stops={[[0, '#cfe8ea', 0.35], [0.5, '#cfe8ea', 0.08], [1, '#cfe8ea', 0.3]]} />
      </defs>
      <rect x="18" y="12" width="3" height="40" fill="#3a2a18" stroke={INK} strokeWidth=".9" />
      <rect x="43" y="12" width="3" height="40" fill="#3a2a18" stroke={INK} strokeWidth=".9" />
      <path d="M23 13 C 23 24, 30.5 28, 30.5 32 C 30.5 36, 23 40, 23 51 L41 51 C 41 40, 33.5 36, 33.5 32 C 33.5 28, 41 24, 41 13 Z" fill={u('glass')} stroke="#d8e8ea" strokeOpacity=".75" strokeWidth="1.1" />
      <path d="M25.2 20 C 26.5 25, 30.6 28.5, 31.2 31 L32.8 31 C 33.4 28.5, 37.5 25, 38.8 20 Z" fill={u('sand')} />
      <path d="M24 51 C 25.5 45, 30 42.5, 32 41.5 C 34 42.5, 38.5 45, 40 51 Z" fill={u('sand')} />
      <line x1="32" y1="31" x2="32" y2="42" stroke="#e8c87a" strokeWidth=".9" />
      <path d="M25 15 L28.5 18.5 L26.5 21.5 L30 24.5 M28.5 18.5 L31.5 17" stroke="#fff" strokeWidth=".9" fill="none" strokeLinejoin="round" />
      <path d="M38 41 L35.5 44.5 L37.5 47" stroke="#fff" strokeOpacity=".7" strokeWidth=".8" fill="none" />
      <rect x="15" y="8" width="34" height="5.5" rx="1.5" fill={u('wood')} stroke={INK} strokeWidth="1.2" />
      <rect x="15" y="50.5" width="34" height="5.5" rx="1.5" fill={u('wood')} stroke={INK} strokeWidth="1.2" />
      <path d="M17 9.5 L47 9.5 M17 52 L47 52" stroke="#c9a35b" strokeOpacity=".6" strokeWidth=".8" />
      <path d="M25 22 C 26 26, 28 28, 29 29" stroke="#fff" strokeOpacity=".5" strokeWidth="1" fill="none" />
    </Relic>
  );
};

const GildedTooth: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  const roots = 'M25 19 C 23.5 14, 22 10, 24 8.5 C 26.5 7, 29 11, 30.5 16.5 M39 19 C 40.5 14, 42 10, 40 8.5 C 37.5 7, 35 11, 33.5 16.5';
  return (
    <Relic p={p} glow="#e8c87a">
      <defs>
        <LG id={id('gold')} x2={1} y2={0.3} stops={GOLD} />
        <LG id={id('root')} stops={[[0, '#6a4f22'], [1, '#b08a44']]} />
      </defs>
      <path d={roots} fill="none" stroke={INK} strokeWidth="5.4" strokeLinecap="round" />
      <path d={roots} fill="none" stroke={u('root')} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M21.5 19 C 21.5 15, 42.5 15, 42.5 19 C 43 29, 41.5 37, 38 44.5 C 36.5 48, 34.5 52, 32 56.5 C 29.5 52, 27.5 48, 26 44.5 C 22.5 37, 21 29, 21.5 19 Z" fill={u('gold')} stroke={INK} strokeWidth="1.6" />
      <path d="M21.6 21 C 27 23.5, 37 23.5, 42.4 21" stroke="#6a4f22" strokeWidth="1.1" fill="none" />
      <path d="M25 24 C 25 32, 27 40, 30.5 49" stroke="#fff" strokeOpacity=".75" strokeWidth="1.7" fill="none" strokeLinecap="round" />
      <path d="M38.5 28 l-2.2 2.6 l1.6 1.8" stroke="#6a4f22" strokeWidth="1" fill="none" />
      <path d={starPath(43.5, 33, 3.6, 0.9, 4, -90)} fill="#fff" opacity=".95" />
      <path d={starPath(19, 40, 2.4, 0.6, 4, -90)} fill="#fff1c4" opacity=".8" />
    </Relic>
  );
};

const WitchEyePendant: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#3fb6a8">
      <defs>
        <LG id={id('silver')} x2={1} y2={1} stops={[[0, '#e6eaef'], [0.5, '#8a909a'], [1, '#2a2c34']]} />
        <RG id={id('iris')} cx={0.45} cy={0.4} r={0.6} stops={[[0, '#d8fff8'], [0.35, '#7fe0d4'], [0.75, '#2a8f86'], [1, '#0e3a36']]} />
        <RG id={id('sclera')} stops={[[0, '#efe8d8'], [1, '#9a9080']]} />
      </defs>
      <path d="M14 4 L32 19 L50 4" fill="none" stroke="#8a909a" strokeWidth="1.2" strokeDasharray="2 1.4" />
      <circle cx="32" cy="20" r="2.6" fill="none" stroke={INK} strokeWidth="3.2" />
      <circle cx="32" cy="20" r="2.6" fill="none" stroke="#c0c6ce" strokeWidth="1.5" />
      <path d="M32 22 L49 37 L32 54 L15 37 Z" fill={u('silver')} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M32 25.5 L45.5 37 L32 50.5 L18.5 37 Z" fill="#14181c" stroke="#2a2c34" strokeWidth=".8" strokeLinejoin="round" />
      <path d="M20 37 C 25 30.5, 39 30.5, 44 37 C 39 43.5, 25 43.5, 20 37 Z" fill={u('sclera')} stroke={INK} strokeWidth="1" />
      <circle cx="32" cy="37" r="5.6" fill={u('iris')} stroke={INK} strokeWidth=".8" />
      <ellipse cx="32" cy="37" rx="1.3" ry="4.4" fill={INK} />
      <circle cx="30.2" cy="35.2" r="1.1" fill="#fff" opacity=".85" />
      <path d="M32 54 L32 58" stroke="#8a909a" strokeWidth="1" />
      <path d="M32 57 C 34 59.5, 34 61, 32 62 C 30 61, 30 59.5, 32 57 Z" fill="#3fb6a8" stroke={INK} strokeWidth=".7" />
      <path d="M22 30 L30 23.5" stroke="#fff" strokeOpacity=".55" strokeWidth="1.1" strokeLinecap="round" />
    </Relic>
  );
};

const GraveMossCharm: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  const bone = (fill: string, stroke?: string, sw?: number) => (
    <g fill={fill} stroke={stroke} strokeWidth={sw}>
      <rect x="12" y="29.6" width="40" height="4.8" rx="1.5" />
      <circle cx="12" cy="29.5" r="3.6" />
      <circle cx="12" cy="34.5" r="3.6" />
      <circle cx="52" cy="29.5" r="3.6" />
      <circle cx="52" cy="34.5" r="3.6" />
    </g>
  );
  return (
    <Relic p={p} glow="#9aa84a">
      <defs>
        <LG id={id('bone')} stops={BONE} />
        <RG id={id('moss')} cx={0.4} cy={0.35} r={0.7} stops={[[0, '#c8d86a'], [0.5, '#6b7a3a'], [1, '#2a3214']]} />
      </defs>
      <g transform="rotate(45 32 32)">
        {bone(INK, INK, 3)}
        {bone(u('bone'))}
      </g>
      <g transform="rotate(-45 32 32)">
        {bone(INK, INK, 3)}
        {bone(u('bone'))}
        <path d="M14 30 L50 30" stroke="#fff" strokeOpacity=".5" strokeWidth="1" />
      </g>
      <circle cx="26" cy="29" r="6.5" fill={u('moss')} stroke={INK} strokeWidth="1.1" />
      <circle cx="37" cy="27.5" r="6" fill={u('moss')} stroke={INK} strokeWidth="1.1" />
      <circle cx="31.5" cy="35.5" r="6.5" fill={u('moss')} stroke={INK} strokeWidth="1.1" />
      <path d="M25 31 L38 34 M24.5 34 L38.5 30.5" stroke="#8a6a3a" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M25 31 L38 34 M24.5 34 L38.5 30.5" stroke="#c8a06a" strokeWidth=".6" strokeLinecap="round" />
      <circle cx="24" cy="26" r="1.2" fill="#d8e88a" opacity=".8" />
      <circle cx="36" cy="25" r="1" fill="#d8e88a" opacity=".8" />
      <path d="M32 41 L32 50" stroke="#8a6a3a" strokeWidth="1" />
      <path d={skullPath(28.5, 49, 7, 7.5)} fill={u('bone')} stroke={INK} strokeWidth=".9" />
      <circle cx="30.5" cy="52.6" r="1" fill={INK} />
      <circle cx="33.5" cy="52.6" r="1" fill={INK} />
    </Relic>
  );
};

const BrokenCrown: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#e8c87a">
      <defs>
        <LG id={id('gold')} x2={0.4} y2={1} stops={GOLD} />
        <RG id={id('gem')} cx={0.35} cy={0.3} r={0.7} stops={CRIMSON} />
      </defs>
      <g transform="rotate(-9 32 38)">
        <path d="M13 41 L10 20 L20.5 30.5 L26 13 L31 28.5 L34.5 23.5 L36 27 L38 21.5 L43 30.5 L54 20 L51 41 Z" fill={u('gold')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M12.5 40.5 L51.5 40.5 L49.5 50 L14.5 50 Z" fill={u('gold')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M14 43 L50 43" stroke="#fff4cf" strokeOpacity=".6" strokeWidth=".9" />
        <circle cx="10" cy="19.5" r="2.2" fill="#efe8d8" stroke={INK} strokeWidth=".8" />
        <circle cx="26" cy="12.5" r="2.2" fill="#efe8d8" stroke={INK} strokeWidth=".8" />
        <circle cx="54" cy="19.5" r="2.2" fill="#efe8d8" stroke={INK} strokeWidth=".8" />
        <circle cx="22" cy="45.5" r="2.6" fill={u('gem')} stroke={INK} strokeWidth=".8" />
        <circle cx="32" cy="45.5" r="2.9" fill={u('gem')} stroke={INK} strokeWidth=".8" />
        <circle cx="42" cy="45.5" r="2.6" fill={u('gem')} stroke={INK} strokeWidth=".8" />
        <path d="M36 27 L35 34 L37.5 38 L35.5 44 L37 50" stroke={INK} strokeWidth="1.2" fill="none" strokeLinejoin="round" />
        <path d="M15 24 L17 38" stroke="#fff" strokeOpacity=".5" strokeWidth="1" strokeLinecap="round" />
      </g>
      <path d="M48 55 L52 49 L55 54 Z" fill={u('gold')} stroke={INK} strokeWidth="1" strokeLinejoin="round" />
    </Relic>
  );
};

const ThornBracer: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  const thorns = [0, 1, 2, 3, 4].map((i) => {
    const x = 16 + i * 8.2;
    const y = 25.2 - i * 1.25;
    return (
      <path
        key={i}
        d={`M${x - 2.6} ${y + 1} C ${x - 1} ${y - 4}, ${x + 1} ${y - 7}, ${x + 3.5} ${y - 11} C ${x + 2} ${y - 6}, ${x + 2.5} ${y - 2}, ${x + 2.8} ${y + 0.4} Z`}
        fill="#d8cfbf"
        stroke={INK}
        strokeWidth="1"
        strokeLinejoin="round"
      />
    );
  });
  return (
    <Relic p={p} glow="#c23a3a">
      <defs>
        <LG id={id('leather')} stops={[[0, '#7a4a30'], [0.5, '#4a2a1a'], [1, '#1e100a']]} />
        <LG id={id('plate')} stops={IRON} />
      </defs>
      {thorns}
      <path d="M12 27 L52 21 C 55.5 27, 55.5 38, 52 44.5 L12 43 C 8.5 37.5, 8.5 32, 12 27 Z" fill={u('leather')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M17 26.5 L47 22 C 49.5 27.5, 49.5 38, 47 44.5 L17 43 C 14.5 38, 14.5 31.5, 17 26.5 Z" fill={u('plate')} stroke={INK} strokeWidth="1.1" />
      <path d="M22 25.5 L22 43.2 M41.5 22.8 L41.5 44.3" stroke={INK} strokeWidth="4" />
      <path d="M22 25.5 L22 43.2 M41.5 22.8 L41.5 44.3" stroke="#8a5a36" strokeWidth="2.4" />
      <rect x="19.8" y="31.5" width="4.4" height="5" rx=".8" fill="none" stroke="#c9a35b" strokeWidth="1.1" />
      <rect x="39.3" y="31" width="4.4" height="5" rx=".8" fill="none" stroke="#c9a35b" strokeWidth="1.1" />
      <path d="M18 29 L46 25" stroke="#fff" strokeOpacity=".4" strokeWidth="1" />
      <ellipse cx="11" cy="35" rx="2.4" ry="7.6" fill="#120a06" stroke={INK} strokeWidth="1" />
      <path d="M52 44 C 50 48, 51 51, 53 52" stroke="#c23a3a" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <circle cx="53.4" cy="53.6" r="1.4" fill="#c23a3a" />
    </Relic>
  );
};

const VenomGland: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#9aa84a">
      <defs>
        <RG id={id('sac')} cx={0.38} cy={0.35} r={0.7} stops={[[0, '#eaf8a0'], [0.3, '#b8cc5a'], [0.7, '#5e7024'], [1, '#222a0c']]} />
        <RG id={id('drop')} cx={0.4} cy={0.4} r={0.6} stops={[[0, '#eaf8a0'], [1, '#6b7a3a']]} />
      </defs>
      <path d="M30 4 C 30 8, 29 10, 30 13 L35 13 C 35.5 10, 34.5 7, 35 4" fill="#5a3a3a" stroke={INK} strokeWidth="1.2" />
      <path d="M32 12 C 44 12, 51 22, 50 33 C 49 44, 42 50, 35 50.5 C 34 52, 30 52, 29 50.5 C 21 50, 14 43, 14 33 C 14 21, 21 12, 32 12 Z" fill={u('sac')} stroke={INK} strokeWidth="1.6" />
      <path d="M32 14 C 30 22, 34 28, 30 36 M30 36 C 26 38, 24 42, 22 44 M30 36 C 35 39, 38 42, 40 46 M33 22 C 38 24, 42 23, 45 27 M31 27 C 26 26, 22 28, 19 30" stroke="#2e3a10" strokeWidth="1.1" fill="none" strokeLinecap="round" />
      <ellipse cx="24" cy="22" rx="5" ry="3.2" fill="#fff" opacity=".45" transform="rotate(-30 24 22)" />
      <circle cx="40" cy="38" r="1.4" fill="#eaf8a0" opacity=".7" />
      <path d="M32 51 L32 54" stroke="#6b7a3a" strokeWidth="1.5" />
      <path d="M32 53 C 35 57, 35.5 59.5, 32 61.5 C 28.5 59.5, 29 57, 32 53 Z" fill={u('drop')} stroke={INK} strokeWidth=".9" />
    </Relic>
  );
};

const PhoenixCinder: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#f0a040" shadow={false}>
      <defs>
        <RG id={id('ember')} cx={0.5} cy={0.5} r={0.55} stops={[[0, '#fff8d8'], [0.25, '#ffd27a'], [0.6, '#f07a2a'], [1, '#6a1a0a']]} />
      </defs>
      <g stroke={INK} strokeWidth="1.3" strokeLinejoin="round" fill={u('ember')}>
        <path d="M30 31 C 22 27, 13 20, 6 9 C 13 12, 17 12, 21 15.5 C 19 11.5, 19 8, 21 4.5 C 25.5 13, 29.5 20, 32 26 Z" />
        <path d="M34 31 C 42 27, 51 20, 58 9 C 51 12, 47 12, 43 15.5 C 45 11.5, 45 8, 43 4.5 C 38.5 13, 34.5 20, 32 26 Z" />
        <path d="M30 45 C 26 51, 28 55, 24 60 C 30 58, 32 54, 32 50 C 32 54, 34 58, 40 60 C 36 55, 38 51, 34 45 Z" />
        <path d="M32 21 C 36.5 23.5, 38.5 30, 36.5 36.5 C 35.3 41.5, 34 45, 32 49.5 C 30 45, 28.7 41.5, 27.5 36.5 C 25.5 30, 27.5 23.5, 32 21 Z" />
        <path d="M29.2 20.5 C 29.2 16.5, 34.8 16.5, 34.8 20.5 C 34.8 22.5, 33.5 23.5, 32 23.5 C 30.5 23.5, 29.2 22.5, 29.2 20.5 Z" />
      </g>
      <path d="M34 17.5 L37.5 18.8 L34.4 20" fill="#ffd27a" stroke={INK} strokeWidth=".8" />
      <circle cx="31" cy="19.5" r=".9" fill={INK} />
      <path d="M32 27 C 34 30, 34 36, 32 42 C 30 36, 30 30, 32 27 Z" fill="#fff8d8" opacity=".85" />
      <path d="M12 12 L20 18 M52 12 L44 18" stroke="#3a0e04" strokeWidth=".8" />
      <circle cx="11" cy="28" r="1" fill="#ffcf6a" />
      <circle cx="54" cy="31" r=".9" fill="#ffcf6a" />
      <circle cx="46" cy="50" r=".8" fill="#ff9a40" />
      <circle cx="17" cy="47" r=".8" fill="#ff9a40" />
    </Relic>
  );
};

const FuneralBell: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#7fe0d4">
      <defs>
        <LG id={id('bronze')} x2={1} y2={0} stops={[[0, '#2a1a0c'], [0.3, '#9a7444'], [0.55, '#5a3e20'], [1, '#1a0e06']]} />
        <LG id={id('wood')} stops={[[0, '#5a4030'], [1, '#22140a']]} />
      </defs>
      <path d="M8 26 C 5 30, 5 36, 8 40 M56 26 C 59 30, 59 36, 56 40" stroke="#7fe0d4" strokeOpacity=".6" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <path d="M3.5 22 C -.5 29, -.5 37, 3.5 44 M60.5 22 C 64.5 29, 64.5 37, 60.5 44" stroke="#7fe0d4" strokeOpacity=".3" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <rect x="13" y="7" width="38" height="6" rx="2" fill={u('wood')} stroke={INK} strokeWidth="1.2" />
      <path d="M28 13 L28 16 M36 13 L36 16" stroke={INK} strokeWidth="2.4" />
      <path d="M32 14.5 C 22 14.5, 20.5 23, 20.5 32 C 20.5 40, 16.5 44, 13 47.5 L51 47.5 C 47.5 44, 43.5 40, 43.5 32 C 43.5 23, 42 14.5, 32 14.5 Z" fill={u('bronze')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <ellipse cx="32" cy="47.5" rx="19.5" ry="3.4" fill="#3a2810" stroke={INK} strokeWidth="1.2" />
      <path d="M21.5 30 C 28 31.5, 36 31.5, 42.5 30" stroke="#e8c87a" strokeOpacity=".7" strokeWidth="1.1" strokeDasharray="1.6 1.2" fill="none" />
      <path d="M21 35 C 28 36.5, 36 36.5, 43 35" stroke="#e8c87a" strokeOpacity=".35" strokeWidth=".8" fill="none" />
      <path d="M26.5 18.5 C 24.5 24, 24.5 34, 22.5 42" stroke="#f3d8a0" strokeOpacity=".55" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <circle cx="32" cy="52" r="3.2" fill="#2a1a0c" stroke={INK} strokeWidth="1" />
    </Relic>
  );
};

const SanguineChalice: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#c23a3a">
      <defs>
        <LG id={id('gold')} x2={1} y2={0} stops={[[0, '#6a4f22'], [0.3, '#fff1c4'], [0.55, '#c9a35b'], [1, '#4a3416']]} />
        <RG id={id('blood')} cx={0.4} cy={0.4} r={0.6} stops={CRIMSON} />
        <RG id={id('gem')} cx={0.35} cy={0.3} r={0.7} stops={CRIMSON} />
      </defs>
      <path d="M16.5 14 L47.5 14 C 47.5 26, 41.5 34.5, 32 35.5 C 22.5 34.5, 16.5 26, 16.5 14 Z" fill={u('gold')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <ellipse cx="32" cy="14" rx="15.5" ry="3.8" fill={u('blood')} stroke={INK} strokeWidth="1.2" />
      <ellipse cx="28" cy="13.2" rx="5" ry="1.1" fill="#ffb0a0" opacity=".6" />
      <path d="M44.5 15 C 45.5 20, 45 24, 44.6 27 C 43.8 29, 42.4 28.2, 42.7 26 C 43 22, 43.2 18.5, 44.5 15 Z" fill="#a82030" stroke={INK} strokeWidth=".8" />
      <circle cx="32" cy="25" r="2.8" fill={u('gem')} stroke={INK} strokeWidth=".8" />
      <circle cx="23.5" cy="22" r="1.5" fill={u('gem')} stroke={INK} strokeWidth=".6" />
      <circle cx="40.5" cy="22" r="1.5" fill={u('gem')} stroke={INK} strokeWidth=".6" />
      <path d="M29.5 35 L34.5 35 L33.7 45 L30.3 45 Z" fill={u('gold')} stroke={INK} strokeWidth="1.1" />
      <ellipse cx="32" cy="40" rx="4.4" ry="2" fill={u('gold')} stroke={INK} strokeWidth="1" />
      <path d="M21 53 C 23 47.5, 28 45, 32 45 C 36 45, 41 47.5, 43 53 Z" fill={u('gold')} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M20 17 C 20.5 23, 23 28, 26.5 31" stroke="#fff" strokeOpacity=".5" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d="M42 50 C 41.5 52, 41 53.5, 42 55 C 43.5 54, 43.5 52, 42 50 Z" fill="#c23a3a" />
    </Relic>
  );
};

const PilgrimCenser: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#f0a040">
      <defs>
        <RG id={id('bronze')} cx={0.38} cy={0.3} r={0.8} stops={BRONZE} />
      </defs>
      <path d="M40 18 C 44 12, 52 14, 50 7 M44 20 C 49 18, 55 20, 57 14" stroke="#8a8590" strokeOpacity=".45" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M32 4 L23 24 M32 4 L32 21 M32 4 L41 24" stroke="#8a7f6c" strokeWidth="1" strokeDasharray="1.8 1" />
      <circle cx="32" cy="4.5" r="2.2" fill="none" stroke="#c9a35b" strokeWidth="1.4" />
      <path d="M21.5 28 C 21.5 20.5, 42.5 20.5, 42.5 28 Z" fill={u('bronze')} stroke={INK} strokeWidth="1.4" />
      <circle cx="32" cy="20" r="2.4" fill="#c9a35b" stroke={INK} strokeWidth=".9" />
      <path d="M19 28 L45 28 C 45 40.5, 39 47, 32 47 C 25 47, 19 40.5, 19 28 Z" fill={u('bronze')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="18" y="26.5" width="28" height="3.4" rx="1.2" fill="#c9a35b" stroke={INK} strokeWidth="1" />
      {[
        [25, 34],
        [32, 35],
        [39, 34],
        [28.5, 40.5],
        [35.5, 40.5],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="2.6" fill="#f0a040" opacity=".35" />
          <circle cx={x} cy={y} r="1.3" fill="#ffe08a" />
        </g>
      ))}
      <path d="M27 47 L37 47 L35.5 51 L28.5 51 Z" fill="#5a3e20" stroke={INK} strokeWidth="1" />
      <path d="M22.5 31 C 23 36, 25 40, 28 43" stroke="#f3d8a0" strokeOpacity=".5" strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </Relic>
  );
};

const GlassSigil: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#7fe0d4">
      <defs>
        <LG id={id('glass')} x2={1} y2={1} stops={[[0, '#f2fdff', 0.55], [0.5, '#7fe0d4', 0.18], [1, '#2a8f86', 0.35]]} />
      </defs>
      <path d="M32 6 L53 18.5 L53 44.5 L32 57 L11 44.5 L11 18.5 Z" fill={u('glass')} stroke="#dff6f8" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M32 6 L53 18.5 L53 44.5 L32 57 L11 44.5 L11 18.5 Z" fill="none" stroke={INK} strokeOpacity=".6" strokeWidth="3" strokeLinejoin="round" transform="translate(32 31.5) scale(1.04) translate(-32 -31.5)" />
      <path d="M32 11 L48.5 21 L48.5 42 L32 52 L15.5 42 L15.5 21 Z" fill="none" stroke="#dff6f8" strokeOpacity=".35" strokeWidth=".8" />
      <path d="M32 16 L32 47 M32 27 L23 19 M32 27 L41 19 M32 37 L24.5 44 M32 37 L39.5 44" stroke="#2a8f86" strokeWidth="4" strokeLinecap="round" opacity=".55" />
      <path d="M32 16 L32 47 M32 27 L23 19 M32 27 L41 19 M32 37 L24.5 44 M32 37 L39.5 44" stroke="#e8fffb" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M44 24 L39 29 L42 33 L37 38 M44 24 L50 21 M44 24 L48 31 M39 29 L35 27" stroke="#fff" strokeWidth=".9" fill="none" strokeLinejoin="round" />
      <path d="M53 18.5 L53 26 L47.5 22 Z" fill="#0b0a0d" opacity=".75" />
      <path d="M14 21 L14 30" stroke="#fff" strokeOpacity=".7" strokeWidth="1.3" strokeLinecap="round" />
    </Relic>
  );
};

const AshenPhylactery: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#7fe0d4">
      <defs>
        <LG id={id('ash')} stops={[[0, '#8a8590'], [1, '#2a2630']]} />
        <RG id={id('soul')} stops={[[0, '#ffffff', 1], [0.25, '#c8fff6', 0.95], [0.6, '#3fb6a8', 0.5], [1, '#3fb6a8', 0]]} />
        <LG id={id('cork')} stops={[[0, '#a87a4a'], [1, '#4a2a14']]} />
      </defs>
      <path d="M26.5 14 L37.5 14 L37.5 20.5 C 44.5 24, 46.5 30, 46.5 38 C 46.5 48, 40.5 54.5, 32 54.5 C 23.5 54.5, 17.5 48, 17.5 38 C 17.5 30, 19.5 24, 26.5 20.5 Z" fill="#14181c" fillOpacity=".55" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M19.2 34 C 24 32, 40 36, 44.8 34 C 45.5 47, 40 53, 32 53 C 24 53, 18.5 47, 19.2 34 Z" fill={u('ash')} />
      <circle cx="32" cy="38" r="11" fill={u('soul')} />
      <path d="M32 33 C 34 35, 35 37, 32 41.5 C 29 37, 30 35, 32 33 Z" fill="#ffffff" opacity=".85" />
      <path d="M26.5 14 L37.5 14 L37.5 20.5 C 44.5 24, 46.5 30, 46.5 38 C 46.5 48, 40.5 54.5, 32 54.5 C 23.5 54.5, 17.5 48, 17.5 38 C 17.5 30, 19.5 24, 26.5 20.5 Z" fill="none" stroke="#dff6f8" strokeOpacity=".7" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M21.5 33 C 21.5 29, 23 26.5, 25.5 24.5" stroke="#fff" strokeOpacity=".6" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <rect x="25.5" y="7" width="13" height="8" rx="1.4" fill={u('cork')} stroke={INK} strokeWidth="1.2" />
      <path d="M30 10 C 33 8, 37 9.5, 36.5 12.5 C 36 15, 32 15.5, 30.5 14 C 28.5 12.5, 28.5 11, 30 10 Z" fill="#8e1f2a" stroke={INK} strokeWidth=".8" />
      <circle cx="46" cy="24" r=".9" fill="#c8fff6" />
      <circle cx="16" cy="30" r=".8" fill="#c8fff6" />
    </Relic>
  );
};

const EternalBrazier: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#f0a040">
      <defs>
        <LG id={id('fire')} stops={[[0, '#fff3b0'], [0.4, '#f0a040'], [0.8, '#d0502a'], [1, '#8e1f2a']]} />
        <LG id={id('iron')} stops={[[0, '#5a5460'], [1, '#141016']]} />
        <LG id={id('rim')} x2={1} y2={0} stops={GOLD} />
      </defs>
      <path d="M22 42 L13 57 M42 42 L51 57 M32 44 L32 58" stroke={INK} strokeWidth="4.4" strokeLinecap="round" />
      <path d="M22 42 L13 57 M42 42 L51 57 M32 44 L32 58" stroke="#4a4450" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M32 3.5 C 38.5 11.5, 47 16, 45 24 C 44 28.5, 40.5 30.5, 36.5 31 L27.5 31 C 21.5 30.5, 18.5 27, 18.5 22 C 18.5 16, 23.5 14, 25.5 8 C 28 14, 30 16, 31 18.5 C 32.5 14, 31 9, 32 3.5 Z" fill={u('fire')} stroke="#5a1a06" strokeWidth="1" strokeLinejoin="round" />
      <path d="M32.5 13 C 36 18, 39.5 21.5, 38 26 C 37 29, 34.5 30.5, 32 30.5 C 28 30.5, 25.5 28, 26 24.5 C 26.5 21.5, 29 20.5, 29.5 17.5 C 31 20, 32 21, 32.5 22.5 C 33.5 19.5, 33 16, 32.5 13 Z" fill="#fff6d0" opacity=".9" />
      <path d="M13.5 30 L50.5 30 C 48.5 40.5, 40.5 44.5, 32 44.5 C 23.5 44.5, 15.5 40.5, 13.5 30 Z" fill={u('iron')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <ellipse cx="32" cy="30" rx="18.5" ry="3.2" fill="#2a1a0c" stroke={u('rim')} strokeWidth="2" />
      <path d="M17 35 C 22 39, 42 39, 47 35" stroke="#c9a35b" strokeOpacity=".5" strokeWidth="1" fill="none" />
      <circle cx="46" cy="8" r="1" fill="#ffcf6a" />
      <circle cx="18" cy="11" r=".8" fill="#ffcf6a" />
    </Relic>
  );
};

const WardenSigil: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#e8c87a">
      <defs>
        <RG id={id('seal')} cx={0.38} cy={0.32} r={0.8} stops={GOLD} />
        <RG id={id('inner')} cx={0.4} cy={0.35} r={0.75} stops={[[0, '#5a4a30'], [1, '#1e160c']]} />
      </defs>
      <path d={scallopPath(32, 31, 22, 14, 1.4)} fill={u('seal')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="32" cy="31" r="16.5" fill={u('inner')} stroke="#6a4f22" strokeWidth="1.4" />
      <circle cx="32" cy="31" r="14" fill="none" stroke="#c9a35b" strokeOpacity=".6" strokeWidth=".8" strokeDasharray="1.5 1.5" />
      <path d="M25 44 L25 25 L23.5 25 L23.5 19 L26.5 19 L26.5 21.5 L29 21.5 L29 19 L35 19 L35 21.5 L37.5 21.5 L37.5 19 L40.5 19 L40.5 25 L39 25 L39 44 Z" fill={INK} transform="translate(.8 .8)" opacity=".7" />
      <path d="M25 44 L25 25 L23.5 25 L23.5 19 L26.5 19 L26.5 21.5 L29 21.5 L29 19 L35 19 L35 21.5 L37.5 21.5 L37.5 19 L40.5 19 L40.5 25 L39 25 L39 44 Z" fill="#e8c87a" stroke="#6a4f22" strokeWidth=".9" strokeLinejoin="round" />
      <path d="M29 44 L29 38 C 29 34.5, 35 34.5, 35 38 L35 44 Z" fill="#2a1e10" />
      <rect x="30.6" y="27" width="2.8" height="4.4" rx="1.2" fill="#2a1e10" />
      <path d="M14 24 C 16 18, 21 13.5, 27 11.5" stroke="#fff" strokeOpacity=".55" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </Relic>
  );
};

const CrownOfCinders: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  const tips: [number, number, number][] = [
    [13, 27, 0.8],
    [22.5, 22, 0.95],
    [32, 15, 1.2],
    [41.5, 22, 0.95],
    [51, 27, 0.8],
  ];
  return (
    <Relic p={p} glow="#f07a2a">
      <defs>
        <LG id={id('iron')} stops={[[0, '#6b6670'], [0.5, '#2a2630'], [1, '#0e0c10']]} />
        <LG id={id('fire')} stops={[[0, '#fff3b0'], [0.45, '#f0a040'], [1, '#c23a1a']]} />
        <RG id={id('gem')} cx={0.4} cy={0.35} r={0.7} stops={EMBER} />
      </defs>
      {tips.map(([x, y, s]) => (
        <path
          key={x}
          d={`M${x} ${y - 16 * s} C ${x + 5 * s} ${y - 9 * s}, ${x + 6 * s} ${y - 4 * s}, ${x + 3.5 * s} ${y} L${x - 3.5 * s} ${y} C ${x - 6 * s} ${y - 4 * s}, ${x - 3 * s} ${y - 8 * s}, ${x} ${y - 16 * s} Z`}
          fill={u('fire')}
          stroke="#5a1a06"
          strokeWidth=".8"
        />
      ))}
      <path d="M11.5 43 L13 27 L18.5 35 L22.5 22 L27 33.5 L32 15 L37 33.5 L41.5 22 L45.5 35 L51 27 L52.5 43 Z" fill={u('iron')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M11 42.5 L53 42.5 L51 53 L13 53 Z" fill={u('iron')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 45 L52 45" stroke="#f0a040" strokeOpacity=".8" strokeWidth="1" />
      <path d="M18.5 35 L19 42 M27 33.5 L27.5 42 M37 33.5 L36.5 42 M45.5 35 L45 42" stroke="#f0a040" strokeWidth="1" opacity=".75" />
      <circle cx="22" cy="48.5" r="2.4" fill={u('gem')} stroke={INK} strokeWidth=".8" />
      <circle cx="32" cy="48.5" r="2.8" fill={u('gem')} stroke={INK} strokeWidth=".8" />
      <circle cx="42" cy="48.5" r="2.4" fill={u('gem')} stroke={INK} strokeWidth=".8" />
      <circle cx="9" cy="14" r=".9" fill="#ffcf6a" />
      <circle cx="56" cy="11" r=".9" fill="#ffcf6a" />
      <circle cx="44" cy="5" r=".7" fill="#ff9a40" />
    </Relic>
  );
};

const VeilShard: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#3fb6a8" shadow={false}>
      <defs>
        <LG id={id('left')} x2={1} y2={0} stops={[[0, '#b8fff4'], [1, '#3fb6a8']]} />
        <LG id={id('right')} x2={1} y2={0} stops={[[0, '#2a8f86'], [1, '#0e3a36']]} />
        <RG id={id('void')} cx={0.5} cy={0.5} r={0.6} stops={[[0, '#050208'], [0.6, '#2a1a3a'], [1, '#6a4c93']]} />
        <RG id={id('aura')} stops={[[0, '#6a4c93', 0.5], [1, '#6a4c93', 0]]} />
      </defs>
      <ellipse cx="31" cy="34" rx="14" ry="24" fill={u('aura')} />
      <path d="M30 4 L40.5 17 L38.5 48 L30 59 L21.5 46 L21.5 17 Z" fill={u('right')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M30 4 L30 59 L21.5 46 L21.5 17 Z" fill={u('left')} />
      <path d="M30 15 L34.5 22 L33.5 44 L30 50 L26.5 43 L25.5 22 Z" fill={u('void')} />
      <circle cx="30" cy="33" r="1.4" fill="#c8fff6" />
      <path d="M30 4 L40.5 17 L38.5 48 L30 59 L21.5 46 L21.5 17 Z" fill="none" stroke="#7fe0d4" strokeWidth=".9" strokeLinejoin="round" />
      <path d="M23.5 19 L23.5 40" stroke="#fff" strokeOpacity=".7" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M46 20 L50 25 L47.5 31 L44 26 Z" fill={u('left')} stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      <path d="M13 32 L16.5 35 L14 40 L11 36 Z" fill={u('right')} stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      <path d="M45 44 L48 46 L46 50 L43.5 47 Z" fill={u('left')} stroke={INK} strokeWidth=".9" strokeLinejoin="round" />
    </Relic>
  );
};

const GrimCovenant: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#c23a3a">
      <defs>
        <LG id={id('parch')} stops={[[0, '#8a7656'], [0.35, '#efe2c4'], [0.65, '#d4c19a'], [1, '#6a5638']]} />
        <RG id={id('wax')} cx={0.38} cy={0.32} r={0.75} stops={CRIMSON} />
      </defs>
      <g transform="translate(32 31) rotate(-28)">
        <rect x="-23" y="-8" width="46" height="16" rx="2" fill={u('parch')} stroke={INK} strokeWidth="1.5" />
        <ellipse cx="-23" cy="0" rx="3" ry="8" fill="#b8a47e" stroke={INK} strokeWidth="1.2" />
        <ellipse cx="23" cy="0" rx="3" ry="8" fill="#d4c19a" stroke={INK} strokeWidth="1.2" />
        <path d="M23 -4.5 C 25 -3, 25 3, 23 4.5 C 21.5 3, 21.5 -2, 23 -2.5" stroke="#6a5638" strokeWidth=".8" fill="none" />
        <path d="M-18 -4 L18 -4" stroke="#fff" strokeOpacity=".4" strokeWidth="1" />
        <rect x="-4" y="-8.4" width="8" height="16.8" fill="#6a1018" stroke={INK} strokeWidth="1" />
        <path d={scallopPath(0, 0, 7.4, 9, 0.7)} fill={u('wax')} stroke={INK} strokeWidth="1.1" />
        <path d={skullPath(-3, -3.4, 6, 6.4)} fill="#4a0a12" />
        <circle cx="-1.2" cy="-0.6" r=".8" fill="#ff9a8a" />
        <circle cx="1.2" cy="-0.6" r=".8" fill="#ff9a8a" />
      </g>
      <path d="M30 37 C 30 42, 28.5 45, 29 48 C 29.5 50.5, 32 50.5, 32 48 C 32 45, 31.5 41, 33.5 37 Z" fill="#a82030" stroke={INK} strokeWidth=".8" />
      <path d="M30.5 52.5 C 32.5 55, 32.5 57, 30.5 58 C 28.5 57, 28.5 55, 30.5 52.5 Z" fill="#c23a3a" stroke={INK} strokeWidth=".6" />
      <path d="M35 37 L39 48 L36 46.5 L34.5 50 Z" fill="#8e1f2a" stroke={INK} strokeWidth=".8" strokeLinejoin="round" />
    </Relic>
  );
};

const SeerMantle: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#6a4c93">
      <defs>
        <LG id={id('cloth')} x2={1} y2={1} stops={[[0, '#8a6cb8'], [0.4, '#4a3566'], [1, '#120a18']]} />
        <RG id={id('face')} cx={0.5} cy={0.45} r={0.6} stops={[[0, '#1a1426'], [1, '#030205']]} />
        <RG id={id('eye')} stops={[[0, '#ffffff'], [0.35, '#7fe0d4'], [1, '#2a8f86']]} />
        <RG id={id('glow')} stops={[[0, '#3fb6a8', 0.6], [1, '#3fb6a8', 0]]} />
      </defs>
      <path d="M32 5 C 20 5, 14 17, 14 29 C 14 38, 10 46, 5 57 L59 57 C 54 46, 50 38, 50 29 C 50 17, 44 5, 32 5 Z" fill={u('cloth')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M32 13 C 24 13, 20.5 21, 20.5 29.5 C 20.5 38, 25.5 44.5, 32 46.5 C 38.5 44.5, 43.5 38, 43.5 29.5 C 43.5 21, 40 13, 32 13 Z" fill={u('face')} stroke="#c9a35b" strokeWidth="1.4" />
      <circle cx="32" cy="30" r="9" fill={u('glow')} />
      <path d="M24.5 30 C 27.5 25.5, 36.5 25.5, 39.5 30 C 36.5 34.5, 27.5 34.5, 24.5 30 Z" fill={u('eye')} stroke={INK} strokeWidth=".8" />
      <ellipse cx="32" cy="30" rx="1.2" ry="3.2" fill={INK} />
      <path d="M17 33 C 18 42, 13 50, 10 56 M47 33 C 46 42, 51 50, 54 56 M32 47 L32 57" stroke="#120a18" strokeWidth="1.4" fill="none" />
      <path d="M20 10 C 17 16, 16 22, 16.5 28" stroke="#c8b0e8" strokeOpacity=".45" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <circle cx="32" cy="50" r="3" fill="#e8c87a" stroke={INK} strokeWidth="1" />
      <circle cx="32" cy="50" r="1.1" fill="#3fb6a8" />
    </Relic>
  );
};

const StrangerRing: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#e8c87a">
      <defs>
        <LG id={id('band')} x2={1} y2={0.4} stops={[[0, '#6a4f22'], [0.25, '#fff1c4'], [0.5, '#c9a35b'], [0.8, '#8a6a30'], [1, '#4a3416']]} />
        <RG id={id('face')} cx={0.4} cy={0.35} r={0.7} stops={GOLD} />
        <RG id={id('gem')} cx={0.35} cy={0.3} r={0.7} stops={[[0, '#c8b0e8'], [0.5, '#6a4c93'], [1, '#1e1030']]} />
      </defs>
      <path d="M32 23 C 45 23, 50 31, 50 39.5 C 50 49, 42 55, 32 55 C 22 55, 14 49, 14 39.5 C 14 31, 19 23, 32 23 Z M32 29 C 24 29, 20 33.5, 20 40 C 20 46, 25 49.5, 32 49.5 C 39 49.5, 44 46, 44 40 C 44 33.5, 40 29, 32 29 Z" fill={u('band')} fillRule="evenodd" stroke={INK} strokeWidth="1.5" />
      <path d="M16.5 44 C 18.5 49.5, 25 53, 32 53.3" stroke="#fff" strokeOpacity=".5" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d="M21 25 C 24 19, 40 19, 43 25 L41 29 C 37 26.5, 27 26.5, 23 29 Z" fill="#8a6a30" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <ellipse cx="32" cy="17.5" rx="12.5" ry="8" fill="#6a4f22" stroke={INK} strokeWidth="1.4" />
      <ellipse cx="32" cy="16" rx="12.5" ry="8" fill={u('face')} stroke={INK} strokeWidth="1.4" />
      <ellipse cx="32" cy="16" rx="9.5" ry="5.6" fill="none" stroke="#6a4f22" strokeWidth=".9" />
      <path d="M33.8 11.6 C 28.5 12.2, 28.2 19.8, 33.8 20.4 C 30.4 18.8, 30.4 13.2, 33.8 11.6 Z" fill="#5a3e18" />
      <circle cx="36.6" cy="16" r="1.9" fill={u('gem')} stroke={INK} strokeWidth=".6" />
      <path d="M23 12.5 C 25 10, 28 9, 31 8.8" stroke="#fff" strokeOpacity=".8" strokeWidth="1.1" fill="none" strokeLinecap="round" />
    </Relic>
  );
};

const DuelistFavor: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Relic p={p} glow="#c23a3a">
      <defs>
        <LG id={id('steel')} x2={1} y2={0} stops={[[0, '#4a4e58'], [0.5, '#e6eaef'], [1, '#5a5e68']]} />
        <RG id={id('gold')} cx={0.4} cy={0.35} r={0.7} stops={GOLD} />
        <LG id={id('rib')} x2={1} y2={1} stops={[[0, '#e05050'], [0.5, '#a82030'], [1, '#4a0a12']]} />
      </defs>
      <path d="M30.5 33 L33.5 33 L32.6 61 L31.4 61 Z" fill={u('steel')} stroke={INK} strokeWidth=".9" />
      <path d="M24 31 C 18 26, 20 14, 27 9.5" fill="none" stroke={INK} strokeWidth="3.6" strokeLinecap="round" />
      <path d="M24 31 C 18 26, 20 14, 27 9.5" fill="none" stroke="#c9a35b" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M14 30.5 C 20 28.5, 44 28.5, 50 30.5 C 50 32, 46 33, 44 32.5 C 38 31.5, 26 31.5, 20 32.5 C 18 33, 14 32, 14 30.5 Z" fill={u('gold')} stroke={INK} strokeWidth="1.1" />
      <circle cx="13.5" cy="30.8" r="2" fill={u('gold')} stroke={INK} strokeWidth=".8" />
      <circle cx="50.5" cy="30.8" r="2" fill={u('gold')} stroke={INK} strokeWidth=".8" />
      <path d="M25 33 C 25 39, 39 39, 39 33 Z" fill={u('gold')} stroke={INK} strokeWidth="1.1" />
      <rect x="29.6" y="12" width="4.8" height="17" rx="1.6" fill="#3a2418" stroke={INK} strokeWidth="1" />
      <path d="M29.8 14.5 L34.2 16.5 M29.8 18 L34.2 20 M29.8 21.5 L34.2 23.5 M29.8 25 L34.2 27" stroke="#c9a35b" strokeWidth=".7" />
      <circle cx="32" cy="9" r="3.6" fill={u('gold')} stroke={INK} strokeWidth="1.1" />
      <path d="M33 20 C 38 15, 45 15, 44 20 C 43 24, 37 22, 33 20 Z M31 20 C 26 15, 19 15, 20 20 C 21 24, 27 22, 31 20 Z" fill={u('rib')} stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      <path d="M33 21 C 38 25, 44 30, 52 33 C 50 36, 47 38, 46 41 C 42 35, 37 28, 31.5 22 Z" fill={u('rib')} stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      <path d="M31 21 C 28 27, 24 33, 17 38 C 19 40, 20 43, 20 46 C 25 39, 29 31, 32 22.5 Z" fill={u('rib')} stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      <rect x="29.5" y="18.4" width="5" height="4" rx="1.2" fill="#8e1f2a" stroke={INK} strokeWidth=".9" />
    </Relic>
  );
};

export const RELIC_ICONS: Record<RelicIconId, FC<IconProps>> = {
  oathbound_aegis: OathboundAegis,
  cindered_grimoire: CinderedGrimoire,
  ossuary_heart: OssuaryHeart,
  blackened_heart: BlackenedHeart,
  ember_compass: EmberCompass,
  iron_locket: IronLocket,
  wayfarer_lantern: WayfarerLantern,
  rusted_spur: RustedSpur,
  cracked_hourglass: CrackedHourglass,
  gilded_tooth: GildedTooth,
  witch_eye_pendant: WitchEyePendant,
  grave_moss_charm: GraveMossCharm,
  broken_crown: BrokenCrown,
  thorn_bracer: ThornBracer,
  venom_gland: VenomGland,
  phoenix_cinder: PhoenixCinder,
  funeral_bell: FuneralBell,
  sanguine_chalice: SanguineChalice,
  pilgrim_censer: PilgrimCenser,
  glass_sigil: GlassSigil,
  ashen_phylactery: AshenPhylactery,
  eternal_brazier: EternalBrazier,
  warden_sigil: WardenSigil,
  crown_of_cinders: CrownOfCinders,
  veil_shard: VeilShard,
  grim_covenant: GrimCovenant,
  seer_mantle: SeerMantle,
  stranger_ring: StrangerRing,
  duelist_favor: DuelistFavor,
};
