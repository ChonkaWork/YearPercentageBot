import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import { partnerAwayText } from '../../game/sessionHost';
import { useApp } from '../../state/store';

export function ConnectionBanner(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  if (snap.link === 'reconnecting') return <div className="banner" role="status" data-testid="banner-reconnecting">{UK.reconnecting}</div>;
  if (snap.link === 'offline' && snap.status !== 'idle') return <div className="banner" role="status" data-testid="banner-offline">{UK.offline}</div>;
  if (snap.link === 'online' && snap.status === 'game' && !snap.connected[snap.seat === 0 ? 1 : 0]) {
    return <div className="banner soft" role="status" data-testid="banner-partner-away">{partnerAwayText(snap)}</div>;
  }
  return null;
}
