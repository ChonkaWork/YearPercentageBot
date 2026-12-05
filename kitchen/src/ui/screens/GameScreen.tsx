import { useEffect, useRef, type ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { canAffordAny } from '../../game/helpers';
import { howToSeen, markHowToSeen } from '../../state/profile';
import { useApp } from '../../state/store';
import { ActionBar } from '../components/ActionBar';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { CoinFlights } from '../components/CoinFlights';
import { Header, turnLine } from '../components/Header';
import { Rail } from '../components/Rail';
import { SeatBar } from '../components/SeatBar';
import { Street } from '../components/Street';
import { useTable } from '../hooks';

export function GameScreen(): ReactElement | null {
  const c = useTable();
  const openSheet = useApp((s) => s.openSheet);
  useEffect(() => {
    if (!howToSeen()) { markHowToSeen(); openSheet({ k: 'howto' }); }
  }, [openSheet]);
  const shown = useRef('');
  if (!c) return null;
  const { v, me, them, t, hot } = c;
  // while a throw plays, the line keeps the state before it; it changes when the action bar does
  if (!c.busy || shown.current === '') shown.current = turnLine(v, c.name, v.yourTurn && canAffordAny(v, v.you));
  const text = shown.current;
  return (
    <main className="game" data-testid="game-screen" data-play-area="1">
      <Header v={v} text={text} name={c.name} />
      <ConnectionBanner />
      <SeatBar seat={them} mine={false} name={c.name(them)} v={v} t={t} me={me} />
      <Rail seat={them} t={t} mine={false} label={fmt(UK.railTheirs, { name: c.name(them) })} onClick={() => openSheet({ k: 'tableau', seat: them })} />
      <Street waiting={!v.yourTurn} />
      <Rail seat={me} t={t} mine label={UK.railMine} onClick={() => openSheet({ k: 'tableau', seat: me })} />
      <SeatBar seat={me} mine name={c.name(me)} v={v} t={t} me={me} />
      {hot ? <div className="strip hot" data-testid="hotseat-banner">{fmt(UK.hotseatBanner, { name: c.name(v.turn) })}</div> : null}
      <ActionBar c={c} />
      <CoinFlights />
    </main>
  );
}
