import type { ReactElement } from 'react';
import { UK } from '../../content/uk';

export function Confirm({ text, onYes, onNo }: { text: string; onYes(): void; onNo(): void }): ReactElement {
  return (
    <div className="modal-back" data-testid="confirm" role="dialog" aria-modal="true">
      <div className="card modal">
        <p style={{ fontSize: 18 }}>{text}</p>
        <div className="two">
          <button type="button" className="btn quiet" style={{ color: 'var(--ink)', borderColor: 'rgba(42,31,58,.4)' }} data-testid="btn-confirm-no" onClick={onNo}>{UK.btnNo}</button>
          <button type="button" className="btn primary" data-testid="btn-confirm-yes" onClick={onYes}>{UK.btnYes}</button>
        </div>
      </div>
    </div>
  );
}
