import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { useApp } from '../../state/store';
import { Frame } from '../components/Frame';

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const openSheet = useApp((s) => s.openSheet);
  return (
    <Frame testId="lobby-screen" className="lobby">
      <h1 className="lobby-title">{UK.lobbyTitle}</h1>
      <p className="lobby-code-label">{fmt(UK.lobbyCode, { code: '' }).replace(/\s*$/, '')}</p>
      <p className="room-code" data-testid="room-code" aria-label={fmt(UK.lobbyCode, { code: snap.code ?? '' })}>{snap.code}</p>
      <p className="note">{UK.lobbyWaiting}</p>
      <ul className="seats">
        {[0, 1].map((i) => (
          <li key={i} className={snap.names[i as 0 | 1] ? 'seat on' : 'seat'}>{snap.names[i as 0 | 1] ? snap.names[i as 0 | 1] + (i === snap.seat ? ` (${UK.seatYou})` : '') : UK.seatEmpty}</li>
        ))}
      </ul>
      <button type="button" className="btn btn-ghost" data-testid="btn-leave" onClick={() => openSheet('leave')}>{UK.btnLeave}</button>
    </Frame>
  );
}
