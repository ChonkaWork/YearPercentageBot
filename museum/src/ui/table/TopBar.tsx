// The clock, whose turn it is, the log and the help (docs/PLAN.md 4.5). Bare in step 0; WS-A owns this file.
import type { ReactElement } from 'react';
import { UK, clockText, fmt } from '../../content/uk.ts';
import { useApp } from '../../state/store.ts';
import { Button } from '../common/Button.tsx';

export function TopBar(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const v = snap.view;
  if (!v) return null;
  const chip = v.turn === v.you ? UK.turnYours : snap.mode === 'bot' ? UK.turnBot : fmt(UK.turnTheirs, { name: snap.names[v.turn] ?? '' });
  return (
    <header className="row" data-testid="top-bar">
      <span>{clockText(v.turnNo)}</span>
      <span data-testid="turn-chip">{chip}</span>
      <Button testId="btn-log" onClick={() => useApp.getState().setSheet({ k: 'log' })}>{UK.btnLog}</Button>
      <Button testId="btn-help" onClick={() => useApp.getState().openHelp(true)}>{UK.btnHelp}</Button>
    </header>
  );
}
