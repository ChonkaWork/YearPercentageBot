import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { UI } from './content/uk';
import { X } from './content/ws3';
import { clearSavedSession, hasSavedSession } from './state/profile';
import { useApp } from './state/store';
import { releaseWakeLock, requestWakeLock } from './platform';
import { Frame } from './ui/components/Frame';
import { Toasts } from './ui/components/Toasts';
import { GameFlow } from './ui/screens/GameScreen';
import { LobbyScreen } from './ui/screens/LobbyScreen';
import { ResultScreen } from './ui/screens/ResultScreen';
import { SetupScreen } from './ui/screens/SetupScreen';
import { TitleScreen } from './ui/screens/TitleScreen';

function Splash(): ReactElement {
  const snap = useApp((s) => s.snap);
  return (
    <Frame testId="connecting-screen">
      <div className="screen-scroll center">
        <p className="sec-title big">{X.connecting}</p>
        {snap.link === 'offline' ? <p className="err">{UI.linkOffline}</p> : null}
        <button type="button" className="btn" data-testid="btn-splash-title" onClick={() => { clearSavedSession(); useApp.setState({ giveUpResume: true }); }}>{X.toTitleBtn}</button>
      </div>
    </Frame>
  );
}

function Screen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const giveUp = useApp((s) => s.giveUpResume);
  const v = snap.view;
  if (snap.status === 'game' && v) {
    if (v.phase === 'setup') return <SetupScreen v={v} />;
    if (v.battle) return <GameFlow v={v} />;
    if (v.phase === 'recruit') return <GameFlow v={v} />;
    if (v.phase === 'done') return <ResultScreen v={v} />;
  }
  if (snap.status === 'lobby') return <LobbyScreen />;
  if (snap.status === 'connecting' && !giveUp && !snap.lastError && snap.link !== 'local' && hasSavedSession()) return <Splash />;
  return <TitleScreen />;
}

export function App(): ReactElement {
  const inGame = useApp((s) => s.snap.status === 'game' && s.snap.view?.phase === 'recruit');
  useEffect(() => { if (inGame) requestWakeLock(); else releaseWakeLock(); return releaseWakeLock; }, [inGame]);
  return (
    <>
      <Screen />
      <Toasts />
    </>
  );
}
