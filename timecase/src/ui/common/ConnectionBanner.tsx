import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { useApp } from '../../state/store';

/** Under the header: my own link is down, or the partner's seat is (docs/PLAN.md 3.7). The game stays usable. */
export function ConnectionBanner(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  if (snap.link === 'reconnecting') return <div className="net-banner" data-testid="net-banner" role="status">{UK.reconnecting}</div>;
  if (snap.link === 'offline') return <div className="net-banner offline" data-testid="net-banner" role="status">{UK.offline}</div>;
  if (snap.mode === 'online' && snap.status === 'game' && snap.view) {
    const p = snap.seat === 0 ? 1 : 0;
    if (snap.names[p] && !snap.connected[p]) return <div className="net-banner partner" data-testid="net-banner" role="status">{fmt(UK.partnerAway, { name: snap.names[p] })}</div>;
  }
  return null;
}
