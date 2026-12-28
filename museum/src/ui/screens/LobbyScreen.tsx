// Seated, the second seat empty (docs/PLAN.md 4.2): the code in big digits and where the other phone has to go. WS-B owns
// this file.
import type { ReactElement } from 'react';
import { TitleArt } from '../../art/index.ts';
import { UK } from '../../content/uk.ts';
import { leaveGame } from '../../game/sessionHost.ts';
import { useViewport } from '../../platform/useViewport.ts';
import { useApp } from '../../state/store.ts';
import { Button } from '../common/Button.tsx';
import { Shell } from './Shell.tsx';

export function LobbyScreen(): ReactElement {
  const code = useApp((s) => s.snap.code);
  const { w } = useViewport();
  return (
    <Shell testId="lobby-screen" className="lobby" foot={<Button testId="btn-leave" onClick={leaveGame}>{UK.btnLeave}</Button>}>
      <h2>{UK.lobbyTitle}</h2>
      <div className="code-card">
        <span>{UK.codeLabel}</span>
        <p className="code" data-testid="room-code">{code}</p>
      </div>
      <p>{UK.lobbyWaiting}</p>
      <p className="address">{location.host}</p>
      <div className="waiting-dots" aria-hidden="true"><i /><i /><i /></div>
      <div className="art-frame"><TitleArt w={Math.min(w, 520) - 20} /></div>
    </Shell>
  );
}
