// The bare result of step 0 (PLAN 4.5), without the reveal. WS-B replaces it.
import type { ReactElement } from 'react';
import { fmt, taskName, UK } from '../../content/theme/uk';
import { leaveGame, send } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';

export function ResultScreen(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const v = snap.view;
  const r = v?.result;
  if (!v || !r) return null;
  const names = [snap.names[0] ?? '', snap.names[1] ?? ''] as const;
  const online = snap.mode === 'online';
  const voted = online && v.again[v.you];
  const partner = v.you === 0 ? 1 : 0;
  return (
    <Frame testId="result-screen" className="stub-center">
      <h1 data-testid="result-headline">{snap.mode !== 'hotseat' && r.winner === v.you ? UK.revealWinnerYou : fmt(UK.revealWinner, { name: names[r.winner] })}</h1>
      {([0, 1] as const).map((s) => (
        <section key={s}>
          <p>{names[s]}: {UK.titles[r.titles[s]]}</p>
          <p className="stub-code" data-testid={`result-score-${s}`}>{r.scores[s].score}</p>
          <p className="note">{r.scores[s].tasks.map(taskName).join(', ')}</p>
          <p className="note">{UK.resultRowPeople}: {r.scores[s].people}</p>
        </section>
      ))}
      {online && v.again[partner] && !voted ? <p className="note">{fmt(UK.againPartner, { name: names[partner] })} {UK.againNote}</p> : null}
      <button type="button" className="btn primary" data-testid="btn-again" disabled={voted} onClick={() => send({ t: 'again', on: true })}>{voted ? UK.btnAgainWait : UK.btnAgain}</button>
      <button type="button" className="btn" data-testid="btn-title" onClick={leaveGame}>{UK.btnToTitle}</button>
    </Frame>
  );
}
