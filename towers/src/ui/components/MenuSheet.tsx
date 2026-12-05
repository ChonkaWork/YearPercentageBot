// The menu (docs/PLAN.md 4.7): how to play, resign, leave.
import type { ReactElement } from 'react';
import { UK } from '../../content/uk.ts';
import { useApp } from '../../state/store.ts';
import { Sheet } from './Sheet.tsx';

export function MenuSheet(): ReactElement {
  const open = useApp((s) => s.openSheet);
  const phase = useApp((s) => s.snap.view?.phase);
  return (
    <Sheet testId="menu-sheet" title={UK.menuTitle} onClose={() => open(null)}>
      <button type="button" className="btn big" data-testid="btn-menu-howto" onClick={() => open({ k: 'howto' })}>{UK.btnHowTo}</button>
      {phase === 'play' ? <button type="button" className="btn big" data-testid="btn-resign" onClick={() => open({ k: 'resign' })}>{UK.btnResign}</button> : null}
      <button type="button" className="btn big" data-testid="btn-leave" onClick={() => open({ k: 'leave' })}>{UK.btnLeave}</button>
    </Sheet>
  );
}
