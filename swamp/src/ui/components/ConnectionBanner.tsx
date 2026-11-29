import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import { partnerAwayText } from '../../game/sessionHost';
import { useApp } from '../../state/store';

export function ConnectionBanner(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  if (snap.link === 'reconnecting') return <div className="banner" role="status" data-testid="net-banner">{UK.reconnecting}</div>;
  if (snap.link === 'offline' && (snap.status === 'game' || snap.status === 'lobby')) return <div className="banner" role="status" data-testid="net-banner">{UK.offline}</div>;
  if (snap.link === 'online' && snap.status === 'game' && snap.view?.phase !== 'done' && !snap.connected[snap.seat === 0 ? 1 : 0]) {
    return <div className="banner soft" role="status" data-testid="net-banner" data-kind="partner-away">{partnerAwayText(snap)}</div>;
  }
  return null;
}
