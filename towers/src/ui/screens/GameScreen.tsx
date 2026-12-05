// The game screen (docs/PLAN.md 4.4): setup, play and done on one screen; the result is a sheet over the final position.
import { useCallback, useMemo, useRef, type ReactElement } from 'react';
import { UK } from '../../content/uk.ts';
import { buildModel, cueFor } from '../../game/boardModel.ts';
import { reducedMotion, vibrate } from '../../platform';
import type { BoardHandle, Cue } from '../../scene/api.ts';
import type { GameView } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { ActionBar } from '../components/ActionBar.tsx';
import { BoardHost } from '../components/BoardHost.tsx';
import { Header, leftSeat } from '../components/Header.tsx';
import { LeaveIcon, ResetViewIcon, SideViewIcon, TopViewIcon } from '../components/Icons.tsx';
import { ResultSheet } from '../components/ResultSheet.tsx';

export function GameScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const composer = useApp((s) => s.composer);
  const cameraMode = useApp((s) => s.cameraMode);
  const busy = useApp((s) => s.boardBusy);
  const handle = useApp((s) => s.boardHandle);
  const dispatch = useApp((s) => s.dispatch);
  const setCameraMode = useApp((s) => s.setCameraMode);
  const setBusy = useApp((s) => s.setBoardBusy);
  const openSheet = useApp((s) => s.openSheet);

  const viewer = leftSeat(snap, v);
  const model = useMemo(() => (composer ? buildModel(v, composer, viewer) : null), [v, composer, viewer]);

  // the cue of the newest record: computed once per seq, the board plays it and then shows the model
  const track = useRef<{ seq: number; view: GameView | null; cue: Cue | null }>({ seq: -1, view: null, cue: null });
  if (track.current.seq !== v.seq) track.current = { seq: v.seq, view: v, cue: cueFor(track.current.view, v) };
  const cue = track.current.cue;

  const onTap = useCallback((cell: number) => {
    if (useApp.getState().boardBusy) return;
    dispatch({ e: 'tap', cell });
    vibrate(8);
  }, [dispatch]);
  const setHandle = useApp((s) => s.setBoardHandle);
  const onHandle = useCallback((h: BoardHandle | null) => setHandle(h), [setHandle]);

  return (
    <main className="screen game" data-testid="game-screen">
      <Header snap={snap} v={v} />
      <div className="board-area" data-play-area data-testid="board-area">
        {model ? (
          <BoardHost model={model} cue={cue} camera={cameraMode} reducedMotion={reducedMotion()} onTap={onTap} onHandle={onHandle} onBusy={setBusy} />
        ) : null}
        <div className="float-col">
          <button type="button" className="float-btn" data-testid="btn-view-reset" aria-label={UK.btnResetView} title={UK.btnResetView} onClick={() => handle?.resetView()}><ResetViewIcon /></button>
          <button type="button" className="float-btn" data-testid="btn-view-top" aria-label={cameraMode === 'top' ? UK.btnSideView : UK.btnTopView} title={cameraMode === 'top' ? UK.btnSideView : UK.btnTopView}
            onClick={() => setCameraMode(cameraMode === 'top' ? 'orbit' : 'top')}>{cameraMode === 'top' ? <SideViewIcon /> : <TopViewIcon />}</button>
          <button type="button" className="float-btn" data-testid="btn-leave" aria-label={UK.btnLeave} title={UK.btnLeave} onClick={() => openSheet({ k: 'leave' })}><LeaveIcon /></button>
        </div>
      </div>
      {v.phase === 'done' ? (busy ? null : <ResultSheet snap={snap} v={v} />) : <ActionBar />}
    </main>
  );
}
