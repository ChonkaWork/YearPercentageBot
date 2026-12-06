// The one-device strip (docs/PLAN.md 3.7): shown while a solo game runs. `btn-solo-switch` flips the seat.
// In `play` it sits inline above the tab bar (GameScreen renders it with `inline`); on the other screens App renders it fixed at the bottom.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { setSeat } from '../../game/sessionHost';
import { useApp } from '../../state/store';

export function SoloStrip({ inline }: { inline?: boolean }): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const v = snap.view;
  if (snap.mode !== 'solo' || snap.status !== 'game' || !v) return null;
  const playing = v.phase === 'play';
  if (playing !== !!inline) return null;
  return (
    <div className={'solo-strip' + (inline ? ' inline' : ' fixed')} data-testid="solo-strip" data-seat={snap.seat}>
      <span>{UK.soloBanner}</span>
      <button type="button" className="btn" data-testid="btn-solo-switch" onClick={() => setSeat(snap.seat === 0 ? 1 : 0)}>
        {fmt(UK.soloSwitch, { side: v.sides[v.side].name })}
      </button>
    </div>
  );
}
