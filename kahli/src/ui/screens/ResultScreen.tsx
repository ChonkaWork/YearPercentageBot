// STUB (step 0). WS-B replaces it with the result and the reveal (docs/PLAN.md 3.4, 12); keeps `btn-again` and `btn-title`.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { leaveGame, send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';

export function ResultScreen({ v }: { v: GameView }): ReactElement {
  const names = useApp((s) => s.snap.names);
  const mode = useApp((s) => s.snap.mode);
  const r = v.result!;
  const waiting = mode === 'online' && v.again[v.you];
  const partner = mode === 'online' && v.again[v.you === 0 ? 1 : 0] && !v.again[v.you];
  return (
    <Frame testId="result-screen">
      <h1 className="sec big">{r.winner === null ? UK.revealDraw : fmt(UK.revealWinner, { name: names[r.winner] ?? '' })}</h1>
      <p data-testid="result-scores">{r.scores[0].score} : {r.scores[1].score}</p>
      {partner ? <p className="note">{fmt(UK.againPartner, { name: names[v.you === 0 ? 1 : 0] ?? '' })}</p> : null}
      <button type="button" className="btn primary" data-testid="btn-again" disabled={waiting} onClick={() => send({ t: 'again', on: true })}>{waiting ? UK.btnAgainWait : UK.btnAgain}</button>
      <button type="button" className="btn" data-testid="btn-title" onClick={() => leaveGame()}>{UK.btnToTitle}</button>
    </Frame>
  );
}
