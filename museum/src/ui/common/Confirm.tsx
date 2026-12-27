// The question before something is thrown away: a small sheet with two buttons.
import type { ReactElement } from 'react';
import { UK } from '../../content/uk.ts';
import { Button } from './Button.tsx';
import { Sheet } from './Sheet.tsx';

export function Confirm({ title, text, onYes, onNo }: { title: string; text: string; onYes: () => void; onNo: () => void }): ReactElement {
  return (
    <Sheet testId="confirm" title={title} onClose={onNo} noClose>
      <p>{text}</p>
      <div className="row">
        <Button kind="primary" testId="btn-yes" onClick={onYes}>{UK.btnYes}</Button>
        <Button testId="btn-no" onClick={onNo}>{UK.btnNo}</Button>
      </div>
    </Sheet>
  );
}
