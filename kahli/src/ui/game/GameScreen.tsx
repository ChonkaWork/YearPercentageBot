// STUB (step 0): prints the view as text and lists `legal()` as buttons. WS-A replaces it with the table of docs/PLAN.md 3.3.
// Keeps `data-testid="game-screen"`, renders <TipLayer /> once and mounts <TilingOverlay /> (no props); `my-board` wraps my <BoardView>.
import type { ReactElement } from 'react';
import { RULES } from '../../content/rules';
import { UK } from '../../content/uk';
import { legalIntents } from '../../engine/engine';
import { send } from '../../game/sessionHost';
import type { GameView, Intent } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';
import { BoardView } from './BoardView';
import { TilingOverlay } from './TilingOverlay';
import { TipLayer } from './Tip';

const label = (i: Intent): string => (i.t === 'pick' ? `pick ${i.from} ${i.color} → ${i.to}` : i.t === 'place' ? `place ${i.row},${i.col}` : `again ${i.on}`);

export function GameScreen({ v }: { v: GameView }): ReactElement {
  const names = useApp((s) => s.snap.names);
  const open = useApp((s) => s.openShellSheet);
  const legal = legalIntents(RULES, v, v.you);
  const me = v.players[v.you];
  return (
    <Frame testId="game-screen" className="stub-game">
      <div data-testid="top-bar">
        {v.phase} · {UK.roundChip.replace('{n}', String(v.round))} · {v.yourTurn ? UK.turnYours : names[v.turn]} · <b data-testid="my-score">{me.score}</b> : {v.players[v.you === 0 ? 1 : 0].score}
      </div>
      <div data-testid="my-board"><BoardView board={me} free={v.free} cell={26} pitch={30} /></div>
      <div className="stub-legal" data-testid="legal">
        {legal.map((i, k) => <button key={k} type="button" className="btn" data-testid={`legal-${k}`} onClick={() => send(i)}>{label(i)}</button>)}
      </div>
      <button type="button" className="btn" data-testid="btn-help" onClick={() => open('howto')}>{UK.btnHelp}</button>
      <button type="button" className="btn" data-testid="btn-leave-stub" onClick={() => open('leave')}>{UK.btnLeave}</button>
      <pre className="placeholder-view">{JSON.stringify({ round: v.round, turn: v.turn, rooster: v.rooster, trays: v.trays, center: v.center, floor: me.floor }, null, 1)}</pre>
      <TipLayer />
      <TilingOverlay />
    </Frame>
  );
}
