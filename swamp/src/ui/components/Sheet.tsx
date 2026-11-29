import type { ReactElement, ReactNode } from 'react';
import { UK } from '../../content/uk';
import { IconClose } from './Icons';

/** A bottom sheet over a dimmed screen. */
export function Sheet({ title, onClose, children, testId }: { title: string; onClose(): void; children: ReactNode; testId: string }): ReactElement {
  return (
    <div className="sheet-back" onClick={onClose} data-testid={`${testId}-back`}>
      <section className="sheet" role="dialog" aria-modal="true" aria-label={title} data-testid={testId} onClick={(e) => e.stopPropagation()}>
        <header className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="iconbtn" aria-label={UK.btnClose} data-testid={`${testId}-close`} onClick={onClose}><IconClose /></button>
        </header>
        <div className="sheet-body">{children}</div>
      </section>
    </div>
  );
}
