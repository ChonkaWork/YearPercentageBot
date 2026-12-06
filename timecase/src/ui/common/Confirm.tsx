// A small confirm sheet (the leave question, the hint cost): a question and two buttons: a small sheet with a question and two buttons.
import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import { Sheet } from './Sheet';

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
