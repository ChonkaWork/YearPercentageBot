import type { FC, ReactNode } from 'react';
import type { UiIconId } from '../../../content/artIds';
import type { IconProps } from '../types';
import { INK, IconSvg, LG, RG, gearPath, heartPath, skullPath, starPath, useDefs } from './iconBase';

/** Generic interface icons, viewBox 32x32. */

const DEFAULT = 24;

function Ui(props: { p: IconProps; children: ReactNode }) {
  return (
    <IconSvg p={props.p} viewBox="0 0 32 32" defaultSize={DEFAULT}>
      {props.children}
    </IconSvg>
  );
}

function CardBack(props: { x: number; y: number; w: number; h: number; fill: string; transform?: string }) {
  const { x, y, w, h } = props;
  return (
    <g transform={props.transform}>
      <rect x={x} y={y} width={w} height={h} rx="2" fill={props.fill} stroke={INK} strokeWidth="1.4" />
      <rect x={x + 1.6} y={y + 1.6} width={w - 3.2} height={h - 3.2} rx="1" fill="none" stroke="#c9a35b" strokeWidth=".8" />
      <path d={`M${x + w / 2} ${y + h / 2 - 3.4} L${x + w / 2 + 2.4} ${y + h / 2} L${x + w / 2} ${y + h / 2 + 3.4} L${x + w / 2 - 2.4} ${y + h / 2} Z`} fill="#e8c87a" />
    </g>
  );
}

function CardFace(props: { x: number; y: number; w: number; h: number; fill: string; transform?: string }) {
  const { x, y, w, h } = props;
  return (
    <g transform={props.transform}>
      <rect x={x} y={y} width={w} height={h} rx="2" fill={props.fill} stroke={INK} strokeWidth="1.4" />
      <rect x={x + 2} y={y + 2.2} width={w - 4} height={h * 0.42} rx=".8" fill="#5a4a3a" />
      <path d={`M${x + 2.5} ${y + h * 0.66} L${x + w - 2.5} ${y + h * 0.66} M${x + 2.5} ${y + h * 0.8} L${x + w - 4.5} ${y + h * 0.8}`} stroke="#6a5a48" strokeWidth="1" />
    </g>
  );
}

const Energy: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <RG id={id('orb')} cx={0.45} cy={0.42} r={0.6} stops={[[0, '#ffffff'], [0.25, '#fff0a0'], [0.55, '#f0a040'], [0.85, '#c0441a'], [1, '#5a1008']]} />
        <RG id={id('glow')} stops={[[0, '#f0a040', 0.6], [1, '#f0a040', 0]]} />
      </defs>
      <circle cx="16" cy="16" r="15.5" fill={u('glow')} />
      <circle cx="16" cy="16" r="12" fill={u('orb')} stroke={INK} strokeWidth="1.6" />
      <path d="M16 7.5 C 19 11, 21.5 13, 20.8 17 C 20.2 20.5, 18 22, 16 22 C 13.5 22, 11.3 20.2, 11.3 17.4 C 11.3 15, 13.2 14, 13.6 11.6 C 14.6 12.8, 15.1 13.5, 15.4 14.4 C 16.3 12.2, 16.3 9.8, 16 7.5 Z" fill="#fffbe0" opacity=".9" />
      <path d="M8.5 12 C 9.5 9, 12 7, 15 6.5" stroke="#fff" strokeOpacity=".6" strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </Ui>
  );
};

const Gold: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <RG id={id('face')} cx={0.38} cy={0.32} r={0.75} stops={[[0, '#fff6d0'], [0.4, '#e8c87a'], [0.8, '#b08a3a'], [1, '#6a4f22']]} />
      </defs>
      <ellipse cx="16" cy="18.4" rx="12.5" ry="11.6" fill="#7a5a24" stroke={INK} strokeWidth="1.5" />
      <circle cx="16" cy="15.6" r="12" fill={u('face')} stroke={INK} strokeWidth="1.5" />
      <circle cx="16" cy="15.6" r="9" fill="none" stroke="#8a6428" strokeWidth="1" />
      <path d="M10.5 19.5 L9.8 12 L13 15 L16 10 L19 15 L22.2 12 L21.5 19.5 Z" fill="#a07a30" stroke="#5a4018" strokeWidth=".8" strokeLinejoin="round" />
      <path d="M8 11 C 9.5 8, 12 6.4, 15 6" stroke="#fff" strokeOpacity=".7" strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </Ui>
  );
};

const Hp: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <RG id={id('h')} cx={0.35} cy={0.3} r={0.75} stops={[[0, '#ff9a8a'], [0.4, '#d23a3a'], [1, '#4a0a12']]} />
      </defs>
      <path d={heartPath(2.5, 4, 27, 25)} fill={u('h')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7 10 C 7.5 8, 9.5 7, 11.5 7.5" stroke="#ffe0d8" strokeOpacity=".8" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </Ui>
  );
};

const Block: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <LG id={id('s')} x2={0.7} y2={1} stops={[[0, '#d4e4f4'], [0.45, '#6a86a4'], [1, '#1c2838']]} />
      </defs>
      <path d="M16 2 L28 6 C 28 17.5, 23.5 25.5, 16 30 C 8.5 25.5, 4 17.5, 4 6 Z" fill={u('s')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M16 5 L25 8 C 25 17, 21.5 23.5, 16 27 C 10.5 23.5, 7 17, 7 8 Z" fill="none" stroke="#e4eef8" strokeOpacity=".6" strokeWidth="1" strokeLinejoin="round" />
      <path d="M9.5 10 C 10 15, 11.5 19, 14 22" stroke="#fff" strokeOpacity=".55" strokeWidth="1.3" fill="none" strokeLinecap="round" />
    </Ui>
  );
};

const Deck: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <LG id={id('back')} x2={1} y2={1} stops={[[0, '#5a3a6a'], [1, '#1e1228']]} />
      </defs>
      <CardBack x={9} y={5} w={14} h={20} fill={u('back')} transform="rotate(-16 16 26)" />
      <CardBack x={9} y={5} w={14} h={20} fill={u('back')} transform="rotate(-3 16 26)" />
      <CardBack x={9} y={5} w={14} h={20} fill={u('back')} transform="rotate(11 16 26)" />
    </Ui>
  );
};

const DrawPile: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <LG id={id('back')} x2={1} y2={1} stops={[[0, '#2a6a66'], [1, '#0e2422']]} />
      </defs>
      <CardBack x={5} y={10} w={14} h={19} fill={u('back')} />
      <CardBack x={7} y={8} w={14} h={19} fill={u('back')} />
      <CardBack x={9} y={6} w={14} h={19} fill={u('back')} />
      <path d="M22 13 C 25 11, 27 8, 27 3.5" fill="none" stroke={INK} strokeWidth="4.2" strokeLinecap="round" />
      <path d="M22 13 C 25 11, 27 8, 27 3.5" fill="none" stroke="#7fe0d4" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M23 5 L27 0.8 L31 5 Z" fill="#7fe0d4" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
    </Ui>
  );
};

const DiscardPile: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <LG id={id('face')} stops={[[0, '#efe4cc'], [1, '#a8977a']]} />
      </defs>
      <CardFace x={5} y={6} w={14} h={19} fill={u('face')} transform="rotate(-14 12 16)" />
      <CardFace x={9} y={5} w={14} h={19} fill={u('face')} transform="rotate(6 16 16)" />
      <path d="M21 22 C 24 23, 26 25.5, 27 29" fill="none" stroke={INK} strokeWidth="4.2" strokeLinecap="round" />
      <path d="M21 22 C 24 23, 26 25.5, 27 29" fill="none" stroke="#e05a4a" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M23.4 28 L27.8 31.6 L30 26.4 Z" fill="#e05a4a" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
    </Ui>
  );
};

const ExhaustPile: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <LG id={id('face')} stops={[[0, '#efe4cc'], [0.55, '#a8977a'], [1, '#3a3036']]} />
      </defs>
      <path d="M8 4 L24 4 C 25 4, 25.5 4.5, 25.5 5.5 L25.5 17 L23 19.5 L21 17.5 L18.5 21 L16 18 L13.5 21.5 L11 18 L8.5 20.5 L6.5 18 L6.5 5.5 C 6.5 4.5, 7 4, 8 4 Z" fill={u('face')} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      <rect x="8.5" y="6.2" width="15" height="8" rx=".8" fill="#5a4a3a" />
      <path d="M7 18 L9 20 L11.2 18.4 L13.6 21.2 L16 18.4 L18.4 21 L21 17.8 L23 19.4 L25.4 17.2" fill="none" stroke="#f0a040" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="10" cy="24" r="1.3" fill="#8a8290" />
      <circle cx="15" cy="26" r="1.1" fill="#6b6670" />
      <circle cx="20" cy="24.5" r="1.2" fill="#8a8290" />
      <circle cx="12.5" cy="29" r=".9" fill="#6b6670" />
      <circle cx="18" cy="29.5" r=".8" fill="#4a4450" />
      <circle cx="23" cy="27.5" r=".9" fill="#f0a040" />
      <circle cx="8" cy="27.5" r=".7" fill="#ffd27a" />
    </Ui>
  );
};

const MapIcon: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <LG id={id('a')} stops={[[0, '#efe2c4'], [1, '#b8a47e']]} />
        <LG id={id('b')} stops={[[0, '#c8b48e'], [1, '#8a7656']]} />
      </defs>
      <path d="M3 7 L11 4 L11 26 L3 29 Z" fill={u('a')} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M11 4 L21 7 L21 29 L11 26 Z" fill={u('b')} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M21 7 L29 4 L29 26 L21 29 Z" fill={u('a')} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M6 24 C 9 20, 12 22, 14 17 C 16 12, 19 15, 22 12" fill="none" stroke="#8e1f2a" strokeWidth="1.5" strokeDasharray="2 1.6" strokeLinecap="round" />
      <path d="M22.5 8.5 L26.5 12.5 M26.5 8.5 L22.5 12.5" stroke="#c23a3a" strokeWidth="2" strokeLinecap="round" />
      <path d="M5 20 L8 19 M15 25 L18 26" stroke="#6a5638" strokeWidth=".9" />
    </Ui>
  );
};

const Settings: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <LG id={id('g')} x2={1} y2={1} stops={[[0, '#e6e0d4'], [0.5, '#9a9286'], [1, '#3a3640']]} />
      </defs>
      <path d={gearPath(16, 16, 14, 10.5, 8)} fill={u('g')} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="16" cy="16" r="6.6" fill="none" stroke="#c9a35b" strokeWidth="1.6" />
      <circle cx="16" cy="16" r="3.8" fill="#14111a" stroke={INK} strokeWidth="1.2" />
    </Ui>
  );
};

const Close: FC<IconProps> = (p) => (
  <Ui p={p}>
    <path d="M8 8 L24 24 M24 8 L8 24" stroke={INK} strokeWidth="7" strokeLinecap="round" />
    <path d="M8 8 L24 24 M24 8 L8 24" stroke="#d8cfbf" strokeWidth="4" strokeLinecap="round" />
  </Ui>
);

const Sound: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <LG id={id('b')} x2={1} y2={0} stops={[[0, '#6a4f22'], [0.4, '#e8c87a'], [1, '#5a4018']]} />
      </defs>
      <path d="M13 4 C 7.5 4, 6.5 9, 6.5 14 C 6.5 18, 4.5 20.5, 3 22.5 L23 22.5 C 21.5 20.5, 19.5 18, 19.5 14 C 19.5 9, 18.5 4, 13 4 Z" fill={u('b')} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="13" cy="25.5" r="2.4" fill="#8a6428" stroke={INK} strokeWidth="1.2" />
      <path d="M22.5 8 C 25 10, 25 14, 22.5 16 M25.5 5 C 30 9, 30 15, 25.5 19" fill="none" stroke="#e8c87a" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M9.5 8 C 8.8 11, 8.8 14, 8.6 17" stroke="#fff" strokeOpacity=".6" strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </Ui>
  );
};

const Music: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <LG id={id('g')} stops={[[0, '#fff1c4'], [0.5, '#e8c87a'], [1, '#8a6428']]} />
      </defs>
      <path d="M11 22 L11 7 L27 4 L27 19" fill="none" stroke={INK} strokeWidth="4.4" strokeLinejoin="round" />
      <path d="M11 22 L11 7 L27 4 L27 19" fill="none" stroke={u('g')} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M11 9 L27 6 L27 9.5 L11 12.5 Z" fill={u('g')} stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      <ellipse cx="7.8" cy="23" rx="4.4" ry="3.4" transform="rotate(-20 7.8 23)" fill={u('g')} stroke={INK} strokeWidth="1.5" />
      <ellipse cx="23.8" cy="20" rx="4.4" ry="3.4" transform="rotate(-20 23.8 20)" fill={u('g')} stroke={INK} strokeWidth="1.5" />
    </Ui>
  );
};

const Lock: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <LG id={id('i')} x2={0.6} y2={1} stops={[[0, '#b9bec6'], [0.5, '#6f7480'], [1, '#24262e']]} />
      </defs>
      <path d="M10 14 L10 10 C 10 3.5, 22 3.5, 22 10 L22 14" fill="none" stroke={INK} strokeWidth="5" />
      <path d="M10 14 L10 10 C 10 3.5, 22 3.5, 22 10 L22 14" fill="none" stroke="#8a8f98" strokeWidth="2.6" />
      <rect x="6" y="13" width="20" height="16" rx="2.4" fill={u('i')} stroke={INK} strokeWidth="1.5" />
      <circle cx="16" cy="19.5" r="2.4" fill="#e8c87a" stroke={INK} strokeWidth="1" />
      <path d="M15 21 L14.4 25.4 L17.6 25.4 L17 21 Z" fill="#e8c87a" stroke={INK} strokeWidth=".8" strokeLinejoin="round" />
    </Ui>
  );
};

const Star: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <RG id={id('g')} cx={0.4} cy={0.35} r={0.7} stops={[[0, '#fffbe0'], [0.45, '#e8c87a'], [1, '#8a6428']]} />
      </defs>
      <path d={starPath(16, 17, 14, 6, 5)} fill={u('g')} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
    </Ui>
  );
};

const Upgrade: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <LG id={id('g')} stops={[[0, '#f6ffd0'], [0.5, '#a8d060'], [1, '#3e6a1a']]} />
      </defs>
      <path d="M16 3 L27 15 L20.5 15 L20.5 29 L11.5 29 L11.5 15 L5 15 Z" fill={u('g')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M16 7 L22.5 13.5" stroke="#fff" strokeOpacity=".6" strokeWidth="1.2" strokeLinecap="round" />
      <path d={starPath(26, 23, 4, 1.1, 4)} fill="#fffbe0" stroke={INK} strokeWidth=".6" />
      <path d={starPath(6, 23, 2.8, 0.8, 4)} fill="#fffbe0" />
    </Ui>
  );
};

const Remove: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <LG id={id('face')} stops={[[0, '#efe4cc'], [1, '#a8977a']]} />
      </defs>
      <CardFace x={7} y={3} w={18} h={25} fill={u('face')} />
      <path d="M9 11 L23 25 M23 11 L9 25" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d="M9 11 L23 25 M23 11 L9 25" stroke="#d23a3a" strokeWidth="3.2" strokeLinecap="round" />
    </Ui>
  );
};

const Flag: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <LG id={id('c')} x2={1} y2={1} stops={[[0, '#e05a4a'], [0.5, '#a82030'], [1, '#4a0a12']]} />
      </defs>
      <path d="M9 5 C 14 3, 18 7, 23 5 C 25 4.4, 27 4, 28 4.5 L 26 11 L28 17.5 C 25 17, 22 19, 18 18 C 14 17, 12 19, 9 18 Z" fill={u('c')} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="5.5" y="3" width="3.4" height="27" rx="1.2" fill="#c9a35b" stroke={INK} strokeWidth="1.3" />
      <circle cx="7.2" cy="3" r="2.2" fill="#e8c87a" stroke={INK} strokeWidth="1.1" />
      <path d="M14 9 L19 9 L16.5 14 Z" fill="#e8c87a" opacity=".85" />
    </Ui>
  );
};

const Skull: FC<IconProps> = (p) => {
  const { id, u } = useDefs();
  return (
    <Ui p={p}>
      <defs>
        <LG id={id('b')} stops={[[0, '#ffffff'], [0.6, '#d8cfbf'], [1, '#7a7468']]} />
      </defs>
      <path d={skullPath(5, 3, 22, 26)} fill={u('b')} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <ellipse cx="11.6" cy="15.2" rx="3.2" ry="3.6" fill={INK} />
      <ellipse cx="20.4" cy="15.2" rx="3.2" ry="3.6" fill={INK} />
      <path d="M16 18.6 L14.6 21.6 L17.4 21.6 Z" fill={INK} />
      <path d="M12 25 L12 28 M16 25.4 L16 28.6 M20 25 L20 28" stroke={INK} strokeWidth="1.3" />
    </Ui>
  );
};

export const UI_ICONS: Record<UiIconId, FC<IconProps>> = {
  energy: Energy,
  gold: Gold,
  hp: Hp,
  block: Block,
  deck: Deck,
  draw_pile: DrawPile,
  discard_pile: DiscardPile,
  exhaust_pile: ExhaustPile,
  map: MapIcon,
  settings: Settings,
  close: Close,
  sound: Sound,
  music: Music,
  lock: Lock,
  star: Star,
  upgrade: Upgrade,
  remove: Remove,
  flag: Flag,
  skull: Skull,
};
