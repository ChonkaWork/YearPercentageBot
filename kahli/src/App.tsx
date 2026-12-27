import { useEffect, type ReactElement } from 'react';
import { UK } from './content/uk';
import { releaseWakeLock, requestWakeLock } from './platform';
import { leaveGame } from './game/sessionHost';
import { clearSavedSession, hasSavedSession } from './state/profile';
import { useApp } from './state/store';
import { Confirm } from './ui/common/Confirm';
import { ConnectionBanner } from './ui/common/ConnectionBanner';
import { Frame } from './ui/common/Frame';
import { Toasts } from './ui/common/Toasts';
import { GameScreen } from './ui/game/GameScreen';
import { HowToSheet } from './ui/screens/HowToSheet';
import { LobbyScreen } from './ui/screens/LobbyScreen';
import { ResultScreen } from './ui/screens/ResultScreen';
import { TitleScreen } from './ui/screens/TitleScreen';

function Splash(): ReactElement {
  const snap = useApp((s) => s.snap);
  return (
    <Frame testId="connecting-screen">
      <div className="center-col">
        <p className="sec big">{UK.connecting}</p>
        {snap.link === 'offline' ? <p className="note err">{UK.offline}</p> : null}
        <button type="button" className="btn" data-testid="btn-splash-title" onClick={() => { clearSavedSession(); useApp.setState({ giveUpResume: true }); }}>{UK.btnToTitle}</button>
      </div>
    </Frame>
  );
}

/** Routing by state (docs/PLAN.md 3): no session → Title; seated alone → Lobby; draft / wall → Game; done → Result. */
function Screen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const giveUp = useApp((s) => s.giveUpResume);
  const v = snap.view;
  if (snap.status === 'game' && v) {
    if (v.phase === 'draft' || v.phase === 'wall') return <GameScreen v={v} />;
    if (v.result) return <ResultScreen key={v.game} v={v} />;
  }
  if (snap.status === 'lobby') return <LobbyScreen />;
  if (snap.status === 'connecting' && !giveUp && !snap.lastError && snap.link !== 'local' && hasSavedSession()) return <Splash />;
  return <TitleScreen />;
}

/** Sheets that belong to the shell (the game's own sheets live in src/ui/game). */
function ShellSheets(): ReactElement | null {
  const sheet = useApp((s) => s.shellSheet);
  const mode = useApp((s) => s.snap.mode);
  const close = useApp((s) => s.openShellSheet);
  if (sheet === 'howto') return <HowToSheet />;
  if (sheet === 'leave') {
    return <Confirm testId="leave-sheet" title={UK.btnLeave} text={mode === 'online' ? UK.leaveConfirm : UK.leaveConfirmLocal}
      onYes={() => { close(null); leaveGame(); }} onNo={() => close(null)} />;
  }
  return null;
}

export function App(): ReactElement {
  const inGame = useApp((s) => s.snap.status === 'game' && s.snap.view?.phase !== 'done');
  useEffect(() => { if (inGame) requestWakeLock(); else releaseWakeLock(); return releaseWakeLock; }, [inGame]);
  return (
    <>
      <ConnectionBanner />
      <Screen />
      <ShellSheets />
      <Toasts />
    </>
  );
}
