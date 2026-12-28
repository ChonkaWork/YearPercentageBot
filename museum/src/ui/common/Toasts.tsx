// Toasts, one at a time; 3 s from the moment each is first on the screen. They wait while a playback runs, and one that was
// already seen never comes back after it. On the result screen they stand under the buttons, so that they never cover the
// headline (docs/PLAN.md 4.8, 8.4).
import { useEffect, type ReactElement } from 'react';
import { resultToShow } from '../../game/resultControl.ts';
import { useApp, type Toast } from '../../state/store.ts';

export const TOAST_MS = 3000;

function One({ t }: { t: Toast }): ReactElement {
  const dismiss = useApp((s) => s.dismissToast);
  useEffect(() => {
    const id = setTimeout(() => dismiss(t.id), TOAST_MS);
    // taken off the screen for whatever reason: it has been said
    return () => { clearTimeout(id); dismiss(t.id); };
  }, [t.id, dismiss]);
  return <div className={'toast ' + t.kind} data-testid="toast" role={t.kind === 'error' ? 'alert' : 'status'}>{t.text}</div>;
}

export function Toasts(): ReactElement {
  const toast = useApp((s) => (s.queue.length > 0 ? undefined : s.toasts[0]));
  const low = useApp((s) => s.snap.status === 'game' && !!s.snap.view && s.queue.length === 0 && resultToShow(s.snap.view, s.seenResult) !== null);
  return <div className={low ? 'toasts low' : 'toasts'} aria-live="polite">{toast ? <One key={toast.id} t={toast} /> : null}</div>;
}
