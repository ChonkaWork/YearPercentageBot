// A sheet that slides up over the screen (docs/PLAN.md 4.7). Closes on its button, on the backdrop and on the Android back gesture.
import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { UK } from '../../content/uk.ts';

// One history entry stands for "something is open" (a sheet, or a placement): the back gesture pops it and closes the
// newest open thing. Several things open at once share the single entry, so closing by button never races a pop.
const open: { cb: () => void }[] = [];
let entry = false;
let ignorePop = 0;
let listening = false;

function sync(): void {
  // `history.back()` only asks: until its pop has arrived a new entry would be the one that is popped, and the next close
  // would leave the page. onPop comes back here.
  if (ignorePop > 0) return;
  if (open.length > 0 && !entry) { try { history.pushState({ museum: 1 }, ''); entry = true; } catch { /* no history */ } }
  else if (open.length === 0 && entry) {
    setTimeout(() => {
      if (open.length === 0 && entry && ignorePop === 0) { entry = false; ignorePop++; try { history.back(); } catch { ignorePop--; } }
    }, 0);
  }
}

function onPop(): void {
  if (ignorePop > 0) { ignorePop--; sync(); return; }
  entry = false;
  open[open.length - 1]?.cb();
  setTimeout(sync, 0);
}

/** While `active`, the back gesture calls `onBack` (the newest active hook wins). */
export function useBackClose(active: boolean, onBack: () => void): void {
  const cb = useRef(onBack);
  cb.current = onBack;
  useEffect(() => {
    if (!active) return;
    if (!listening) { listening = true; window.addEventListener('popstate', onPop); }
    const me = { cb: () => cb.current() };
    open.push(me);
    sync();
    return () => { const i = open.indexOf(me); if (i >= 0) open.splice(i, 1); sync(); };
  }, [active]);
}

export function Sheet({ testId, title, onClose, children, noClose }: { testId: string; title: string; onClose: () => void; children: ReactNode; noClose?: boolean }): ReactElement {
  useBackClose(true, onClose);
  return (
    <div className="sheet-root">
      <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" data-testid={`${testId}-backdrop`} />
      <section className="sheet" role="dialog" aria-modal="true" aria-label={title} data-testid={testId}>
        <header className="sheet-head"><h2>{title}</h2></header>
        <div className="sheet-body">{children}</div>
        {noClose ? null : <button type="button" className="btn sheet-close" data-testid={`${testId}-close`} onClick={onClose}>{UK.btnClose}</button>}
      </section>
    </div>
  );
}
