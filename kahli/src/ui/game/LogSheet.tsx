// The log (docs/PLAN.md 5.5): newest first, grouped by round.
import type { ReactElement } from 'react';
import { UK, fmt } from '../../content/uk';
import { entryText, formatEntry } from '../../game/logText';
import type { GameView, LogEntry } from '../../shared/types';
import { Sheet } from '../common/Sheet';

export function LogSheet({ v, names, onClose }: { v: GameView; names: readonly (string | null)[]; onClose: () => void }): ReactElement {
  const groups: { round: number; head: LogEntry | null; entries: LogEntry[] }[] = [];
  for (const e of [...v.log].reverse()) {
    let g = groups[groups.length - 1];
    if (!g || g.round !== e.round) { g = { round: e.round, head: null, entries: [] }; groups.push(g); }
    if (e.k === 'round') g.head = e; else g.entries.push(e);
  }
  return (
    <Sheet testId="log-sheet" title={UK.logTitle} onClose={onClose}>
      {v.log.length === 0 ? <p className="note">{UK.logEmpty}</p> : null}
      <div className="log-list" data-testid="log-list">
        {groups.map((g) => (
          <section key={g.round} className="log-group">
            <h3>{g.head ? entryText(g.head, names) : fmt(UK.roundChip, { n: g.round })}</h3>
            {g.head && g.head.k === 'round' && g.head.refilled ? <p className="log-refill">{UK.logRefill}</p> : null}
            {g.entries.map((e) => <div key={e.seq} className="log-row">{formatEntry(e, names)}</div>)}
          </section>
        ))}
      </div>
    </Sheet>
  );
}
