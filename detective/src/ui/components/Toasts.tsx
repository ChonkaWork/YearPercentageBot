import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { useApp } from '../../state/store';
import type { Toast } from '../../state/store';

const TOAST_MS = 4000;

function ToastItem({ t }: { t: Toast }): ReactElement {
  const dismiss = useApp((s) => s.dismissToast);
  useEffect(() => {
    const h = setTimeout(() => dismiss(t.id), TOAST_MS);
    return () => clearTimeout(h);
  }, [t.id, dismiss]);
  return (
    <button type="button" className={`toast ${t.kind}`} data-testid="toast" role="status" onClick={() => dismiss(t.id)}>{t.text}</button>
  );
}

export function Toasts(): ReactElement | null {
  const toasts = useApp((s) => s.toasts);
  if (toasts.length === 0) return null;
  return <div className="toasts">{toasts.map((t) => <ToastItem key={t.id} t={t} />)}</div>;
}
