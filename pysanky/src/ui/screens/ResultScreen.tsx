// Bare Result (docs/PLAN.md 3.4): no staged reveal yet. WS-B replaces this file.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { leaveGame, send } from '../../game/sessionHost';
import type { GameView, Seat } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';

export function ResultScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const hot = snap.mode === 'hotseat';
  const r = v.result!;
  const names = snap.names;
  const other: Seat = v.you === 0 ? 1 : 0;
  const mineAgain = v.again[v.you];
  const partnerAgain = v.again[other] && !mineAgain;
  return (
    <Frame testId="result-screen" className="result">
      <h1 className="sec big" data-testid="winner-banner">{r.winner === null ? '' : fmt(UK.revealWinner, { name: names[r.winner] ?? '' })}</h1>
      {([0, 1] as Seat[]).map((s) => (
        <p key={s} className="note" data-testid={`total-${s}`}>{names[s]}: {r.scores[s].points}</p>
      ))}
      <p className="note">{fmt(UK.resultMinutes, { n: r.minutes })}</p>
      {partnerAgain ? <p className="note" data-testid="again-partner">{fmt(UK.againPartner, { name: names[other] ?? '' })}</p> : null}
      <button type="button" className="btn primary" data-testid="btn-again" disabled={mineAgain && !hot} onClick={() => send({ t: 'again', on: true })}>{mineAgain && !hot ? UK.btnAgainWait : UK.btnAgain}</button>
      <button type="button" className="btn" data-testid="btn-title" onClick={() => leaveGame()}>{UK.btnToTitle}</button>
    </Frame>
  );
}
