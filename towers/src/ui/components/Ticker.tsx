// The newest line of the log under the board; a tap opens the whole log. It flashes once when a new line arrives.
import type { ReactElement } from 'react';
import { logText } from '../../game/logText.ts';
import { useApp } from '../../state/store.ts';

export function Ticker(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const open = useApp((s) => s.openSheet);
  const last = snap.view?.log.at(-1);
  if (!last) return null;
  // a plain element: the log button next to the board is the keyboard route, and this strip must not be a 44 px target over the cells
  return <div className="ticker" key={last.n} data-testid="ticker" onClick={() => open({ k: 'log' })}>{logText(last, snap.names)}</div>;
}
