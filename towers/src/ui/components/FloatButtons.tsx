// The round buttons on the right edge of the board: reset view, top/side view, turn log, menu.
import type { ReactElement } from 'react';
import { UK } from '../../content/uk.ts';
import { useApp } from '../../state/store.ts';
import { LogIcon, MenuIcon, ResetViewIcon, SideViewIcon, TopViewIcon } from './Icons.tsx';

export function FloatButtons(): ReactElement {
  const cameraMode = useApp((s) => s.cameraMode);
  const handle = useApp((s) => s.boardHandle);
  const setCameraMode = useApp((s) => s.setCameraMode);
  const openSheet = useApp((s) => s.openSheet);
  const top = cameraMode === 'top';
  return (
    <div className="float-col">
      <button type="button" className="float-btn" data-testid="btn-view-reset" aria-label={UK.btnResetView} title={UK.btnResetView} onClick={() => handle?.resetView()}><ResetViewIcon /></button>
      <button type="button" className="float-btn" data-testid="btn-view-top" aria-label={top ? UK.btnSideView : UK.btnTopView} title={top ? UK.btnSideView : UK.btnTopView}
        onClick={() => setCameraMode(top ? 'orbit' : 'top')}>{top ? <SideViewIcon /> : <TopViewIcon />}</button>
      <button type="button" className="float-btn" data-testid="btn-log" aria-label={UK.btnLog} title={UK.btnLog} onClick={() => openSheet({ k: 'log' })}><LogIcon /></button>
      <button type="button" className="float-btn" data-testid="btn-menu" aria-label={UK.btnMenu} title={UK.btnMenu} onClick={() => openSheet({ k: 'menu' })}><MenuIcon /></button>
    </div>
  );
}
