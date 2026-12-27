// Routing by state (docs/PLAN.md 4): no session → Title; seated alone → Lobby; then by the phase of the view. The result
// opens when the playback has nothing left to show, and stays on a phone until its own tap. Each stream fills its own
// files; this one does not change.
import { useEffect, type ReactElement } from 'react';
import { UK } from './content/uk.ts';
import { resultToShow } from './game/resultControl.ts';
import { releaseWakeLock, requestWakeLock } from './platform/index.ts';
import { clearSavedSession, hasSavedSession } from './state/profile.ts';
import { useApp } from './state/store.ts';
import { Button } from './ui/common/Button.tsx';
import { ConnectionBanner } from './ui/common/ConnectionBanner.tsx';
import { Toasts } from './ui/common/Toasts.tsx';
import { HelpSheet } from './ui/screens/HelpSheet.tsx';
import { IntroScreen } from './ui/screens/IntroScreen.tsx';
import { LobbyScreen } from './ui/screens/LobbyScreen.tsx';
import { ResultScreen } from './ui/screens/ResultScreen.tsx';
import { SetupScreen } from './ui/screens/SetupScreen.tsx';
import { TitleScreen } from './ui/screens/TitleScreen.tsx';
import { Playback } from './ui/table/Playback.tsx';
import { TableScreen } from './ui/table/TableScreen.tsx';
import { TipLayer } from './ui/table/TipLayer.tsx';

/** A saved online seat is being rejoined. */
function Splash(): ReactElement {
  const link = useApp((s) => s.snap.link);
  return (
    <main className="screen center" data-testid="connecting-screen">
      <p>{UK.connecting}</p>
      {link === 'reconnecting' ? <p className="note err">{UK.offline}</p> : null}
      <Button testId="btn-splash-title" onClick={() => { clearSavedSession(); useApp.setState({ giveUpResume: true }); }}>{UK.btnToTitle}</Button>
    </main>
  );
}

function Screen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const giveUp = useApp((s) => s.giveUpResume);
  const showing = useApp((s) => s.queue.length > 0);
  const seen = useApp((s) => s.seenResult);
  const v = snap.view;
  if (snap.status === 'game' && v) {
    const result = showing ? null : resultToShow(v, seen);
    if (result) return <ResultScreen key={result.game} />;
    if (v.phase === 'setup') return <SetupScreen />;
    if (v.phase === 'intro') return <IntroScreen />;
    return <TableScreen />;
  }
  if (snap.status === 'lobby') return <LobbyScreen />;
  if (snap.status === 'connecting' && !giveUp && !snap.lastError && snap.link !== 'local' && hasSavedSession()) return <Splash />;
  return <TitleScreen />;
}

export function App(): ReactElement {
  const help = useApp((s) => s.help);
  const inGame = useApp((s) => s.snap.status === 'game');
  useEffect(() => { if (inGame) requestWakeLock(); else releaseWakeLock(); return releaseWakeLock; }, [inGame]);
  return (
    <>
      <ConnectionBanner />
      <Screen />
      {help ? <HelpSheet /> : null}
      <Playback />
      <TipLayer />
      <Toasts />
    </>
  );
}
