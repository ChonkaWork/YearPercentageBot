// The end of the game (docs/PLAN.md 4.5): the staged reveal, then the table. Keeps `btn-again` and `btn-title`.
import { useEffect, useState, type ReactElement } from 'react';
import { ResultFire } from '../../art/theme';
import { taskOf } from '../../content/cards';
import { fmt, taskName, UK } from '../../content/theme/uk';
import { installReveal, markRevealed, revealDue, revealKey } from '../../game/revealControl';
import { leaveGame, send } from '../../game/sessionHost';
import type { Seat } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';
import { Reveal } from './Reveal';
import { TopBorder } from './shellParts';

installReveal();

export function ResultScreen(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const revealed = useApp((s) => s.revealed);
  const v = snap.view;
  const key = revealKey(snap.code, v?.game ?? 0);
  // decided once, when the screen first opens: a reload after the reveal goes straight to the table
  const [due] = useState(() => v !== null && revealDue(snap.code, v.game));
  // what was still to be said about the game is stale now
  useEffect(() => { useApp.setState({ toasts: [] }); }, []);
  const r = v?.result;
  if (!v || !r) return null;
  if (due && revealed !== key) {
    return <Frame testId="result-screen" className="result-reveal"><Reveal v={v} onDone={() => markRevealed(snap.code, v.game)} /></Frame>;
  }

  const names = [snap.names[0] ?? '', snap.names[1] ?? ''] as const;
  const hot = snap.mode === 'hotseat';
  const online = snap.mode === 'online';
  const partner: Seat = v.you === 0 ? 1 : 0;
  const order: [Seat, Seat] = hot ? [0, 1] : [v.you, partner];
  const voted = online && v.again[v.you];
  const mine = !hot && r.winner === v.you;
  const tasks = r.scores[0].tasks.length + r.scores[1].tasks.length;

  return (
    <Frame testId="result-screen" className="result">
      <TopBorder />
      <div className="res-fires" aria-hidden="true">
        {order.map((s) => <span key={s}><ResultFire big={r.winner === s} size={72} /></span>)}
      </div>
      <h1 data-testid="result-headline">{mine ? UK.revealWinnerYou : fmt(UK.revealWinner, { name: names[r.winner] })}</h1>
      {!hot && !mine ? <p className="note res-loser">{UK.revealLoserYou}</p> : null}
      <div className="res-cols">
        {order.map((s) => (
          <section key={s} className={'res-col' + (r.winner === s ? ' win' : '')} data-testid={`result-col-${s}`}>
            <p className="res-name">{names[s]}</p>
            <p className="res-title">{UK.titles[r.titles[s]]}</p>
            <p className="res-score" data-testid={`result-score-${s}`}>{r.scores[s].score}</p>
            <ul className="res-jobs" aria-label={UK.resultRowTasks}>
              {r.scores[s].tasks.map((t) => <li key={t}><span>{taskName(t)}</span><b>{taskOf(t).points}</b></li>)}
            </ul>
          </section>
        ))}
      </div>
      <div className={'res-people' + (r.decidedBy === 'points' ? '' : ' decided')} data-testid="result-people">
        <p>{UK.resultRowPeople}<b>{r.scores[order[0]].people} : {r.scores[order[1]].people}</b></p>
        {r.decidedBy === 'people' ? <p className="note">{UK.revealTiePeople}</p> : null}
        {r.decidedBy === 'second' ? <p className="note">{UK.revealTieSecond}</p> : null}
      </div>
      <p className="res-stats">{fmt(UK.resultStats, { turns: r.turns, tasks })}<br />{fmt(UK.resultMinutes, { n: r.minutes })}</p>
      {online && v.again[partner] && !voted ? <p className="note res-again">{fmt(UK.againPartner, { name: names[partner] })} {UK.againNote}</p> : null}
      <div className="res-buttons">
        <button type="button" className="btn primary" data-testid="btn-again" disabled={voted} onClick={() => send({ t: 'again', on: true })}>{voted ? UK.btnAgainWait : UK.btnAgain}</button>
        <button type="button" className="btn" data-testid="btn-title" onClick={leaveGame}>{UK.btnToTitle}</button>
      </div>
    </Frame>
  );
}
