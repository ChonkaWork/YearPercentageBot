// The opponent sheet (docs/PLAN.md 3.5): their board at full size, read-only, with score and penalty.
import type { ReactElement } from 'react';
import { UK, fmt } from '../../content/uk';
import type { Board } from '../../shared/types';
import { Sheet } from '../common/Sheet';
import { BoardView } from './BoardView';

export function OppSheet({ board, free, name, cell, onClose }: { board: Board; free: boolean; name: string; cell: number; onClose: () => void }): ReactElement {
  return (
    <Sheet testId="opp-sheet" title={fmt(UK.oppTitle, { name })} onClose={onClose} noClose>
      <div className="opp-sheet-score"><span>{UK.zoneOpp}: {name}</span><b className="big" data-testid="opp-sheet-score">{board.score}</b></div>
      <BoardView board={board} free={free} cell={cell} pitch={cell + 8} readOnly />
      <button type="button" className="btn primary" data-testid="opp-sheet-close" onClick={onClose}>{UK.oppClose}</button>
    </Sheet>
  );
}
