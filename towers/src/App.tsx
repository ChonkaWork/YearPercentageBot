import { useEffect, type ReactElement } from 'react';
import { fmt, UK } from './content/uk.ts';
import { leaveGame, send } from './game/sessionHost.ts';
import { releaseWakeLock, requestWakeLock } from './platform';
import { clearSavedSession, hasSavedSession } from './state/profile.ts';
import { useApp } from './state/store.ts';
import { ConnectionBanner } from './ui/components/ConnectionBanner.tsx';
import { CharmSheet } from './ui/components/CharmSheet.tsx';
import { HowToSheet } from './ui/components/HowToSheet.tsx';
import { LogSheet } from './ui/components/LogSheet.tsx';
import { MenuSheet } from './ui/components/MenuSheet.tsx';
import { Confirm } from './ui/components/Sheet.tsx';
import { Toasts } from './ui/components/Toasts.tsx';
import { GameScreen } from './ui/screens/GameScreen.tsx';
import { LobbyScreen } from './ui/screens/LobbyScreen.tsx';
import { PickScreen } from './ui/screens/PickScreen.tsx';
import { TitleScreen } from './ui/screens/TitleScreen.tsx';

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

/** Routing is by state (docs/PLAN.md 4): no game → Title; seated alone → Lobby; pick → Pick; setup, play and done → Game. */
function Screen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const giveUp = useApp((s) => s.giveUpResume);
  const v = snap.view;
  if (snap.status === 'game' && v) return v.phase === 'pick' ? <PickScreen v={v} /> : <GameScreen v={v} />;
  if (snap.status === 'lobby') return <LobbyScreen />;
  if (snap.status === 'connecting' && !giveUp && !snap.lastError && snap.link !== 'local' && hasSavedSession()) return <Splash />;
  return <TitleScreen />;
}

function Sheets(): ReactElement | null {
  const sheet = useApp((s) => s.sheet);
  const mode = useApp((s) => s.snap.mode);
  const open = useApp((s) => s.openSheet);
  const snap = useApp((s) => s.snap);
  if (sheet?.k === 'howto') return <HowToSheet />;
  if (sheet?.k === 'menu') return <MenuSheet />;
  if (sheet?.k === 'log') return <LogSheet />;
  if (sheet?.k === 'charm') return <CharmSheet seat={sheet.seat} />;
  if (sheet?.k === 'resign') {
    const v = snap.view;
    const winner = v ? (snap.mode === 'hotseat' ? (v.turn === 0 ? 1 : 0) : v.you === 0 ? 1 : 0) : 0;
    return <Confirm testId="resign-sheet" title={UK.btnResign} text={fmt(UK.resignConfirm, { name: snap.names[winner] ?? '' })}
      onYes={() => { open(null); send({ t: 'resign' }); }} onNo={() => open(null)} />;
  }
  if (sheet?.k === 'leave') {
    return <Confirm testId="leave-sheet" title={UK.btnLeave} text={mode === 'online' ? UK.leaveConfirm : UK.leaveConfirmLocal}
      onYes={() => { open(null); leaveGame(); }} onNo={() => open(null)} />;
  }
  return null;
}

export function App(): ReactElement {
  const inGame = useApp((s) => s.snap.status === 'game' && !!s.snap.view && s.snap.view.phase !== 'done');
  useEffect(() => { if (inGame) requestWakeLock(); else releaseWakeLock(); return releaseWakeLock; }, [inGame]);
  return (
    <>
      <ConnectionBanner />
      <Screen />
      <Sheets />
      <Toasts />
    </>
  );
}
