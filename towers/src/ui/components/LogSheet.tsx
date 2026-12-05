// The turn log (docs/PLAN.md 4.7): every record of the game, newest at the bottom, scrolled to the end.
import { useEffect, useRef, type ReactElement } from 'react';
import { UK } from '../../content/uk.ts';
import { logText } from '../../game/logText.ts';
import type { Seat } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { Sheet } from './Sheet.tsx';

export function LogSheet(): ReactElement {
  const close = useApp((s) => s.openSheet);
  const snap = useApp((s) => s.snap);
  const log = snap.view?.log ?? [];
  const body = useRef<HTMLOListElement>(null);
  useEffect(() => { const el = body.current?.parentElement; if (el) el.scrollTop = el.scrollHeight; }, [log.length]);
  const lastOf: Record<Seat, number> = { 0: -1, 1: -1 };
  log.forEach((r, i) => { lastOf[r.seat] = i; });
  return (
    <Sheet testId="log-sheet" title={UK.logTitle} onClose={() => close(null)}>
      {log.length === 0 ? <p className="soft">{UK.logEmpty}</p> : (
        <ol className="log" ref={body}>
          {log.map((r, i) => (
            <li key={r.n} data-testid="log-line" className={'s' + r.seat + (lastOf[r.seat] === i ? ' latest' : '')}>{logText(r, snap.names)}</li>
          ))}
        </ol>
      )}
    </Sheet>
  );
}
