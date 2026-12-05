// The Lobby (docs/PLAN.md 4.2): the room code in big digits while the second player is on the way.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk.ts';
import { useApp } from '../../state/store.ts';

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const openSheet = useApp((s) => s.openSheet);
  return (
    <main className="screen lobby" data-testid="lobby-screen">
      <h1 className="lobby-title">{UK.lobbyTitle}</h1>
      <p className="room-code" data-testid="room-code" aria-label={fmt(UK.lobbyCode, { code: snap.code ?? '' })}>{snap.code}</p>
      <p className="note" data-testid="lobby-charms">{snap.powers ? UK.lobbyCharmsOn : UK.lobbyCharmsOff}</p>
      <p className="note">{UK.lobbyWaiting}</p>
      <ul className="seats">
        {([0, 1] as const).map((i) => (
          <li key={i} className={snap.names[i] ? 'seat on' : 'seat'} data-testid={`seat-${i}`}>
            {snap.names[i] ? <><b>{snap.names[i]}</b>{i === snap.seat ? <span className="you">{UK.seatYou}</span> : null}</> : UK.seatEmpty}
          </li>
        ))}
      </ul>
      <button type="button" className="btn ghost" data-testid="btn-leave" onClick={() => openSheet({ k: 'leave' })}>{UK.btnLeave}</button>
    </main>
  );
}
