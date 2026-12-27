// STUB (step 0): bare and functional. WS-C styles it (docs/PLAN.md 3.2); keeps `lobby-screen`.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { leaveGame } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  return (
    <Frame testId="lobby-screen" className="lobby">
      <h1 className="lobby-title">{UK.lobbyTitle}</h1>
      <p className="room-code" data-testid="room-code">{snap.code}</p>
      <p>{snap.free ? UK.lobbyFree : UK.lobbyPainted}</p>
      <p className="note">{UK.lobbyWaiting}</p>
      <ul className="seats">
        {([0, 1] as const).map((i) => (
          <li key={i} className={'seat' + (snap.names[i] ? ' on' : '')}>{snap.names[i] ? `${snap.names[i]}${i === snap.seat ? ` (${UK.seatYou})` : ''}` : UK.seatEmpty}</li>
        ))}
      </ul>
      <p className="note soft">{fmt(UK.lobbyCode, { code: snap.code ?? '' })}</p>
      <button type="button" className="btn" data-testid="btn-leave" onClick={() => leaveGame()}>{UK.btnLeave}</button>
    </Frame>
  );
}
