// The Lobby (docs/PLAN.md 4.2): the code in big digits while the second fire is empty.
import type { ReactElement } from 'react';
import { TitleArt } from '../../art/theme';
import { fmt, UK } from '../../content/theme/uk';
import { leaveGame } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';
import { TopBorder } from './shellParts';

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  return (
    <Frame testId="lobby-screen" className="lobby">
      <TopBorder />
      <div className="title-art"><TitleArt width={328} /></div>
      <h1>{UK.lobbyTitle}</h1>
      <p className="lobby-code" data-testid="room-code" aria-label={fmt(UK.lobbyCode, { code: snap.code ?? '' })}>{snap.code}</p>
      <p className="note lobby-wait">{UK.lobbyWaiting}</p>
      <ul className="seats">
        {([0, 1] as const).map((i) => (
          <li key={i} className={snap.names[i] ? 'on' : ''}>
            {snap.names[i] ? <><b>{snap.names[i]}</b>{i === snap.seat ? <em>{UK.seatYou}</em> : null}</> : <span>{UK.seatEmpty}</span>}
          </li>
        ))}
      </ul>
      <button type="button" className="btn" data-testid="btn-leave" onClick={leaveGame}>{UK.btnLeave}</button>
    </Frame>
  );
}
