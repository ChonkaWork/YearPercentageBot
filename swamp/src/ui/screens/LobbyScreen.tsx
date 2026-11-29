import { useState } from 'react';
import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import { leaveGame } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import { Confirm } from '../components/Confirm';
import { Frame } from '../components/Frame';
import { SeatChip } from '../components/SeatChip';

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const [ask, setAsk] = useState(false);
  return (
    <Frame testId="lobby-screen" foot={<button type="button" className="btn" data-testid="btn-leave" onClick={() => setAsk(true)}>{UK.btnLeave}</button>}>
      <div className="center-col">
        <h1 className="sec-title big">{UK.lobbyTitle}</h1>
        <div className="bigcode" data-testid="room-code" aria-label={UK.lobbyCode.replace('{code}', snap.code ?? '')}>{snap.code}</div>
        <p className="lead">{UK.lobbyWaiting}</p>
        {([0, 1] as const).map((i) => (
          <div className="seatrow" key={i}>
            <span className="seatname">
              {snap.names[i] ? <SeatChip seat={i} name={snap.names[i]} /> : <span className="chip empty">·</span>}
              <span className={snap.names[i] ? '' : 'muted'}>{snap.names[i] ?? UK.seatEmpty}</span>
            </span>
            {i === snap.seat ? <span className="muted">{UK.seatYou}</span> : null}
          </div>
        ))}
      </div>
      {ask ? <Confirm text={UK.leaveConfirm} onNo={() => setAsk(false)} onYes={() => { setAsk(false); leaveGame(); }} /> : null}
    </Frame>
  );
}
