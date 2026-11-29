import { useState } from 'react';
import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import { leaveGame } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import { Confirm } from '../components/Confirm';
import { Frame } from '../components/Frame';

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const [ask, setAsk] = useState(false);
  return (
    <Frame testId="lobby-screen" solo={false}
      foot={<div className="frame-foot"><button type="button" className="btn quiet" data-testid="btn-leave" onClick={() => setAsk(true)}>{UK.btnLeave}</button></div>}>
      <div className="center-col">
        <h2 className="sec-title" style={{ textAlign: 'center', fontSize: 34 }}>{UK.lobbyTitle}</h2>
        <div className="bigcode" data-testid="lobby-code" aria-label={UK.lobbyCode.replace('{code}', snap.code ?? '')}>{snap.code}</div>
        <p style={{ textAlign: 'center', fontSize: 18 }}>{UK.lobbyWaiting}</p>
        {[0, 1].map((i) => (
          <div className="seat" key={i}>
            <span><span className={`dot${snap.names[i] && snap.connected[i] ? '' : ' off'}`} />{snap.names[i] ?? UK.seatEmpty}</span>
            {i === snap.seat ? <span className="muted">{UK.seatYou}</span> : null}
          </div>
        ))}
      </div>
      {ask ? <Confirm text={UK.leaveConfirm} onNo={() => setAsk(false)} onYes={() => { setAsk(false); leaveGame(); }} /> : null}
    </Frame>
  );
}
