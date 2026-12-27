// The bare how-to of step 0: all five pages one under another. WS-B makes it the pager of PLAN 4.6.
import { useEffect, type ReactElement } from 'react';
import { UK } from '../../content/theme/uk';
import { markHowToSeen } from '../../state/profile';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';

export function HowToSheet(): ReactElement {
  const openShellSheet = useApp((s) => s.openShellSheet);
  const inGame = useApp((s) => s.snap.status === 'game');
  useEffect(markHowToSeen, []);
  return (
    <Sheet testId="howto-sheet" title={UK.howTitle} onClose={() => openShellSheet(null)}>
      {UK.how.map((p) => (
        <section key={p.id} data-testid={`howto-page-${p.id}`}>
          <h3>{p.h}</h3>
          <p>{p.p}</p>
        </section>
      ))}
      <p className="note">{UK.howTip}</p>
      {inGame ? <button type="button" className="btn" data-testid="btn-leave" onClick={() => openShellSheet('leave')}>{UK.btnLeave}</button> : null}
    </Sheet>
  );
}
