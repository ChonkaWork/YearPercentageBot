import { useEffect, type ReactElement } from 'react';
import { useApp, type Toast } from '../../state/store';

function One({ t }: { t: Toast }): ReactElement {
  const dismiss = useApp((s) => s.dismissToast);
  useEffect(() => {
    const id = setTimeout(() => dismiss(t.id), t.kind === 'error' ? 3500 : 2500);
    return () => clearTimeout(id);
  }, [t.id, t.kind, dismiss]);
  return <div className={'toast ' + t.kind} data-testid="toast" role={t.kind === 'error' ? 'alert' : 'status'} onClick={() => dismiss(t.id)}>{t.text}</div>;
}

export function Toasts(): ReactElement {
  const toasts = useApp((s) => s.toasts);
  return <div className="toasts" aria-live="polite">{toasts.map((t) => <One key={t.id} t={t} />)}</div>;
}
