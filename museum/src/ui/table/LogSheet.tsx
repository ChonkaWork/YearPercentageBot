// What happened, newest turn first (docs/PLAN.md 4.7). Bare in step 0; WS-A owns this file.
import type { ReactElement } from 'react';
import { UK, stepText, type Names } from '../../content/uk.ts';
import { stepsOf } from '../../engine/replay.ts';
import { useApp } from '../../state/store.ts';
import { Sheet } from '../common/Sheet.tsx';

export function LogSheet(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const v = snap.view;
  if (!v) return null;
  const names: Names = [snap.names[0] ?? '', snap.names[1] ?? ''];
  return (
    <Sheet testId="log-sheet" title={UK.logTitle} onClose={() => useApp.getState().setSheet(null)}>
      {stepsOf(v.log).reverse().map((s) => <p key={s.head.seq}>{stepText(s, names)}</p>)}
    </Sheet>
  );
}
