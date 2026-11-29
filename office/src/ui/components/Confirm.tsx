import type { ReactElement } from 'react';

export function Confirm({ text, yes, no, onYes, onNo, testId = 'confirm' }: { text: string; yes: string; no: string; onYes(): void; onNo(): void; testId?: string }): ReactElement {
  return (
    <div className="modal-back" data-testid={testId} role="dialog" aria-modal="true">
      <div className="modal">
        <p className="modal-text">{text}</p>
        <div className="row2">
          <button type="button" className="btn" data-testid={`${testId}-no`} onClick={onNo}>{no}</button>
          <button type="button" className="btn primary" data-testid={`${testId}-yes`} onClick={onYes}>{yes}</button>
        </div>
      </div>
    </div>
  );
}
