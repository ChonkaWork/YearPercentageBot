// Routing by state (PLAN 4): no session → Title; seated alone → Lobby; 'play' → Game; 'done' → Result (which plays the reveal
// first), but only after the last playback. The workstreams fill their own files; this one does not change.
import { useEffect, type ReactElement } from 'react';
import { UK } from './content/theme/uk';
import { leaveGame } from './game/sessionHost';
import { releaseWakeLock, requestWakeLock } from './platform';
import { clearSavedSession, hasSavedSession } from './state/profile';
import { useApp } from './state/store';
import { Confirm } from './ui/common/Confirm';
import { ConnectionBanner } from './ui/common/ConnectionBanner';
import { Frame } from './ui/common/Frame';
import { Toasts } from './ui/common/Toasts';
import { GameScreen } from './ui/game/GameScreen';
import { Playback } from './ui/game/Playback';
import { TipLayer } from './ui/game/Tip';
import { HowToSheet } from './ui/screens/HowToSheet';
import { LobbyScreen } from './ui/screens/LobbyScreen';
import { ResultScreen } from './ui/screens/ResultScreen';
import { TitleScreen } from './ui/screens/TitleScreen';

/** A saved online seat is being rejoined. */
function Splash(): ReactElement {
  const link = useApp((s) => s.snap.link);
  return (
    <Frame testId="connecting-screen">
      <div className="center-col">
        <p>{UK.connecting}</p>
        {link === 'reconnecting' ? <p className="note err">{UK.offline}</p> : null}
        <button type="button" className="btn" data-testid="btn-splash-title" onClick={() => { clearSavedSession(); useApp.setState({ giveUpResume: true }); }}>{UK.btnToTitle}</button>
      </div>
    </Frame>
  );
}

function Screen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const giveUp = useApp((s) => s.giveUpResume);
  const playing = useApp((s) => s.play !== null);
  const v = snap.view;
  if (snap.status === 'game' && v) {
    if (v.phase === 'done' && !playing) return <ResultScreen key={v.game} />;
    return <GameScreen />;
  }
  if (snap.status === 'lobby') return <LobbyScreen />;
  if (snap.status === 'connecting' && !giveUp && !snap.lastError && snap.link !== 'local' && hasSavedSession()) return <Splash />;
  return <TitleScreen />;
}

/** Sheets that belong to the shell (the game's own sheets live in src/ui/game). */
function ShellSheets(): ReactElement | null {
  const sheet = useApp((s) => s.shellSheet);
  const mode = useApp((s) => s.snap.mode);
  const open = useApp((s) => s.openShellSheet);
  if (sheet === 'howto') return <HowToSheet />;
  if (sheet === 'leave') {
    return <Confirm testId="leave-confirm" title={UK.btnLeave} text={mode === 'online' ? UK.leaveConfirm : UK.leaveConfirmLocal}
      onYes={() => { open(null); leaveGame(); }} onNo={() => open(null)} />;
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
      <Playback />
      <TipLayer />
      <Toasts />
    </>
  );
}
