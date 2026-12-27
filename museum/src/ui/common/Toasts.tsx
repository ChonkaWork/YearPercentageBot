// Toasts, one at a time for 3 s; they wait while a playback runs. On the result screen they stand under the buttons, so
// that they never cover the headline (docs/PLAN.md 4.8, 8.4).
import { useEffect, type ReactElement } from 'react';
import { useApp, type Toast } from '../../state/store.ts';

function One({ t }: { t: Toast }): ReactElement {
  const dismiss = useApp((s) => s.dismissToast);
  useEffect(() => {
    const id = setTimeout(() => dismiss(t.id), 3000);
    return () => clearTimeout(id);
  }, [t.id, dismiss]);
  return <div className={'toast ' + t.kind} data-testid="toast" role={t.kind === 'error' ? 'alert' : 'status'}>{t.text}</div>;
}

export function Toasts(): ReactElement {
  const toast = useApp((s) => (s.queue.length > 0 ? undefined : s.toasts[0]));
  const low = useApp((s) => s.snap.view?.phase === 'won' || s.snap.view?.phase === 'lost');
  return <div className={low ? 'toasts low' : 'toasts'} aria-live="polite">{toast ? <One key={toast.id} t={toast} /> : null}</div>;
}
