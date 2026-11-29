// A sheet that slides up over the screen (docs/PLAN.md 3.5). Closes on its button, on the backdrop and on the Android back gesture.
import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { UK } from '../../content/uk';

let suppress = 0;

/** While `active`, one history entry stands for it: the back gesture pops it and calls `onBack`. */
export function useBackClose(active: boolean, onBack: () => void): void {
  const cb = useRef(onBack);
  cb.current = onBack;
  useEffect(() => {
    if (!active) return;
    let popped = false;
    try { history.pushState({ q: 1 }, ''); } catch { return; }
    const h = (): void => {
      if (suppress > 0) { suppress--; return; }
      popped = true;
      cb.current();
    };
    window.addEventListener('popstate', h);
    return () => {
      window.removeEventListener('popstate', h);
      if (!popped) { suppress++; try { history.back(); } catch { suppress--; } setTimeout(() => { if (suppress > 0) suppress--; }, 400); }
    };
  }, [active]);
}

export function Sheet({ testId, title, onClose, children }: { testId: string; title: string; onClose: () => void; children: ReactNode }): ReactElement {
  useBackClose(true, onClose);
  return (
    <div className="sheet-root">
      <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" data-testid={`${testId}-backdrop`} />
      <section className="sheet" role="dialog" aria-modal="true" aria-label={title} data-testid={testId}>
        <header className="sheet-head"><h2>{title}</h2></header>
        <div className="sheet-body">{children}</div>
        <button type="button" className="btn sheet-close" data-testid={`${testId}-close`} onClick={onClose}>{UK.btnClose}</button>
      </section>
    </div>
  );
}
