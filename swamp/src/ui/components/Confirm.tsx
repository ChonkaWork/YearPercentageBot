import type { ReactElement } from 'react';
import { UK } from '../../content/uk';

export function Confirm({ text, onYes, onNo }: { text: string; onYes(): void; onNo(): void }): ReactElement {
  return (
    <div className="modal-back" data-testid="confirm" role="dialog" aria-modal="true">
      <div className="panel modal">
        <p className="modal-text">{text}</p>
        <div className="two">
          <button type="button" className="btn" data-testid="btn-confirm-no" onClick={onNo}>{UK.btnNo}</button>
          <button type="button" className="btn primary" data-testid="btn-confirm-yes" onClick={onYes}>{UK.btnYes}</button>
        </div>
      </div>
    </div>
  );
}
