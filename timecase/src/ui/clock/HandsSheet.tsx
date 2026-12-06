// The hands sheet of the past (docs/PLAN.md 5.7): the card text on top, two steppers, the clock behind the sheet shows the preview live.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { UK } from '../../content/uk';
import { send } from '../../game/sessionHost';
import type { GameView, Hands } from '../../shared/types';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';

const same = (a: Hands, b: Hands): boolean => a.h === b.h && a.m === b.m;

export function HandsSheet({ v }: { v: GameView }): ReactElement {
  const closeSheet = useApp((s) => s.closeSheet);
  const setClockUi = useApp((s) => s.setClockUi);
  const card = v.opened.find((n) => n.at === 'part:dial');
  const now = v.clock.hands;
  const [h, setH] = useState(now.h);
  const [m, setM] = useState(now.m);
  const sent = useRef<Hands | null>(null);

  // the clock behind the sheet follows the steppers at once
  useEffect(() => { setClockUi({ preview: { h, m } }); }, [h, m, setClockUi]);
  // what was sent has arrived: the preview is the real value now, so the sheet can go without the hands jumping back
  useEffect(() => { if (sent.current && same(sent.current, now)) closeSheet(); }, [now, closeSheet]);

  const step = (set: (f: (x: number) => number) => void, d: number, lo: number, hi: number): void => set((x) => (x + d > hi ? lo : x + d < lo ? hi : x + d));
  const equal = same({ h, m }, now);
  return (
    <Sheet testId="hands-sheet" title={UK.handsTitle} onClose={closeSheet}>
      {card ? <div className="paper-card clamp" data-testid="hands-card" tabIndex={0}>{card.text}</div> : null}
      <div className="stepper-grid">
        <div className="stepper2">
          <label>{UK.handsHour}</label>
          <div className="row">
            <button type="button" className="btn" data-testid="hands-h-minus" aria-label={`${UK.handsHour} −`} onClick={() => step(setH, -1, 1, 12)}>−</button>
            <span className="value" data-testid="hands-h-value">{h}</span>
            <button type="button" className="btn" data-testid="hands-h-plus" aria-label={`${UK.handsHour} +`} onClick={() => step(setH, 1, 1, 12)}>+</button>
          </div>
        </div>
        <div className="stepper2">
          <label>{UK.handsMinute}</label>
          <div className="row">
            <button type="button" className="btn" data-testid="hands-m-minus" aria-label={`${UK.handsMinute} −`} onClick={() => step(setM, -5, 0, 55)}>−</button>
            <span className="value" data-testid="hands-m-value">{String(m).padStart(2, '0')}</span>
            <button type="button" className="btn" data-testid="hands-m-plus" aria-label={`${UK.handsMinute} +`} onClick={() => step(setM, 5, 0, 55)}>+</button>
          </div>
        </div>
      </div>
      {equal ? <p className="note" data-testid="hands-same">{UK.handsSame}</p> : null}
      <div className="sheet-actions">
        <button type="button" className="btn primary" data-testid="btn-hands-set" disabled={equal} onClick={() => { sent.current = { h, m }; send({ t: 'hands', h, m }); }}>{UK.btnHandsSet}</button>
      </div>
    </Sheet>
  );
}
