import type { ReactElement } from 'react';
import { fmt, UI } from '../../content/uk';
import { partnerName } from '../../game/sessionHost';
import { useApp } from '../../state/store';

/** The thin banner under the top bar (reconnecting, partner away) and the blocking card when offline. */
export function ConnectionBanner(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  if (snap.link === 'reconnecting') return <div className="banner" role="status" data-testid="net-banner" data-kind="reconnecting">{UI.linkReconnecting}</div>;
  if (snap.link === 'offline' && (snap.status === 'game' || snap.status === 'lobby')) {
    return <div className="offline-card" role="alert" data-testid="net-banner" data-kind="offline"><p>{UI.linkOffline}</p></div>;
  }
  if (snap.link === 'online' && snap.status === 'game' && snap.view?.phase !== 'done' && !snap.connected[snap.seat === 0 ? 1 : 0]) {
    return <div className="banner soft" role="status" data-testid="net-banner" data-kind="partner-away">{fmt(UI.partnerAway, { name: partnerName(snap) })}</div>;
  }
  return null;
}
