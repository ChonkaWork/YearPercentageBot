// Free stove: the column for a full shelf (docs/PLAN.md 5.3). The board shows my stove with the shelf's row lit and «+n» on every legal
// cell; a tap puts a ghost tile there and outlines the run it would join; `btn-confirm` sends the place. Mounted by TilingOverlay.
import type { ReactElement, ReactNode } from 'react';
import { UK, fmt } from '../../content/uk';
import { scoreAt } from '../../engine/rules';
import { send } from '../../game/sessionHost';
import { actAs } from '../../game/tilingControl';
import type { Board, PlaceRequest, Seat } from '../../shared/types';
import { useApp } from '../../state/store';
import { BoardView } from './BoardView';

export function PlaceChooser({ seat, req, board, free, cell, pitch, children }: {
  seat: Seat; req: PlaceRequest; board: Board; free: boolean; cell: number; pitch: number; children?: ReactNode;
}): ReactElement {
  const pick = useApp((s) => s.placePick);
  const setPick = useApp((s) => s.setPlacePick);
  const pushToast = useApp((s) => s.pushToast);
  const mode = useApp((s) => s.snap.mode);
  const current = useApp((s) => s.snap.view?.you ?? 0);
  const picked = pick && pick.row === req.row && req.cols.includes(pick.col) ? pick.col : null;
  const points = (col: number): number => {
    const w = board.wall.map((r) => r.slice());
    w[req.row][col] = req.color;
    return scoreAt(w, req.row, col).points;
  };
  const tap = (row: number, col: number): void => {
    if (row !== req.row) return;
    if (!req.cols.includes(col)) { pushToast(UK.whyBadCell); return; }
    setPick({ row, col });
  };
  const confirm = (): void => {
    if (picked === null) return;
    actAs(mode, seat, current);
    send({ t: 'place', row: req.row, col: picked });
    setPick(null);
  };
  return (
    <div className="pc" data-testid="place-chooser">
      <div className="pc-board">
        <BoardView board={board} free={free} cell={cell} pitch={pitch}
          litShelves={[req.row]} choose={{ row: req.row, color: req.color, cols: req.cols, picked }} onCell={tap} />
      </div>
      {children}
      <div className="pc-foot">
        {picked !== null
          ? <button type="button" className="btn primary pc-confirm" data-testid="btn-confirm" onClick={confirm}>{fmt(UK.btnConfirmPlace, { n: points(picked) })}</button>
          : null}
      </div>
    </div>
  );
}
