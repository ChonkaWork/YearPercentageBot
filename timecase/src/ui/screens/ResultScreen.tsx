// The result (docs/PLAN.md 3.4): stars, the title, the score, the epilogue, the answers with the truth, the penalties, what was missed.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { leaveGame, send } from '../../game/sessionHost';
import type { GameView, Side } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';

export function ResultScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const r = v.result!;
  const mine = v.again[v.seat];
  const partnerSeat = v.seat === 0 ? 1 : 0;
  const partner = snap.names[partnerSeat] ?? '';
  const sides: Side[] = ['past', 'present'];
  const penalties: [string, number][] = [[UK.penaltyHints, r.hintPenalty], [UK.penaltyWrong, r.wrongPenalty], [UK.penaltyLab, r.labPenalty]];
  return (
    <Frame testId="result-screen" className="result">
      <header className="result-head">
        <p className="eyebrow">{UK.resultHeader}</p>
        <p className="stars" data-testid="result-stars" aria-label={`${r.stars} / 3`}>
          {[0, 1, 2].map((i) => <span key={i} className={'star' + (i < r.stars ? ' on' : '')} style={{ animationDelay: `${0.25 + i * 0.35}s` }}>{i < r.stars ? '★' : '☆'}</span>)}
        </p>
        <h1 data-testid="result-title">{r.title}</h1>
        <p className="score" data-testid="result-score">{fmt(UK.scoreLine, { score: r.score })}</p>
        <p className="muted">{fmt(UK.minutesLine, { n: r.minutes })}</p>
      </header>

      <article className="paper epilogue" data-testid="epilogue">
        <h2>{r.epilogue.title}</h2>
        {r.epilogue.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      </article>

      <section className="res-sec" data-testid="result-answers">
        <h2>{UK.answersTitle}</h2>
        {r.lines.map((l) => (
          <div key={l.q} className={'ans card ' + (l.ok ? 'ok' : 'miss')} data-testid={`line-${l.q}`}>
            <div className="ans-top"><b>{l.text}</b><span className="verdict">{l.ok ? UK.answerOk : UK.answerMiss}<em>{fmt(UK.pointsLine, { n: l.points })}</em></span></div>
            <p>{fmt(UK.answerYours, { text: l.chosenText })}</p>
            {l.ok ? null : <p className="truth">{fmt(UK.answerRight, { text: l.correctText })}</p>}
            <p className="muted">{l.explain}</p>
          </div>
        ))}
        <ul className="penalties-list">
          {penalties.map(([label, n]) => <li key={label}><span>{label}</span><b>{n === 0 ? '0' : `−${n}`}</b></li>)}
        </ul>
      </section>

      <section className="res-sec" data-testid="result-missed">
        <h2>{UK.missedTitle}</h2>
        {r.missed.length === 0 ? <p className="muted">{UK.missedNone}</p> : sides.map((s) => {
          const list = r.missed.filter((m) => m.side === s);
          return list.length === 0 ? null : (
            <div key={s} className="missed-side" data-side={s}>
              <h3>{v.sides[s].name}</h3>
              <ul>{list.map((m, i) => <li key={i}><b>{m.title}</b><span>{m.pin}</span></li>)}</ul>
            </div>
          );
        })}
      </section>

      <footer className="sticky-foot">
        <button type="button" className={'btn big ' + (mine ? '' : 'primary')} data-testid="btn-again" aria-pressed={mine} onClick={() => send({ t: 'again', on: !mine })}>{UK.btnAgain}</button>
        <p className="status" role="status" data-testid="again-status">{mine ? UK.againYou : v.again[partnerSeat] && snap.mode !== 'solo' ? fmt(UK.againPartner, { name: partner }) : ' '}</p>
      </footer>
      <button type="button" className="btn" data-testid="btn-to-title" onClick={() => leaveGame()}>{UK.btnToTitle}</button>
    </Frame>
  );
}
