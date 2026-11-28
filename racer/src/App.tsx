import { useEffect, useState } from 'react';
import { createSession, createTransport, type CoopSession } from './net';
import { Stage } from './platform';
import { flags } from './shared/flags';
import { useGame } from './state';
import { AppShell } from './ui';

function identity() {
  const p = useGame.getState().profile;
  return { nick: p.nickname, paint: p.paint, carId: p.carId, progMask: 1 };
}

export function App(): JSX.Element {
  // Starts as the `unavailable` session; swapped once when the transport probe resolves.
  // WS10 passes the real engine deps to createSession and keeps the identity in sync.
  const [session, setSession] = useState<CoopSession>(() => createSession(null, identity()));
  useEffect(() => {
    let live = true;
    let created: CoopSession | null = null;
    void createTransport({ mode: flags.net, lag: flags.lag, jitter: flags.jitter, drop: flags.drop }).then((t) => {
      if (!live || !t) return;
      created = createSession(t, identity());
      setSession(created);
    });
    return () => {
      live = false;
      created?.dispose();
    };
  }, []);

  const forceRotate = useGame((s) => s.settings.forceRotate);
  const screen = useGame((s) => s.screen);
  const updateSettings = useGame((s) => s.updateSettings);
  return (
    <Stage
      requireLandscape={screen === 'race'}
      forceRotate={forceRotate}
      onForceRotate={(on) => updateSettings({ forceRotate: on })}
    >
      <AppShell session={session} raceSlot={null} />
    </Stage>
  );
}
