// The figure of an exhibit (docs/PLAN.md 9.4). From 41 px up it stands on its plinth, `back` under a glass dome;
// up to 40 px it is a medallion with the head only.
import { useId, type ReactElement } from 'react';
import { HALL_LOOK, PALETTE } from '../content/look.ts';
import type { ExhibitId, Hall } from '../shared/types.ts';
import { baba, armor, cannon, jug, portrait } from './antiq.tsx';
import { carpet, clock, featherbed, mammoth, phone, samovar } from './home.tsx';
import { box, f, s, WHITE, c } from './kit.tsx';
import { bear, boar, hedgehog, owl, pike } from './nature.tsx';
import type { ExState, Figure } from './types.ts';

/** head: x, y and side of the square shown in a medallion. hung: it hangs or floats, no plinth of its own. */
export const FIGURES: Record<string, { draw: Figure; hall: Hall; head: readonly [number, number, number]; hung?: true }> = {
  boar: { draw: boar, hall: 'nature', head: [7, 6, 86] },
  hedgehog: { draw: hedgehog, hall: 'nature', head: [13, 18, 74] },
  bear: { draw: bear, hall: 'nature', head: [18, -1, 64] },
  owl: { draw: owl, hall: 'nature', head: [13, 1, 74] },
  pike: { draw: pike, hall: 'nature', head: [30, 13, 70], hung: true },
  armor: { draw: armor, hall: 'antiq', head: [19, -1, 68] },
  baba: { draw: baba, hall: 'antiq', head: [20, -1, 60] },
  portrait: { draw: portrait, hall: 'antiq', head: [14, 2, 72], hung: true },
  cannon: { draw: cannon, hall: 'antiq', head: [24, 6, 76] },
  jug: { draw: jug, hall: 'antiq', head: [15, 0, 70] },
  samovar: { draw: samovar, hall: 'home', head: [12, -1, 78] },
  phone: { draw: phone, hall: 'home', head: [9, 18, 76] },
  carpet: { draw: carpet, hall: 'home', head: [19, 0, 68], hung: true },
  clock: { draw: clock, hall: 'home', head: [14, 1, 72] },
  featherbed: { draw: featherbed, hall: 'home', head: [13, 8, 76] },
  mammoth: { draw: mammoth, hall: 'nature', head: [8, 4, 84] },
};

const plinth = (
  <>
    {box(14, 90, 72, 9.5, 2, PALETTE.woodHi)}{box(14, 90, 72, 2.4, 1.2, '#A9744A')}
    {f('M62 92.4H86V97.5Q86 99.5 84 99.5H58Z', PALETTE.wood)}
    {box(41, 93.4, 18, 4.4, 1, PALETTE.brass)}{s('M45 95.6H55', PALETTE.brassLo, 1.2)}
  </>
);

const dome = (
  <>
    {f('M7 91V46C7 17 25 3 50 3S93 17 93 46V91Z', '#CFEAF0', 0.13)}
    {s('M7 91V46C7 17 25 3 50 3S93 17 93 46V91', WHITE, 1.8, 0.7)}
    {s('M14 56V46C14 27 24 15 39 10', WHITE, 4, 0.8)}{s('M14 65V69', WHITE, 4, 0.8)}
    {s('M85 40Q87 46 87 54V74', WHITE, 1.8, 0.45)}
    {c(50, 3.6, 3.8, PALETTE.gold)}
    {box(3, 89, 94, 10.5, 3, PALETTE.woodHi)}{box(3, 89, 94, 2.8, 1.4, '#A9744A')}
    {box(40, 93.4, 20, 4.4, 1, PALETTE.gold)}{s('M44 95.6H56', PALETTE.brassLo, 1.2)}
  </>
);

export function Exhibit({ id, state, size }: { id: ExhibitId; state: ExState; size: number }): ReactElement {
  const fig = FIGURES[id] ?? FIGURES.boar!;
  const clip = `ex${useId().replace(/:/g, '')}`;
  const svg = { width: size, height: size, 'aria-hidden': true, focusable: false, 'data-art': id, 'data-state': state, style: { display: 'block', flex: 'none' } } as const;
  if (size <= 40) {
    // a round medallion with the head only
    const [x, y, side] = fig.head;
    const scale = 92 / side;
    return (
      <svg {...svg} viewBox="0 0 100 100">
        <clipPath id={clip}><circle cx="50" cy="50" r="47" /></clipPath>
        {c(50, 50, 48, HALL_LOOK[fig.hall].deep)}
        <g clipPath={`url(#${clip})`}>
          <g transform={`translate(4 4) scale(${scale.toFixed(3)}) translate(${-x} ${-y})`}>{fig.draw(state)}</g>
          {state === 'back' && s('M10 52C10 28 26 12 48 10', WHITE, 6, 0.85)}
        </g>
        <circle cx="50" cy="50" r="47.5" fill="none" stroke={state === 'back' ? PALETTE.gold : PALETTE.brass} strokeWidth="5" />
      </svg>
    );
  }
  return (
    <svg {...svg} viewBox="0 0 100 100">
      {state === 'back' ? (
        <>
          <g transform="translate(50 89) scale(.82) translate(-50 -90)">{fig.draw(state)}</g>
          {dome}
        </>
      ) : (
        <>
          {!fig.hung && plinth}
          {fig.draw(state)}
        </>
      )}
    </svg>
  );
}
