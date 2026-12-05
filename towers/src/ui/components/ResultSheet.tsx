// The result sheet over the final position (docs/PLAN.md 4.8). GameScreen mounts it once the last cue has played;
// «Глянути на гору» folds it into a 56 px strip.
import { useState, type ReactElement } from 'react';
import { fmt, NOUNS, plural, UK } from '../../content/uk.ts';
import { leaveGame, send } from '../../game/sessionHost.ts';
import type { Snapshot } from '../../shared/session.ts';
import type { GameView, Seat } from '../../shared/types.ts';

export function endLine(snap: Snapshot, v: GameView): string {
  const r = v.result;
  if (!r) return '';
  const winner = r.winner;
  const loser: Seat = winner === 0 ? 1 : 0;
  const wn = snap.names[winner] ?? '';
  const ln = snap.names[loser] ?? '';
  if (snap.mode === 'hotseat') {
    return r.reason === 'climb' ? fmt(UK.endClimb, { name: wn }) : r.reason === 'stuck' ? fmt(UK.endStuckOther, { loser: ln, name: wn }) : fmt(UK.endResignOther, { loser: ln, name: wn });
  }
  if (v.you === winner) {
    return r.reason === 'climb' ? UK.endClimbYou : r.reason === 'stuck' ? fmt(UK.endStuckYou, { loser: ln }) : fmt(UK.endResignYou, { loser: ln });
  }
  return r.reason === 'climb' ? fmt(UK.endClimb, { name: wn }) : r.reason === 'stuck' ? fmt(UK.endStuck, { name: wn }) : fmt(UK.endResign, { name: wn });
}

export function ResultSheet({ snap, v }: { snap: Snapshot; v: GameView }): ReactElement | null {
  const r = v.result;
  const [folded, setFolded] = useState(false);
  if (!r) return null;
  const hot = snap.mode === 'hotseat';
  const other: Seat = v.you === 0 ? 1 : 0;
  const mineAgain = v.again[v.you];
  const partnerAgain = v.again[other] && !mineAgain && !hot;
  const title = hot ? fmt(UK.resultWinner, { name: snap.names[r.winner] ?? '' }) : r.winner === v.you ? UK.resultWinYou : UK.resultLoseYou;
  const win = hot || r.winner === v.you;
  if (folded) {
    return (
      <section className={'result-sheet folded' + (win ? ' win' : '')} data-testid="result-sheet" data-folded="true" role="dialog" aria-label={title}>
        <button type="button" className="result-strip" data-testid="btn-show-result" onClick={() => setFolded(false)}><span>{title}</span><span className="strip-go" aria-hidden="true">▲</span></button>
      </section>
    );
  }
  return (
    <section className={'result-sheet' + (win ? ' win' : '')} data-testid="result-sheet" role="dialog" aria-label={title}>
      <h1 data-testid="result-title">{title}</h1>
      <p className="note result-line" data-testid="result-line">{endLine(snap, v)}</p>
      <p className="note soft" data-testid="result-stats">
        {fmt(UK.resultStats, { turns: plural(r.turns, NOUNS.turn), floors: plural(r.floors, NOUNS.floor), pumpkins: plural(r.pumpkins, NOUNS.pumpkin) })} · {fmt(UK.resultMinutes, { n: r.minutes })}
      </p>
      <button type="button" className="switch" role="switch" aria-checked={v.nextPowers} data-testid="switch-next-charms" onClick={() => send({ t: 'mode', powers: !v.nextPowers })}>
        <span className="track" aria-hidden="true" /><span>{UK.nextCharms}</span>
      </button>
      {partnerAgain ? <p className="note again-partner" data-testid="again-partner">{fmt(UK.againPartner, { name: snap.names[other] ?? '' })}</p> : null}
      <button type="button" className="btn primary big" data-testid="btn-again" disabled={mineAgain && !hot} onClick={() => send({ t: 'again', on: true })}>
        {mineAgain && !hot ? UK.btnAgainWait : UK.btnAgain}
      </button>
      <p className="note soft">{UK.againNote}</p>
      <div className="result-row">
        <button type="button" className="btn" data-testid="btn-show-board" onClick={() => setFolded(true)}>{UK.btnShowBoard}</button>
        <button type="button" className="btn" data-testid="btn-title" onClick={() => leaveGame()}>{UK.btnToTitle}</button>
      </div>
    </section>
  );
}
