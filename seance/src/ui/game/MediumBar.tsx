// The medium's action bar (docs/PLAN.md 3.5): look closer, and «Це він!».
import type { ReactElement } from 'react';
import { UK } from '../../content/uk.ts';

export function MediumBar({ selected, canPick, onLook, onPick }: { selected: boolean; canPick: boolean; onLook: () => void; onPick: () => void }): ReactElement {
  return (
    <div className="action-bar" data-testid="action-bar">
      {selected ? <button type="button" className="btn look" data-testid="btn-look" onClick={onLook}>{UK.btnLook}</button> : <span className="bar-gap" />}
      {canPick ? <button type="button" className="btn primary grow" data-testid="btn-pick" disabled={!selected} onClick={onPick}>{selected ? UK.btnPick : UK.btnPickNone}</button> : null}
    </div>
  );
}
