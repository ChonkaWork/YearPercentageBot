// One person from the shoulders up, in card units (the field is x 3..77, its floor is y 63). Layers bottom to top.
import type { ReactElement } from 'react';
import { CLOTH, EMBER, HIDE, PALETTE, PINE, RED, ROLE_LOOK, SKIN_SHADE, WOOD } from './colors.ts';
import { Brows, Cheeks, Eyes, Mouth } from './face.tsx';
import { BackHair, FacialHair, FrontHair, Headwear } from './hair.tsx';
import type { PortraitSpec, Tool } from './parts.ts';
import { Behind, Front } from './props.tsx';

const BODY = {
  slim: 'M14 68V64C14 51 24 45.5 37 45.5S60 51 60 64V68Z',
  mid: 'M9 68V64C9 50 22 45 37 45S65 50 65 64V68Z',
  stout: 'M3 68V63C3 49 19 43 37 43S71 49 71 63V68Z',
} as const;
const OWN_CLOTH: Partial<Record<PortraitSpec['role'], number>> = { r2: 3 }; // a craft never wears its own colour
const clothOf = (spec: PortraitSpec): string => CLOTH[OWN_CLOTH[spec.role] === spec.cloth ? (spec.cloth + 1) % 5 : spec.cloth]!;

function Shoulders({ spec, detail }: { spec: PortraitSpec; detail: boolean }): ReactElement {
  const k = ROLE_LOOK[spec.role];
  const cloth = clothOf(spec);
  const trim = !detail || spec.role === 'r2' ? 'none' : spec.trim;
  const shawl = spec.role === 'r2' && spec.tool !== 'none';
  const trimInk = spec.cloth === 0 ? k.dark : HIDE;
  return (
    <>
      <path d={BODY[spec.build]} fill={cloth} />
      <rect x={spec.build === 'stout' ? 30.5 : 32} y="36" width={spec.build === 'stout' ? 13 : spec.build === 'slim' ? 9 : 10} height="13" rx="4" fill={SKIN_SHADE[spec.skin]} />
      {trim === 'v' && <path d="M24 46L37 58L50 46" stroke={trimInk} strokeWidth="2.4" fill="none" />}
      {trim === 'beads' && [[26, 48], [31, 51.6], [37, 53], [43, 51.6], [48, 48]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.9" fill={EMBER} />)}
      {trim === 'belt' && <><path d="M15 54H59L61 59H13Z" fill={k.dark} />{[20, 29, 38, 47, 55].map((x) => <circle key={x} cx={x} cy="56.5" r="1.4" fill={HIDE} />)}</>}
      {shawl && (
        <>
          <path d={spec.build === 'stout' ? 'M4 64C7 47 25 43 37 53C49 43 67 47 70 64Z' : 'M9 64C12 48 25 44 37 53C49 44 62 48 65 64Z'} fill={HIDE} />
          <g fill={k.dark}>{[[18, 54], [26, 51], [48, 51], [56, 54], [37, 58]].map(([x, y]) => <path key={x} d={`M${x} ${y! - 3}L${x! + 3} ${y}L${x} ${y! + 3}L${x! - 3} ${y}Z`} />)}</g>
        </>
      )}
      {spec.tool === 'none' && spec.role === 'r2' && <path d="M26 46L30 68M48 46L44 68" stroke={SKIN_SHADE[spec.skin]} strokeWidth="6" />}
    </>
  );
}

function Head({ head, skin }: { head: PortraitSpec['head']; skin: string }): ReactElement {
  if (head === 'long') return <ellipse cx="37" cy="26.6" rx="12.6" ry="15.4" fill={skin} />;
  if (head === 'broad') return <rect x="23" y="12" width="28" height="29.4" rx="11" fill={skin} />;
  return <ellipse cx="37" cy="26.4" rx="14" ry="14.4" fill={skin} />;
}

/** Everything that belongs to the person; `detail` is off on mini cards. */
export function Person({ spec, detail }: { spec: PortraitSpec; detail: boolean }): ReactElement {
  const skin = PALETTE.skin[spec.skin], shade = SKIN_SHADE[spec.skin];
  const hairColor = spec.age === 'old' ? PALETTE.hair[3] : PALETTE.hair[spec.hairColor];
  // A child is smaller all over and keeps its shoulders on the floor of the field.
  const small = spec.age === 'child' ? 'translate(37 64) scale(.9) translate(-37 -64)' : undefined;
  const nose = [
    <path key="n" d="M36.6 27.4V30.4H38.8" stroke={shade} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />,
    <path key="n" d="M38.4 27.6C35.2 28.4 35.2 31.4 38.4 31.4" stroke={shade} strokeWidth="2" fill="none" strokeLinecap="round" />,
    <circle key="n" cx="37" cy="29.6" r="1.9" fill={shade} />,
  ][spec.nose]!;
  const headTilt = spec.tilt ? `rotate(${spec.tilt} 37 40)` : undefined;
  return (
    <g transform={small}>
      {spec.props.map((p) => <Behind key={p} prop={p} />)}
      <g transform={headTilt}><BackHair hair={spec.hair} color={hairColor} /></g>
      <Shoulders spec={spec} detail={detail} />
      <g transform={headTilt}>
        <circle cx="23.4" cy="28" r="3" fill={shade} /><circle cx="50.6" cy="28" r="3" fill={shade} />
        {spec.earring && <><circle cx="23" cy="32.4" r="1.9" fill={EMBER} /><circle cx="51" cy="32.4" r="1.9" fill={EMBER} /></>}
        <Head head={spec.head} skin={skin} />
        {detail && (spec.cheeks || spec.mood === 'grin') && <Cheeks />}
        {spec.mouth === 'chew' && <circle cx="45.6" cy="33" r="5" fill={skin} stroke={shade} strokeWidth="1.2" />}
        {spec.mouth === 'blow' && <><circle cx="28.6" cy="33" r="5" fill={skin} stroke={shade} strokeWidth="1.2" /><circle cx="45.4" cy="33" r="5" fill={skin} stroke={shade} strokeWidth="1.2" /></>}
        <FacialHair facial={spec.look === 'f' ? 'none' : spec.facial} color={hairColor} />
        {spec.age === 'old' && <path d="M26 23.4L28 24.6M26 29.4L28.4 28.4M48 23.4L46 24.6M48 29.4L45.6 28.4" stroke={shade} strokeWidth="1.2" fill="none" strokeLinecap="round" />}
        {spec.age === 'child' && <g fill={shade}><circle cx="28" cy="30.4" r=".8" /><circle cx="30.6" cy="31.4" r=".8" /><circle cx="43.4" cy="31.4" r=".8" /><circle cx="46" cy="30.4" r=".8" /></g>}
        <Eyes spec={spec} skin={skin} />
        <Mouth spec={spec} />
        {nose}
        <FrontHair hair={spec.hair} color={hairColor} skin={skin} />
        <Headwear hat={spec.hat} role={spec.role} color={hairColor} />
        <Brows spec={spec} />
        {spec.mood === 'oops' && !spec.props.includes('frog') && <path transform={spec.role === 'r4' ? 'translate(53 14)' : 'translate(58 24)'} d="M0 -5C2.4 -1.6 2.8 -.6 2.8 .6A2.8 2.8 0 0 1 -2.8 .6C-2.8 -.6 -2.4 -1.6 0 -5Z" fill="#9FD4F5" />}
      </g>
    </g>
  );
}

/** The craft's own thing, standing at x 68. */
export function CraftThing({ role, tool }: { role: PortraitSpec['role']; tool: Tool }): ReactElement | null {
  if (tool === 'none' && role !== 'r2') return null;
  switch (role) {
    case 'r1': return (
      <g transform={tool === 'flipped' ? 'rotate(180 68 36)' : undefined}>
        <path d="M68 63V20" stroke={WOOD} strokeWidth="3.2" /><ellipse cx="68" cy="15" rx="5.4" ry="9.4" fill={WOOD} /><path d="M68 8V22" stroke="#6B4323" strokeWidth="1.4" />
        {tool === 'flipped' && <path d="M64 63H72" stroke={WOOD} strokeWidth="3.2" strokeLinecap="round" />}
      </g>
    );
    case 'r2': return <><circle cx="66.5" cy="53" r="8" fill="#AE3A1C" /><path d="M59.8 50Q66 46 73 50M59 55Q66 50 74.4 54.6M62 59.6Q67 55 73 58.6" fill="none" stroke="#F0A78C" strokeWidth="1.5" /></>;
    case 'r3': return <><path d="M68 63V24" stroke={WOOD} strokeWidth="3.2" /><circle cx="68" cy="18" r="7" fill="#5A3A22" /><path d="M63 17A5.2 5.2 0 0 0 73 17Z" fill={HIDE} /></>;
    case 'r4': return (
      <>
        <path d="M57 36C64 36 67 29 62 26C58 23.4 54.6 28 58 30.4" fill="none" stroke={HIDE} strokeWidth="2.4" strokeLinecap="round" />
        <path fill={EMBER} d="M69 13L70.3 16.7L74 18L70.3 19.3L69 23L67.7 19.3L64 18L67.7 16.7Z" />
      </>
    );
    case 'r5': return (
      <>
        <path d="M68 63V32" stroke="#5B3517" strokeWidth="3.6" />
        {tool === 'out' ? (
          <>
            <ellipse cx="68" cy="31" rx="4.6" ry="3.4" fill={PINE} /><circle cx="66.4" cy="30.4" r="1" fill={RED} />
            <path d="M68 26C62 21 73 17 67 12S68 5 71 3" fill="none" stroke={HIDE} strokeWidth="2.4" strokeLinecap="round" opacity=".85" />
          </>
        ) : (
          <>
            <path fill={EMBER} d="M68 10C69 16 75.5 19 75.5 26A7.5 7.5 0 0 1 60.5 26C60.5 22 63 21 64 17C66 18 67.6 15.6 68 10Z" />
            <path fill="#FFE9A8" d="M68 21C70 24 71.4 25.4 71.4 28A3.4 3.4 0 0 1 64.6 28C64.6 25.4 66 24 68 21Z" />
          </>
        )}
      </>
    );
  }
}

const Z = 'M52.4 17H56.2L52.4 21.6H56.2M55.6 6.4H61L55.6 12.6H61';

/**
 * The person, the craft's thing and the props, standing on y = 63. `extra` is the height the field has gained
 * (or lost) against its 60 units: the person grows up to a little into it.
 */
export function Scene({ spec, extra, detail }: { spec: PortraitSpec; extra: number; detail: boolean }): ReactElement {
  const s = extra >= 0 ? Math.min(1.11, 1 + extra * .006) : Math.max(.6, 1 + extra / 62);
  const t = Math.round(s * 1000) / 1000;
  const paint = { skin: PALETTE.skin[spec.skin], shade: SKIN_SHADE[spec.skin], cloth: clothOf(spec), on: ROLE_LOOK[spec.role].on, hair: PALETTE.hair[spec.hairColor] };
  return (
    <>
      <g transform={`translate(40 63) scale(${t}) translate(-40 -63)`}>
        <Person spec={spec} detail={detail} />
      </g>
      <g transform={`translate(68 63) scale(${Math.min(t, 1.08)} ${t}) translate(-68 -63)`}>
        <CraftThing role={spec.role} tool={spec.tool} />
      </g>
      <g transform={`translate(40 63) scale(${t}) translate(-40 -63)`}>
        {spec.props.map((p) => <Front key={p} prop={p} p={paint} />)}
        {spec.mood === 'sleepy' && <path d={Z} stroke={ROLE_LOOK[spec.role].on} strokeWidth="1.8" fill="none" strokeLinejoin="round" strokeLinecap="round" />}
      </g>
    </>
  );
}
