// The bare Lobby of step 0 (PLAN 4.2): the code and who is seated. WS-B replaces it.
import type { ReactElement } from 'react';
import { TitleArt } from '../../art/theme';
import { UK } from '../../content/theme/uk';
import { leaveGame } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  return (
    <Frame testId="lobby-screen" className="stub-center">
      <div className="stub-art"><TitleArt width={300} /></div>
      <h1>{UK.lobbyTitle}</h1>
      <p className="stub-code" data-testid="room-code">{snap.code}</p>
      <p className="note">{UK.lobbyWaiting}</p>
      <p>{snap.names[snap.seat]} ({UK.seatYou})</p>
      <button type="button" className="btn" data-testid="btn-leave" onClick={leaveGame}>{UK.btnLeave}</button>
    </Frame>
  );
}
