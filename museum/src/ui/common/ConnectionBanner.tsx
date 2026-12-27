// A thin bar over the lobby or the game while the hub cannot be reached; after 15 s it says so (docs/PLAN.md 4.9).
// The Title has its own note.
import { useEffect, useState, type ReactElement } from 'react';
import { UK } from '../../content/uk.ts';
import { useApp } from '../../state/store.ts';

export const OFFLINE_AFTER_MS = 15000;

export function ConnectionBanner(): ReactElement | null {
  const down = useApp((s) => s.snap.link === 'reconnecting' && (s.snap.status === 'game' || s.snap.status === 'lobby'));
  const [long, setLong] = useState(false);
  useEffect(() => {
    if (!down) return;
    const id = setTimeout(() => setLong(true), OFFLINE_AFTER_MS);
    return () => { clearTimeout(id); setLong(false); };
  }, [down]);
  if (!down) return null;
  return <div className={'net-banner' + (long ? ' offline' : '')} data-testid="net-banner" role="status">{long ? UK.offline : UK.reconnecting}</div>;
}
