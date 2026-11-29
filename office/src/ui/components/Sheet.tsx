import type { ReactElement, ReactNode } from 'react';
import { UI } from '../../content/uk';
import { IconClose } from '../art/glyphs';

/** A bottom sheet over a dimmed screen: max 80% of the height, scrolls inside. */
export function Sheet({ title, onClose, children, testId, footer, locked }: {
  title: string; onClose?(): void; children: ReactNode; testId: string; footer?: ReactNode; locked?: boolean;
}): ReactElement {
  return (
    <div className="sheet-back" onClick={locked ? undefined : onClose} data-testid={`${testId}-back`}>
      <section className="sheet" role="dialog" aria-modal="true" aria-label={title} data-testid={testId} onClick={(e) => e.stopPropagation()}>
        <header className="sheet-head">
          <h2>{title}</h2>
          {locked ? null : <button type="button" className="iconbtn" aria-label={UI.inspectClose} data-testid={`${testId}-close`} onClick={onClose}><IconClose /></button>}
        </header>
        <div className="sheet-body">{children}</div>
        {footer ? <footer className="sheet-foot">{footer}</footer> : null}
      </section>
    </div>
  );
}
