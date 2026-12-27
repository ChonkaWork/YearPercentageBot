// Seated, the second seat empty (docs/PLAN.md 4.2). Bare in step 0; WS-B owns this file.
import type { ReactElement } from 'react';
import { TitleArt } from '../../art/index.ts';
import { UK } from '../../content/uk.ts';
import { leaveGame } from '../../game/sessionHost.ts';
import { useApp } from '../../state/store.ts';
import { Button } from '../common/Button.tsx';

export function LobbyScreen(): ReactElement {
  const code = useApp((s) => s.snap.code);
  return (
    <main className="screen center" data-testid="lobby-screen">
      <h2>{UK.lobbyTitle}</h2>
      <p className="code" data-testid="room-code">{code}</p>
      <p>{UK.lobbyWaiting}</p>
      <TitleArt w={320} />
      <Button testId="btn-leave" onClick={leaveGame}>{UK.btnLeave}</Button>
    </main>
  );
}
