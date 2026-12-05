import { useEffect, useRef, type ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { useApp } from '../../state/store';

export function ConnectionBanner(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const push = useApp((s) => s.pushToast);
  const v = snap.view;
  const online = snap.mode === 'online';
  const partner = v ? (v.you === 0 ? 1 : 0) : 1;
  const away = online && snap.status === 'game' && snap.link === 'online' && snap.connected[partner] === false;
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !away && online && snap.status === 'game') push(fmt(UK.partnerBack, { name: snap.names[partner] ?? '' }));
    was.current = away;
  }, [away, online, partner, push, snap.names, snap.status]);
  if (snap.link === 'reconnecting') return <div className="net-banner" data-testid="net-banner" data-kind="reconnecting" role="status">{UK.reconnecting}</div>;
  if (snap.link === 'offline') return <div className="net-banner offline" data-testid="net-banner" data-kind="offline" role="status">{UK.offline}</div>;
  if (away) return <div className="net-banner" data-testid="net-banner" data-kind="partner-away" role="status">{fmt(UK.partnerAway, { name: snap.names[partner] ?? '' })}</div>;
  return null;
}
