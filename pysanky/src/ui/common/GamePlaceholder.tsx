// A stand-in for the table until WS-A's `src/ui/game/GameScreen` lands. The integrator swaps ONE import line in App.tsx.
// It prints the view as text under the test id `game-screen`, so the shell, the hub and the e2e helpers can run a whole game.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from './Frame';

export function GameScreen({ v }: { v: GameView }): ReactElement {
  const names = useApp((s) => s.snap.names);
  const openShellSheet = useApp((s) => s.openShellSheet);
  const chip = v.pending > 0 && v.yourTurn ? UK.turnDiscard : v.yourTurn ? UK.turnYours : fmt(UK.turnTheirs, { name: names[v.turn] ?? '' });
  return (
    <Frame testId="game-screen" className="game-placeholder">
      <p className="sec" data-testid="turn-chip">{chip}</p>
      <p className="note" data-testid="scores">{names[0]} {v.players[0].points} : {v.players[1].points} {names[1]} / {v.target}</p>
      <pre className="placeholder-view" data-testid="view-text">{JSON.stringify(v, null, 1)}</pre>
      <button type="button" className="btn btn-ghost" data-testid="btn-leave" onClick={() => openShellSheet('leave')}>{UK.btnLeave}</button>
    </Frame>
  );
}
