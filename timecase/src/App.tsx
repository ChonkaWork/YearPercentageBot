import { useEffect, type ReactElement } from 'react';
import { installToastHooks } from './game/toasts';
import { UK } from './content/uk';
import { releaseWakeLock, requestWakeLock } from './platform';
import { clearSavedSession, hasSavedSession } from './state/profile';
import { useApp } from './state/store';
import { ConnectionBanner } from './ui/common/ConnectionBanner';
import { Frame } from './ui/common/Frame';
import { Toasts } from './ui/common/Toasts';
import { SoloStrip } from './ui/game/SoloStrip';
import { BriefScreen } from './ui/screens/BriefScreen';
import { FinalScreen } from './ui/screens/FinalScreen';
import { GameScreen } from './ui/screens/GameScreen';
import { LobbyScreen } from './ui/screens/LobbyScreen';
import { ResultScreen } from './ui/screens/ResultScreen';
import { TitleScreen } from './ui/screens/TitleScreen';
import { NodeLayer } from './ui/slots';

function Splash(): ReactElement {
  const snap = useApp((s) => s.snap);
  return (
    <Frame testId="connecting-screen">
      <p>{UK.connecting}</p>
      {snap.link === 'offline' ? <p className="note err">{UK.offline}</p> : null}
      <button type="button" className="btn" data-testid="btn-splash-title" onClick={() => { clearSavedSession(); useApp.setState({ giveUpResume: true }); }}>{UK.btnToTitle}</button>
    </Frame>
  );
}

/** Routing is by state (docs/PLAN.md 3): no session -> Title; in a room without a game -> Lobby; `view.phase` -> Brief / Game / Final / Result. */
function Screen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const giveUp = useApp((s) => s.giveUpResume);
  const v = snap.view;
  if (snap.status === 'game' && v) {
    if (v.phase === 'brief') return <BriefScreen v={v} />;
    if (v.phase === 'play') return <GameScreen v={v} />;
    if (v.phase === 'final') return <FinalScreen v={v} />;
    if (v.result) return <ResultScreen v={v} />;
  }
  if (snap.status === 'lobby') return <LobbyScreen />;
  if (snap.status === 'connecting' && !giveUp && !snap.lastError && snap.link !== 'local' && hasSavedSession()) return <Splash />;
  return <TitleScreen />;
}

installToastHooks();

export function App(): ReactElement {
  const inGame = useApp((s) => s.snap.status === 'game' && s.snap.view?.phase === 'play');
  const side = useApp((s) => (s.snap.status === 'game' && s.snap.view?.phase === 'play' ? s.snap.view.side : null));
  useEffect(() => { if (inGame) requestWakeLock(); else releaseWakeLock(); return releaseWakeLock; }, [inGame]);
  // the side palette lives on <html> while playing, so the sheets, the papers and the toasts (mounted outside the game screen) wear it too
  useEffect(() => {
    const el = document.documentElement;
    if (side) el.setAttribute('data-side', side); else el.removeAttribute('data-side');
    return () => el.removeAttribute('data-side');
  }, [side]);
  return (
    <>
      <ConnectionBanner />
      <Screen />
      <SoloStrip />
      <NodeLayer />
      <Toasts />
    </>
  );
}

