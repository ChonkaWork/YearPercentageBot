// The first task (docs/PLAN.md 3.3): shown over the dimmed scene until the hands have been moved once.
import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';

export function SyncCard({ v }: { v: GameView }): ReactElement {
  const setTab = useApp((s) => s.setTab);
  return (
    <div className="sync-wrap">
      <div className="sync-card" data-testid="sync-card" role="note">
        <svg className="sync-ico" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" strokeWidth="2.5" /><path d="M24 12v12l8 5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
        <h2>{UK.syncTitle}</h2>
        <p>{v.side === 'past' ? UK.syncPast : UK.syncPresent}</p>
        <button type="button" className="btn primary" data-testid="btn-sync-clock" onClick={() => setTab('clock')}>{UK.tabClock}</button>
      </div>
    </div>
  );
}
