// The Lobby (docs/PLAN.md 3.2): the code in big digits on a lime plaque, which stove, who has sat down. Keeps `lobby-screen`, `room-code`.
import type { ReactElement } from 'react';
import { UK, fmt } from '../../content/uk';
import { leaveGame } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';
import { Stitch, StoveGlyph, TileFan } from './shellParts';

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const openShellSheet = useApp((s) => s.openShellSheet);
  return (
    <Frame testId="lobby-screen" className="lobby">
      <TileFan size={44} />
      <h1 className="lobby-title">{UK.lobbyTitle}</h1>
      <Stitch />
      <div className="plaque" aria-label={fmt(UK.lobbyCode, { code: snap.code ?? '' })}>
        <p className="room-code" data-testid="room-code">{snap.code}</p>
        <p className="plaque-stove"><StoveGlyph free={snap.free} cell={6} /><span>{snap.free ? UK.lobbyFree : UK.lobbyPainted}</span></p>
      </div>
      <p className="note lobby-wait">{UK.lobbyWaiting}</p>
      <ul className="seats">
        {([0, 1] as const).map((i) => (
          <li key={i} className={'seat' + (snap.names[i] ? ' on' : '')} data-testid={`seat-${i}`}>
            {snap.names[i]
              ? <><b>{snap.names[i]}</b>{i === snap.seat ? <em>{UK.seatYou}</em> : null}</>
              : <span className="seat-empty">{UK.seatEmpty}</span>}
          </li>
        ))}
      </ul>
      <div className="lobby-btns">
        <button type="button" className="btn" data-testid="btn-howto" onClick={() => openShellSheet('howto')}>{UK.btnHowTo}</button>
        <button type="button" className="btn" data-testid="btn-leave" onClick={() => leaveGame()}>{UK.btnLeave}</button>
      </div>
    </Frame>
  );
}
