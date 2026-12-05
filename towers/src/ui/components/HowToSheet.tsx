// The how-to sheet (docs/PLAN.md 4.7): `UK.how`; the charms paragraph only when the game has charms, or from the Title.
import type { ReactElement } from 'react';
import { UK } from '../../content/uk.ts';
import { markHowToSeen } from '../../state/profile.ts';
import { useApp } from '../../state/store.ts';
import { Sheet } from './Sheet.tsx';

export function HowToSheet(): ReactElement {
  const close = useApp((s) => s.openSheet);
  const charms = useApp((s) => s.snap.view?.opts.powers ?? true);
  const done = (): void => { markHowToSeen(); close(null); };
  return (
    <Sheet testId="howto-sheet" title={UK.howTitle} onClose={done}>
      <ul className="how">
        {UK.how.filter((x) => charms || x.h !== 'Чари').map((x) => <li key={x.h} className="how-card"><h3>{x.h}</h3><p>{x.p}</p></li>)}
      </ul>
      <p className="how-tip">{UK.howTip}</p>
    </Sheet>
  );
}
