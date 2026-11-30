import { useEffect, type ReactElement } from 'react';
import { useApp, type Toast } from '../../state/store';

function One({ t }: { t: Toast }): ReactElement {
  const dismiss = useApp((s) => s.dismissToast);
  useEffect(() => {
    const id = setTimeout(() => dismiss(t.id), t.kind === 'error' ? 3500 : t.text.length > 60 ? 3500 : 3000);
    return () => clearTimeout(id);
  }, [t.id, t.kind, t.text.length, dismiss]);
  return <div className={'toast ' + t.kind} data-testid="toast" role={t.kind === 'error' ? 'alert' : 'status'}>{t.text}</div>;
}

export function Toasts(): ReactElement {
  const toasts = useApp((s) => s.toasts);
  // one at a time, the rest wait their turn
  return <div className="toasts" aria-live="polite">{toasts.slice(0, 1).map((t) => <One key={t.id} t={t} />)}</div>;
}
