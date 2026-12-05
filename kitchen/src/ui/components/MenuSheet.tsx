import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import { leaveGame } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import { Sheet } from './Sheet';

export function MenuSheet(): ReactElement {
  const openSheet = useApp((s) => s.openSheet);
  const setConfirm = useApp((s) => s.setConfirm);
  return (
    <Sheet testId="menu-sheet" title={UK.btnMenu} onClose={() => openSheet(null)}>
      <button type="button" className="btn" data-testid="btn-menu-howto" onClick={() => openSheet({ k: 'howto' })}>{UK.btnHowTo}</button>
      <button type="button" className="btn" data-testid="btn-leave" onClick={() => setConfirm('leave')}>{UK.btnLeave}</button>
    </Sheet>
  );
}

export function Confirm(): ReactElement | null {
  const confirm = useApp((s) => s.confirm);
  const mode = useApp((s) => s.snap.mode);
  const setConfirm = useApp((s) => s.setConfirm);
  if (!confirm) return null;
  return (
    <div className="sheet-root confirm-root">
      <div className="sheet-backdrop" aria-hidden="true" onClick={() => setConfirm(null)} />
      <section className="dialog" role="alertdialog" aria-modal="true" data-testid="confirm">
        <p>{mode === 'online' ? UK.leaveConfirm : UK.leaveConfirmLocal}</p>
        <div className="row">
          <button type="button" className="btn" data-testid="confirm-no" onClick={() => setConfirm(null)}>{UK.btnNo}</button>
          <button type="button" className="btn primary" data-testid="confirm-yes" onClick={() => { setConfirm(null); leaveGame(); }}>{UK.btnYes}</button>
        </div>
      </section>
    </div>
  );
}
