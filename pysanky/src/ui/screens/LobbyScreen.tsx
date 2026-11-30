// The Lobby (docs/PLAN.md 3.2): the room code in big digits while the second master is on the way.
import type { ReactElement } from 'react';
import { Pysanka } from '../../art/Pysanka';
import { HourglassIcon } from '../../art/Icons';
import { CARDS } from '../../content/cards';
import { fmt, UK } from '../../content/uk';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';

const card = (id: string) => CARDS.find((c) => c.id === id)!;

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const openShellSheet = useApp((s) => s.openShellSheet);
  return (
    <Frame testId="lobby-screen" className="lobby">
      <div className="lobby-eggs" aria-hidden="true">
        <span className="egg egg-l"><Pysanka card={card('k-green')} size={52} /></span>
        <span className="egg egg-m"><Pysanka card={card('u-red')} size={72} /></span>
        <span className="egg egg-r"><Pysanka card={card('v-blue')} size={52} /></span>
      </div>
      <h1 className="lobby-title">{UK.lobbyTitle}</h1>
      <div className="plaque">
        <div className="embroidery" aria-hidden="true" />
        <p className="room-code" data-testid="room-code" aria-label={fmt(UK.lobbyCode, { code: snap.code ?? '' })}>{snap.code}</p>
        <div className="embroidery" aria-hidden="true" />
      </div>
      <p className="note lobby-wait"><HourglassIcon size={18} className="hourglass" /> {UK.lobbyWaiting}</p>
      <ul className="seats">
        {([0, 1] as const).map((i) => (
          <li key={i} className={snap.names[i] ? 'seat on' : 'seat'} data-testid={`seat-${i}`}>
            {snap.names[i] ? <><b>{snap.names[i]}</b>{i === snap.seat ? <span className="you">{UK.seatYou}</span> : null}</> : UK.seatEmpty}
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-ghost" data-testid="btn-leave" onClick={() => openShellSheet('leave')}>{UK.btnLeave}</button>
    </Frame>
  );
}
