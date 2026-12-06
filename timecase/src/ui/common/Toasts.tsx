// Toasts (docs/PLAN.md 3.5): at the top, 4 s, tap to dismiss, one at a time: the latest wins and replaces what was waiting.
import { useEffect, type ReactElement } from 'react';
import { useApp, type Toast } from '../../state/store';

function One({ t }: { t: Toast }): ReactElement {
  const dismiss = useApp((s) => s.dismissToast);
  useEffect(() => {
    // the latest wins: whatever was waiting behind it is dropped, so an old message never comes back after this one
    for (const o of useApp.getState().toasts) if (o.id !== t.id) dismiss(o.id);
    const id = setTimeout(() => dismiss(t.id), 4000);
    return () => clearTimeout(id);
  }, [t.id, dismiss]);
  return (
    <button type="button" className={'toast ' + t.kind} data-testid="toast" role={t.kind === 'error' ? 'alert' : 'status'} onClick={() => dismiss(t.id)}>{t.text}</button>
  );
}

export function Toasts(): ReactElement {
  const toasts = useApp((s) => s.toasts);
  const last = toasts[toasts.length - 1];
  return <div className="toasts" aria-live="polite">{last ? <One key={last.id} t={last} /> : null}</div>;
}
