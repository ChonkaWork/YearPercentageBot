import type { ReactElement } from 'react';
import { UK, fmt } from '../../content/uk';
import { formatEntry, type FormatCtx } from '../../game/logText';
import type { LogEntry } from '../../shared/types';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';
import { useTable } from './table';

export function LogSheet(): ReactElement {
  const { v, names } = useTable();
  const ctx: FormatCtx = {
    points: (s) => v.players[s].points,
    isOnTable: (id) => v.rows.some((r) => r.includes(id)) || v.players[v.you].reserved.some((r) => r.card === id),
    openCard: (id) => useApp.getState().openGameSheet({ k: 'card', id }),
  };
  // newest first, grouped by (seat, turn)
  const groups: { key: string; seat: number; turn: number; entries: LogEntry[] }[] = [];
  for (const e of [...v.log].reverse()) {
    const last = groups[groups.length - 1];
    if (last && last.seat === e.seat && last.turn === e.turn) last.entries.push(e);
    else groups.push({ key: `${e.seat}-${e.turn}`, seat: e.seat, turn: e.turn, entries: [e] });
  }
  return (
    <Sheet testId="log-sheet" title={UK.logTitle} onClose={() => useApp.getState().openGameSheet(null)}>
      {groups.length === 0 ? <p className="note">{UK.logEmpty}</p> : null}
      {groups.map((g) => (
        <section key={g.key} className={'log-group' + (g.seat === v.you ? ' mine' : '')}>
          <h3>{fmt(UK.logTurn, { n: g.turn })} · {names[g.seat as 0 | 1]}</h3>
          {[...g.entries].reverse().map((e) => <div key={e.seq} className="log-entry">{formatEntry(e, names, v.you, ctx)}</div>)}
        </section>
      ))}
    </Sheet>
  );
}
