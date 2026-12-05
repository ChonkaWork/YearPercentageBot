import { useEffect, type ReactElement } from 'react';
import { UK } from './content/uk';
import { useStage } from './game/player';
import { releaseWakeLock, requestWakeLock } from './platform';
import { clearSavedSession, hasSavedSession } from './state/profile';
import { useApp } from './state/store';
import { Sheets } from './ui/components/Sheets';
import { Toasts } from './ui/components/Toasts';
import { GameScreen } from './ui/screens/GameScreen';
import { LobbyScreen } from './ui/screens/LobbyScreen';
import { ResultScreen } from './ui/screens/ResultScreen';
import { TitleScreen } from './ui/screens/TitleScreen';

function Splash(): ReactElement {
  const snap = useApp((s) => s.snap);
  return (
    <main className="screen" data-testid="connecting-screen">
      <div className="center-col">
        <p className="sec big">{UK.connecting}</p>
        {snap.link === 'offline' ? <p className="note err">{UK.offline}</p> : null}
        <button type="button" className="btn" data-testid="btn-splash-title" onClick={() => { clearSavedSession(); useApp.setState({ giveUpResume: true }); }}>{UK.btnToTitle}</button>
      </div>
    </main>
  );
}

function Screen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const giveUp = useApp((s) => s.giveUpResume);
  const busy = useStage((s) => s.busy);
  const v = snap.view;
  if (snap.status === 'game' && v) {
    if (v.phase === 'play' || busy) return <GameScreen />;
    if (v.result) return <ResultScreen key={v.game} v={v} />;
  }
  if (snap.status === 'lobby') return <LobbyScreen />;
  if (snap.status === 'connecting' && !giveUp && !snap.lastError && snap.link !== 'local' && hasSavedSession()) return <Splash />;
  return <TitleScreen />;
}

export function App(): ReactElement {
  const inGame = useApp((s) => s.snap.status === 'game' && s.snap.view?.phase === 'play');
  useEffect(() => { if (inGame) requestWakeLock(); else releaseWakeLock(); return releaseWakeLock; }, [inGame]);
  return (<><Screen /><Sheets /><Toasts /></>);
}
