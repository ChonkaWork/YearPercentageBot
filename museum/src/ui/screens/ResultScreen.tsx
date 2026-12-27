// The end of a night, from `view.last` (docs/PLAN.md 4.8). Bare in step 0; WS-B owns this file.
import type { ReactElement } from 'react';
import { ResultArt } from '../../art/index.ts';
import { HALL_UK, UK, fmt, resultStats } from '../../content/uk.ts';
import { leaveGame, send } from '../../game/sessionHost.ts';
import { useApp } from '../../state/store.ts';
import { Button } from '../common/Button.tsx';

export function ResultScreen(): ReactElement | null {
  const v = useApp((s) => s.snap.view);
  const last = v?.last;
  if (!v || !last) return null;
  const again = (): void => {
    useApp.getState().setSeenResult(last.game);
    if (v.phase === 'won' || v.phase === 'lost') send({ t: 'again' });   // the partner may have gone on already
  };
  return (
    <main className="screen center" data-testid="result-screen">
      <ResultArt won={last.won} hall={last.lostHall} w={320} />
      <h2 data-testid="result-title">{last.won ? UK.wonTitle : UK.lostTitle}</h2>
      {last.won ? (
        <>
          <p>{UK.wonSub[last.stars]}</p>
          <p data-testid="stars">{'★'.repeat(last.stars)} {UK.starsText[last.stars]}</p>
        </>
      ) : <p>{fmt(UK.lostSub, { hall: last.lostHall ? HALL_UK[last.lostHall].name : '', n: last.limit })}</p>}
      <p>{resultStats(last)}</p>
      <Button kind="primary" testId="btn-again" onClick={again}>{!last.won ? UK.btnAgainLost : last.night === 6 ? UK.btnAgainLast : UK.btnAgainWon}</Button>
      <Button testId="btn-to-title" onClick={leaveGame}>{UK.btnToTitle}</Button>
    </main>
  );
}
