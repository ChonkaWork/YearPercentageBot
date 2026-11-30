// The how-to sheet (docs/PLAN.md 3.5). Bare version of step 0: WS-B styles it.
import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import { markHowToSeen } from '../../state/profile';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';

export function HowToSheet(): ReactElement {
  const close = (): void => { markHowToSeen(); useApp.getState().openShellSheet(null); };
  return (
    <Sheet testId="howto-sheet" title={UK.howTitle} onClose={close}>
      <ol className="how">{UK.how.map((c) => <li key={c.h} className="how-card"><h3>{c.h}</h3><p>{c.p}</p></li>)}</ol>
      <p className="how-tip">{UK.howTip}</p>
    </Sheet>
  );
}
