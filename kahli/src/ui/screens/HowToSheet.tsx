// STUB (step 0). WS-C replaces it with the five live screens (docs/PLAN.md 3.7); keeps `howto-sheet`, closes through `openShellSheet(null)`
// and marks the how-to seen (`markHowToSeen`).
import { useEffect, type ReactElement } from 'react';
import { UK } from '../../content/uk';
import { markHowToSeen } from '../../state/profile';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';

export function HowToSheet(): ReactElement {
  const close = useApp((s) => s.openShellSheet);
  useEffect(() => { markHowToSeen(); }, []);
  return (
    <Sheet testId="howto-sheet" title={UK.howTitle} onClose={() => close(null)}>
      <ul className="how">{UK.how.map((h) => <li key={h.id} className="how-card" data-testid={`howto-page-${h.id}`}><h3>{h.h}</h3><p>{h.p}</p></li>)}</ul>
      <p className="how-tip">{UK.howKinds}</p>
    </Sheet>
  );
}
