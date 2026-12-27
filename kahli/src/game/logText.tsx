// One line of the log (docs/PLAN.md 5.5): text from uk.ts plus inline tile icons. `entryText` is the same line as a plain string.
import type { ReactElement, ReactNode } from 'react';
import { Tile } from '../art/Tile';
import { KIND_UK, UK, fmt, tilesText } from '../content/uk';
import type { LogEntry, Seat } from '../shared/types';

type Names = readonly (string | null)[];
const nameOf = (names: Names, seat: Seat): string => names[seat] ?? UK.hotseatNames[seat];

/** The main sentence of a pick, then `logBroke` and `logRooster` as the plan lists them. */
export function entryText(e: LogEntry, names: Names): string {
  const name = nameOf(names, e.seat);
  switch (e.k) {
    case 'round': return fmt(UK.logRound, { n: e.round, name });
    case 'pick': {
      const tiles = tilesText(e.n, e.color);
      const base = e.from === 'center'
        ? e.to === 'floor' ? fmt(UK.logPickCenterFloor, { name, tiles }) : fmt(UK.logPickCenter, { name, tiles, shelf: (e.to as number) + 1 })
        : e.to === 'floor' ? fmt(UK.logPickTrayFloor, { name, tiles, n: (e.from as number) + 1 }) : fmt(UK.logPickTray, { name, tiles, n: (e.from as number) + 1, shelf: (e.to as number) + 1 });
      return [base, e.broke > 0 ? fmt(UK.logBroke, { n: e.broke }) : '', e.rooster ? UK.logRooster : ''].filter(Boolean).join(' · ');
    }
    case 'tile': return fmt(UK.logTile, { name, kind: KIND_UK[e.color].name, row: e.row + 1, n: e.points });
    case 'dump': return fmt(UK.logDump, { name, n: e.row + 1 });
    case 'floor': return fmt(UK.logFloor, { name, n: e.penalty });
    case 'last': return fmt(UK.logLast, { name });
    case 'stuck': return UK.logStuck;
    case 'bonus': return fmt(UK.logBonus, { name, n: e.points });
  }
}

export function formatEntry(e: LogEntry, names: Names): ReactElement {
  let icon: ReactNode = null;
  if (e.k === 'pick' || e.k === 'tile' || e.k === 'dump') icon = <Tile kind={e.color} size={16} seed={e.seq} />;
  return <span className="log-line">{icon}<span>{entryText(e, names)}</span></span>;
}
