// One-device mode: shows who is playing now and switches the seat (PLAN 9.2).
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { setSeat } from '../../game/sessionHost';
import { useApp } from '../../state/store';

export function SoloStrip(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  if (snap.link !== 'local' || snap.status !== 'game' || !snap.view) return null;
  const v = snap.view;
  const other = v.role === 'scout' ? 'scribe' : 'scout';
  return (
    <div className="solo-strip">
      <span>{UK.soloBanner}</span>
      <button type="button" data-testid="solo-switch" data-role={v.role} onClick={() => setSeat(snap.seat === 0 ? 1 : 0)}
        aria-label={fmt(UK.soloSwitch, { role: v.roles[v.role].name })} title={v.roles[other].name}>
        {fmt(UK.soloSwitch, { role: v.roles[v.role].name })}
      </button>
    </div>
  );
}
