import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { leaveGame } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import { ConnectionBanner } from '../components/ConnectionBanner';

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  return (
    <main className="screen lobby" data-testid="lobby-screen">
      <ConnectionBanner />
      <h1 className="lobby-title">{UK.lobbyTitle}</h1>
      <p className="note" aria-label={fmt(UK.lobbyCode, { code: snap.code ?? '' })}>{UK.codeLabel}</p>
      <p className="room-code" data-testid="room-code">{snap.code}</p>
      <p className="lobby-wait">{UK.lobbyWaiting}</p>
      <ul className="seats">
        {[0, 1].map((i) => (
          <li key={i} className={'seat-row' + (snap.names[i as 0 | 1] ? ' on' : '')}>{snap.names[i as 0 | 1] ? `${snap.names[i as 0 | 1]}${i === snap.seat ? ` · ${UK.seatYou}` : ''}` : UK.seatEmpty}</li>
        ))}
      </ul>
      <button type="button" className="btn" data-testid="btn-leave" onClick={() => leaveGame()}>{UK.btnLeave}</button>
    </main>
  );
}
