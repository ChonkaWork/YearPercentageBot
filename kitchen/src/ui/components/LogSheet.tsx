import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import { actionLines } from '../../game/logLines';
import { useApp } from '../../state/store';
import type { TableCtx } from '../hooks';
import { Sheet } from './Sheet';

export function LogSheet({ c }: { c: TableCtx }): ReactElement {
  const openSheet = useApp((s) => s.openSheet);
  const log = [...c.v.log].reverse();
  return (
    <Sheet testId="log-sheet" title={UK.logTitle} onClose={() => openSheet(null)}>
      <ol className="full-log">
        {log.map((a) => (
          <li key={a.seq}>{actionLines(a, c.who).map((l, i) => <span key={i} className={i === 0 ? 'first' : ''}>{l}</span>)}</li>
        ))}
      </ol>
    </Sheet>
  );
}
