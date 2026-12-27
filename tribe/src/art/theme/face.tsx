// The face: eyes, brows and mouth by mood, with the hand-made changes on top. Card units; eyes at (31, 26) and (43, 26).
import type { ReactElement } from 'react';
import { HIDE, PINE, RED } from './colors.ts';
import type { PortraitSpec } from './parts.ts';

const S = { fill: 'none', stroke: PINE, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function Dots({ dx = 0, dy = 0, r = 1.9 }: { dx?: number; dy?: number; r?: number }): ReactElement {
  return <><circle cx={31 + dx} cy={26 + dy} r={r} fill={PINE} /><circle cx={43 + dx} cy={26 + dy} r={r} fill={PINE} /></>;
}

function Lids({ skin }: { skin: string }): ReactElement {
  return (
    <>
      <Dots />
      <path d="M28 23.2H34V26H28ZM40 23.2H46V26H40Z" fill={skin} />
      <path {...S} d="M28.4 25.8H33.8M40.4 25.8H45.8" />
    </>
  );
}

export function Eyes({ spec, skin }: { spec: PortraitSpec; skin: string }): ReactElement {
  const r = spec.age === 'child' ? 2.3 : 1.9;
  switch (spec.eyes) {
    case 'wink': return <><circle cx="31" cy="26" r={r} fill={PINE} /><path {...S} d="M40.4 26.6Q43 23.6 45.6 26.6" /></>;
    case 'content': return <path {...S} d="M28.4 25.4Q31 28.6 33.6 25.4M40.4 25.4Q43 28.6 45.6 25.4" />;
    case 'tired': return <><Lids skin={skin} /><path {...S} strokeWidth="1.1" opacity=".55" d="M28.6 29.2Q31 30.4 33.4 29.2M40.6 29.2Q43 30.4 45.4 29.2" /></>;
    case 'squint': return <path {...S} d="M28.4 25L33.2 26.6L28.6 27.8M45.6 25L40.8 26.6L45.4 27.8" />;
    default: break;
  }
  const dx = spec.eyes === 'side' ? -1.8 : 0, dy = spec.eyes === 'up' ? -1.8 : 0;
  switch (spec.mood) {
    case 'sleepy': return <path {...S} d="M28.4 26Q31 29 33.6 26M40.4 26Q43 29 45.6 26" />;
    case 'smug': return <Lids skin={skin} />;
    case 'grin': return <path {...S} d="M28.4 27Q31 23.4 33.6 27M40.4 27Q43 23.4 45.6 27" />;
    case 'oops': return (
      <>
        <circle cx="31" cy="26" r="3.5" fill="#fff" /><circle cx="43" cy="26" r="3.5" fill="#fff" />
        <circle cx={31.4 + dx} cy={26.3 + dy} r="1.6" fill={PINE} /><circle cx={43.4 + dx} cy={26.3 + dy} r="1.6" fill={PINE} />
      </>
    );
    default: return <Dots dx={dx} dy={dy} r={r} />;
  }
}

/** Brows are drawn over the hair, so a fringe never hides the mood. */
export function Brows({ spec }: { spec: PortraitSpec }): ReactElement | null {
  const d = {
    smug: 'M27.6 21.2L33.4 19.4M40.8 22.4H46',
    grumpy: 'M27.6 20.6L34 23.4M46.4 20.6L40 23.4',
    oops: 'M28.4 20.4L32 19.2M42 19.2L45.6 20.4',
    talk: 'M28 21.4Q31 19 34 21.4M40 21.4Q43 19 46 21.4',
    calm: null, sleepy: null, grin: null,
  }[spec.mood];
  return d ? <path {...S} d={d} /> : null;
}

export function Mouth({ spec }: { spec: PortraitSpec }): ReactElement {
  switch (spec.mouth) {
    case 'blow': return <circle cx="37" cy="35" r="2.6" fill="none" stroke={PINE} strokeWidth="2" />;
    case 'wobble': return <path {...S} d="M31.6 35.6Q33.4 33 35.2 35T38.8 35T42.4 34.6" />;
    case 'sealed': return <path {...S} d="M33.6 34.6H40.4" />;
    case 'chew': return <path {...S} d="M33.6 34Q36 36.6 38 34.6Q39.6 33.4 41 34.4" />;
    case 'tongue': return (
      <>
        <path d="M31.4 32.4H42.6C42.6 38 31.4 38 31.4 32.4Z" fill={PINE} />
        <path d="M37.4 34.6H43V39.2A2.8 2.8 0 0 1 37.4 39.2Z" fill="#E2604E" stroke={PINE} strokeWidth="1" />
        <path d="M40.2 35.4V38.6" stroke="#A8362A" strokeWidth="1" />
      </>
    );
    default: break;
  }
  switch (spec.mood) {
    case 'sleepy': return <path {...S} d="M35 35H39" />;
    case 'smug': return <path {...S} d="M33.4 35.6Q38 36.6 41.6 32.8" />;
    case 'grin': return <><path d="M31 32H43C43 40.6 31 40.6 31 32Z" fill={PINE} /><path d="M32.4 32.6H41.6V34.4H32.4Z" fill={HIDE} /></>;
    case 'oops': return <ellipse cx="37" cy="35.4" rx="2.1" ry="2.7" fill={PINE} />;
    case 'talk': return <><path d="M32.6 32.6H41.4C41.4 39.4 32.6 39.4 32.6 32.6Z" fill={PINE} /><path d="M34.6 36.6Q37 35 39.4 36.6Q37 38.6 34.6 36.6Z" fill="#D9674C" /></>;
    case 'grumpy': return <path {...S} d="M33 36.4Q37 33 41 36.4" />;
    default: return <path {...S} d="M33 34Q37 37.4 41 34" />;
  }
}

export function Cheeks(): ReactElement {
  return <><circle cx="27.8" cy="31" r="2.8" fill={RED} opacity=".38" /><circle cx="46.2" cy="31" r="2.8" fill={RED} opacity=".38" /></>;
}
