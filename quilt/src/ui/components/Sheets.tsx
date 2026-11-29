// The sheets that can open over any screen: how to play, their quilt, leaving.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { leaveGame } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import { Quilt } from './Quilt';
import { Sheet } from './Sheet';
import { quiltCell, useViewport } from '../../platform/useViewport';

function HowTo(): ReactElement {
  const close = () => useApp.getState().openSheet(null);
  const inGame = useApp((s) => s.snap.status === 'game' || s.snap.status === 'lobby');
  return (
    <Sheet testId="howto-sheet" title={UK.howTitle} onClose={close}>
      <ol className="how">
        {UK.how.map((c, i) => <li key={i} className="how-card"><h3>{c.h}</h3><p>{c.p}</p></li>)}
      </ol>
      <p className="how-tip">{UK.howTip}</p>
      {inGame ? <button type="button" className="btn btn-ghost" data-testid="btn-leave" onClick={() => useApp.getState().openSheet('leave')}>{UK.btnLeave}</button> : null}
    </Sheet>
  );
}

function TheirQuilt(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const size = useViewport();
  const v = snap.view;
  if (!v) return null;
  const other = v.you === 0 ? 1 : 0;
  const p = v.players[other];
  const name = snap.names[other] ?? '';
  const cell = Math.min(40, Math.floor((size.w - 56) / 8));
  void quiltCell;
  return (
    <Sheet testId="their-quilt-sheet" title={fmt(UK.theirQuiltTitle, { name })} onClose={() => useApp.getState().openSheet(null)}>
      <div className="their-quilt">
        <Quilt rows={p.rows} placed={p.placed} cell={cell} testId="their-quilt" label={fmt(UK.theirQuiltTitle, { name })} />
        <p className="their-score" data-testid="their-score">{fmt(UK.scoreNow, { n: p.score })} · {fmt(UK.holesAria, { n: p.holes })}</p>
      </div>
    </Sheet>
  );
}

function Leave(): ReactElement {
  const mode = useApp((s) => s.snap.mode);
  return (
    <Sheet testId="leave-sheet" title={UK.btnLeave} onClose={() => useApp.getState().openSheet(null)}>
      <p className="confirm-text">{mode === 'online' ? UK.leaveConfirm : UK.leaveConfirmLocal}</p>
      <div className="confirm-row">
        <button type="button" className="btn" data-testid="btn-leave-yes" onClick={() => { leaveGame(); }}>{UK.btnYes}</button>
        <button type="button" className="btn btn-ghost" data-testid="btn-leave-no" onClick={() => useApp.getState().openSheet(null)}>{UK.btnNo}</button>
      </div>
    </Sheet>
  );
}

export function Sheets(): ReactElement | null {
  const sheet = useApp((s) => s.sheet);
  if (sheet === 'howto') return <HowTo />;
  if (sheet === 'theirs') return <TheirQuilt />;
  if (sheet === 'leave') return <Leave />;
  return null;
}
