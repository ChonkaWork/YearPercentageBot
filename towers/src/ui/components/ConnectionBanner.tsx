import type { ReactElement } from 'react';
import { UK } from '../../content/uk.ts';
import { useApp } from '../../state/store.ts';

export function ConnectionBanner(): ReactElement | null {
  const link = useApp((s) => s.snap.link);
  if (link === 'reconnecting') return <div className="net-banner" data-testid="net-banner" role="status">{UK.reconnecting}</div>;
  if (link === 'offline') return <div className="net-banner offline" data-testid="net-banner" role="status">{UK.offline}</div>;
  return null;
}
