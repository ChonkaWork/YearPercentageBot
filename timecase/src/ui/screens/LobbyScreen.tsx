// STUB (step 0). WS-A replaces it (docs/PLAN.md 3.2): the code in big digits, the waiting line, Leave.
import { useState, type ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { useApp } from '../../state/store';
import { Confirm } from '../common/Confirm';
import { Frame } from '../common/Frame';
import { leaveGame } from '../../game/sessionHost';

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const [ask, setAsk] = useState(false);
  return (
    <Frame testId="lobby-screen">
      <h1>{UK.lobbyTitle}</h1>
      <p className="note">{fmt(UK.lobbyCode, { code: '' })}</p>
      <p className="room-code" data-testid="room-code">{snap.code}</p>
      <p>{UK.lobbyWaiting}</p>
      <ul>
        {([0, 1] as const).map((i) => (
          <li key={i} data-testid={`seat-${i}`}>{snap.names[i] ? `${snap.names[i]}${i === snap.seat ? ` (${UK.seatYou})` : ''}` : UK.seatEmpty}</li>
        ))}
      </ul>
      <button type="button" className="btn" data-testid="btn-leave" onClick={() => setAsk(true)}>{UK.btnLeave}</button>
      {ask ? <Confirm testId="leave-sheet" title={UK.btnLeave} text={UK.leaveConfirm} onYes={() => { setAsk(false); leaveGame(); }} onNo={() => setAsk(false)} /> : null}
    </Frame>
  );
}
