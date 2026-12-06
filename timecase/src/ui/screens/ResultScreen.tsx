// STUB (step 0). WS-A replaces it (docs/PLAN.md 3.4): stars, title, score line, the epilogue, the answers, penalties, what was missed, `btn-again`, `btn-to-title`.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { leaveGame, send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { Frame } from '../common/Frame';

export function ResultScreen({ v }: { v: GameView }): ReactElement {
  const r = v.result!;
  const mine = v.again[v.seat];
  return (
    <Frame testId="result-screen">
      <h1>{UK.resultHeader}</h1>
      <p data-testid="result-stars">{'★'.repeat(r.stars)}{'☆'.repeat(3 - r.stars)} {r.title}</p>
      <p data-testid="result-score">{fmt(UK.scoreLine, { score: r.score })}</p>
      <p>{fmt(UK.minutesLine, { n: r.minutes })}</p>
      <h2>{r.epilogue.title}</h2>
      {r.epilogue.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      <pre className="placeholder-view" data-testid="result-view">{JSON.stringify({ lines: r.lines, penalties: [r.hintPenalty, r.wrongPenalty, r.labPenalty], missed: r.missed }, null, 1)}</pre>
      <button type="button" className="btn primary" data-testid="btn-again" onClick={() => send({ t: 'again', on: !mine })}>{UK.btnAgain}</button>
      <button type="button" className="btn" data-testid="btn-to-title" onClick={() => leaveGame()}>{UK.btnToTitle}</button>
    </Frame>
  );
}
