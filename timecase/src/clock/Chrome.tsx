// What both clocks draw over their picture: the time chip (`clock-time`) and the buttons in the bottom corners (docs/PLAN.md 5.5).
import type { ReactElement } from 'react';
import { fmt, timeText, UK } from '../content/uk';
import type { ClockModel, PartId } from './api';

export const PARTS: PartId[] = ['dial', 'rosette0', 'rosette1', 'rosette2', 'rosette3', 'drawer', 'backdoor', 'plate', 'bflap', 'letter', 'under'];
export const PART_NAME: Record<PartId, string> = {
  dial: UK.partDial, rosette0: fmt(UK.partRosette, { n: 1 }), rosette1: fmt(UK.partRosette, { n: 2 }), rosette2: fmt(UK.partRosette, { n: 3 }), rosette3: fmt(UK.partRosette, { n: 4 }),
  drawer: UK.partDrawer, backdoor: UK.partBackdoor, plate: UK.partBackdoor, bflap: UK.partBflap, letter: UK.partLetter, under: UK.partUnder,
};

export function TimeChip({ model }: { model: ClockModel }): ReactElement {
  const h = model.preview ?? model.hands;
  return <p className="clock-chip" data-testid="clock-time">{fmt(UK.clockTime, { time: timeText(h.h, h.m) })}</p>;
}

/** Buttons for the camera: front, back, and (2026 only) the tilt. While the clock lies down only the tilt button is left. */
export function ViewButtons({ model, onView, onTilt }: { model: ClockModel; onView(which: 'front' | 'back'): void; onTilt?(t: boolean): void }): ReactElement {
  return (
    <div className="clock-btns">
      {!model.tilted ? (
        <div className="clock-btns-left">
          <button type="button" className="btn clock-btn" data-testid="btn-view-front" onClick={() => onView('front')}>{UK.btnViewReset}</button>
          <button type="button" className="btn clock-btn" data-testid="btn-view-back" onClick={() => onView('back')}>{UK.btnViewBack}</button>
        </div>
      ) : <span />}
      {model.side === 'present' && onTilt ? (
        <button type="button" className="btn clock-btn" data-testid="btn-tilt" aria-pressed={model.tilted} onClick={() => onTilt(!model.tilted)}>{model.tilted ? UK.btnUnflip : UK.btnFlip}</button>
      ) : null}
    </div>
  );
}

/** Real buttons for every part, out of sight: assistive technology and tests reach what a canvas cannot show. */
export function PartButtons({ onTap, skip }: { onTap(p: PartId): void; skip?: ReadonlySet<PartId> }): ReactElement {
  return (
    <ul className="clock-sr" aria-label={UK.clockHint}>
      {PARTS.filter((p) => !skip?.has(p)).map((p) => (
        <li key={p}><button type="button" tabIndex={-1} data-testid={`part-${p}`} aria-label={PART_NAME[p]} onClick={() => onTap(p)} /></li>
      ))}
    </ul>
  );
}
