// Bare Lobby (docs/PLAN.md 3.2). WS-B replaces this file.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const openShellSheet = useApp((s) => s.openShellSheet);
  return (
    <Frame testId="lobby-screen" className="lobby">
      <h1 className="lobby-title">{UK.lobbyTitle}</h1>
      <p className="room-code" data-testid="room-code" aria-label={fmt(UK.lobbyCode, { code: snap.code ?? '' })}>{snap.code}</p>
      <p className="note">{UK.lobbyWaiting}</p>
      <ul className="seats">
        {([0, 1] as const).map((i) => (
          <li key={i} className={snap.names[i] ? 'seat on' : 'seat'}>{snap.names[i] ? snap.names[i] + (i === snap.seat ? ` (${UK.seatYou})` : '') : UK.seatEmpty}</li>
        ))}
      </ul>
      <button type="button" className="btn btn-ghost" data-testid="btn-leave" onClick={() => openShellSheet('leave')}>{UK.btnLeave}</button>
    </Frame>
  );
}
