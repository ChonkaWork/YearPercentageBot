import { useEffect, type ReactElement } from 'react';
import { useApp, type Toast } from '../../state/store';

/** When a toast was first seen. A playback takes it off the screen, but its three seconds keep running: otherwise «the evening begins» comes back turns later. */
const seenAt = new Map<Toast['id'], number>();

function One({ t }: { t: Toast }): ReactElement {
  const dismiss = useApp((s) => s.dismissToast);
  useEffect(() => {
    const first = seenAt.get(t.id) ?? Date.now();
    seenAt.set(t.id, first);
    const id = setTimeout(() => { seenAt.delete(t.id); dismiss(t.id); }, Math.max(0, 3000 - (Date.now() - first)));
    return () => clearTimeout(id);
  }, [t.id, dismiss]);
  return <div className={'toast ' + t.kind} data-testid="toast" role={t.kind === 'error' ? 'alert' : 'status'}>{t.text}</div>;
}

export function Toasts(): ReactElement {
  const toasts = useApp((s) => s.toasts);
  const playing = useApp((s) => s.play !== null);
  // one at a time, the rest wait their turn; all of them wait for the end of a playback
  if (playing) return <div className="toasts" aria-live="polite" />;
  return <div className="toasts" aria-live="polite">{toasts.slice(0, 1).map((t) => <One key={t.id} t={t} />)}</div>;
}
