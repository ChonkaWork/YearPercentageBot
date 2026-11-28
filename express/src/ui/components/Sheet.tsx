import type { ReactNode } from 'react';
import { UK } from '../../content/uk';
import { CloseIcon } from './Icons';

/** A modal sheet: bottom sheet on phones, centred when `center`. Tapping the backdrop closes it. */
export function Sheet({ onClose, children, center = false, testId }: { onClose: () => void; children: ReactNode; center?: boolean; testId?: string }) {
  return (
    <div className={`sheet-back${center ? ' center' : ''}`} onClick={onClose} role="dialog" aria-modal="true">
      <div className={`sheet panel${center ? ' center' : ''}`} onClick={(e) => e.stopPropagation()} data-testid={testId}>
        <button className="iconbtn close" onClick={onClose} aria-label={UK.close} data-testid="sheet-close"><CloseIcon /></button>
        {children}
      </div>
    </div>
  );
}
