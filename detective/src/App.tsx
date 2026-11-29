import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { UK } from './content/uk';
import { clearSavedSession, hasSavedSession } from './state/profile';
import { useApp } from './state/store';
import { releaseWakeLock, requestWakeLock } from './platform';
import { Frame } from './ui/components/Frame';
import { Toasts } from './ui/components/Toasts';
import { BriefScreen } from './ui/screens/BriefScreen';
import { FinalScreen } from './ui/screens/FinalScreen';
import { GameScreen } from './ui/screens/GameScreen';
import { LobbyScreen } from './ui/screens/LobbyScreen';
import { ResultScreen } from './ui/screens/ResultScreen';
import { TitleScreen } from './ui/screens/TitleScreen';

function Splash(): ReactElement {
  const snap = useApp((s) => s.snap);
  return (
    <Frame testId="connecting-screen" solo={false}>
      <div className="center-col" style={{ textAlign: 'center' }}>
        <p className="sec-title" style={{ fontSize: 34 }}>{UK.connecting}</p>
        {snap.link === 'offline' ? <p className="err">{UK.offline}</p> : null}
        <button type="button" className="btn quiet" data-testid="btn-splash-title" onClick={() => { clearSavedSession(); useApp.setState({ giveUpResume: true }); }}>{UK.btnToTitle}</button>
      </div>
    </Frame>
  );
}

function Screen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const giveUp = useApp((s) => s.giveUpResume);
  const v = snap.view;
  if (snap.status === 'game' && v) {
    if (v.phase === 'brief') return <BriefScreen />;
    if (v.phase === 'play') return <GameScreen v={v} />;
    if (v.phase === 'final') return <FinalScreen v={v} />;
    return <ResultScreen v={v} />;
  }
  if (snap.status === 'lobby') return <LobbyScreen />;
  if ((snap.status === 'idle' || snap.status === 'connecting') && !giveUp && !snap.lastError && snap.link !== 'local' && hasSavedSession()) return <Splash />;
  return <TitleScreen />;
}

export function App(): ReactElement {
  const inGame = useApp((s) => s.snap.status === 'game');
  useEffect(() => { if (inGame) requestWakeLock(); else releaseWakeLock(); return releaseWakeLock; }, [inGame]);
  return (
    <>
      <div className="sky" aria-hidden="true" />
      <Screen />
      <Toasts />
    </>
  );
}
