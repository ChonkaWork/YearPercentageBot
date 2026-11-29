import type { ReactElement } from 'react';
import { fmt, UI } from '../../content/uk';
import { leaveGame } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import { Frame } from '../components/Frame';
import { ConnectionBanner } from '../components/ConnectionBanner';

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  return (
    <Frame testId="lobby-screen">
      <ConnectionBanner />
      <div className="screen-scroll center">
        <div className="lobby-card">
          <h1 className="lobby-wait">{UI.lobbyWait}</h1>
          <p className="lobby-code">{fmt(UI.lobbyCode, { code: '' })}<b data-testid="room-code">{snap.code ?? ''}</b></p>
          <p className="note">{UI.lobbyShare}</p>
        </div>
        <button type="button" className="btn wide" data-testid="btn-leave" onClick={leaveGame}>{UI.leave}</button>
      </div>
    </Frame>
  );
}
