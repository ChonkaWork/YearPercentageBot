// The Lobby (docs/PLAN.md 3.2): the code in big digits, the two seats, the way out. The game starts by itself when the second player sits down.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';
import { TitleArt } from './TitleArt';

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const openShellSheet = useApp((s) => s.openShellSheet);
  return (
    <Frame testId="lobby-screen" className="lobby">
      <TitleArt compact />
      <h1 className="lobby-title">{UK.lobbyTitle}</h1>
      <div className="plaque">
        <p className="room-code" data-testid="room-code" aria-label={fmt(UK.lobbyCode, { code: snap.code ?? '' })}>{snap.code}</p>
      </div>
      <p className="deck-badge" data-testid="lobby-deck" data-deck={snap.deck}>{snap.deck === 'art' ? UK.deckLobbyArt : UK.deckLobbyCompose}</p>
      <p className="lobby-wait note"><span className="wait-dot" aria-hidden="true" />{UK.lobbyWaiting}</p>
      <ul className="seats">
        {([0, 1] as const).map((i) => (
          <li key={i} className={snap.names[i] ? 'seat on' : 'seat'} data-testid={`seat-${i}`}>
            {snap.names[i] ? <><b>{snap.names[i]}</b>{i === snap.seat ? <span className="you">{UK.seatYou}</span> : null}</> : UK.seatEmpty}
          </li>
        ))}
      </ul>
      <p className="note soft">{UK.lobbyRoles}</p>
      <button type="button" className="btn btn-ghost" data-testid="btn-leave" onClick={() => openShellSheet('leave')}>{UK.btnLeave}</button>
    </Frame>
  );
}
