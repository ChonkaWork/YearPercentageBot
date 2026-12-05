// A sheet that slides up over the screen. Closes on its button, on the backdrop and on the Android back gesture.
import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { UK } from '../../content/uk.ts';

// One history entry stands for "something is open": the back gesture pops it and closes the newest open thing.
// Several things open at once share the single entry, so closing by button never races a pop.
const open: { cb: () => void }[] = [];
let entry = false;
let ignorePop = 0;
let listening = false;

function sync(): void {
  if (open.length > 0 && !entry) { try { history.pushState({ towers: 1 }, ''); entry = true; } catch { /* no history */ } }
  else if (open.length === 0 && entry) {
    setTimeout(() => {
      if (open.length === 0 && entry) { entry = false; ignorePop++; try { history.back(); } catch { ignorePop--; } }
    }, 0);
  }
}

function onPop(): void {
  if (ignorePop > 0) { ignorePop--; return; }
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

export function Confirm({ testId, title, text, yesLabel = UK.btnYes, noLabel = UK.btnNo, onYes, onNo }: {
  testId: string; title: string; text: string; yesLabel?: string; noLabel?: string; onYes: () => void; onNo: () => void;
}): ReactElement {
  return (
    <Sheet testId={testId} title={title} onClose={onNo} noClose>
      <p className="confirm-text">{text}</p>
      <div className="confirm-row">
        <button type="button" className="btn primary" data-testid={`${testId}-yes`} onClick={onYes}>{yesLabel}</button>
        <button type="button" className="btn" data-testid={`${testId}-no`} onClick={onNo}>{noLabel}</button>
      </div>
    </Sheet>
  );
}
