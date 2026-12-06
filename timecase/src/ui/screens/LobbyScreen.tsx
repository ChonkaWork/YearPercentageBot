// The lobby (docs/PLAN.md 3.2): the room code in big digits, the waiting line, Leave.
import { useState, type ReactElement } from 'react';
import { UK } from '../../content/uk';
import { leaveGame } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import { Confirm } from '../common/Confirm';
import { Frame } from '../common/Frame';

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const [ask, setAsk] = useState(false);
  const digits = (snap.code ?? '').split('');
  return (
    <Frame testId="lobby-screen" className="lobby">
      <h1>{UK.lobbyTitle}</h1>
      <p className="muted code-label">{UK.codeLabel}</p>
      <p className="room-code" data-testid="room-code" aria-label={snap.code ?? ''}>
        {digits.map((d, i) => <span key={i} className="room-digit">{d}</span>)}
      </p>
      <div className="waiting" role="status"><i className="tick" aria-hidden="true" /><p>{UK.lobbyWaiting}</p></div>
      <ul className="seats">
        {([0, 1] as const).map((i) => (
          <li key={i} className={'seat' + (snap.names[i] ? ' taken' : '')} data-testid={`seat-${i}`}>
            <b>{snap.names[i] ?? UK.seatEmpty}</b>{i === snap.seat && snap.names[i] ? <span className="you">{UK.seatYou}</span> : null}
          </li>
        ))}
      </ul>
      <button type="button" className="btn" data-testid="btn-leave" onClick={() => setAsk(true)}>{UK.btnLeave}</button>
      {ask ? <Confirm testId="leave-sheet" title={UK.btnLeave} text={UK.leaveConfirm} onYes={() => { setAsk(false); leaveGame(); }} onNo={() => setAsk(false)} /> : null}
    </Frame>
  );
}
