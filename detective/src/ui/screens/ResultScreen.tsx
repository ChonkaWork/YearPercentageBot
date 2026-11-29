import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { leaveGame, partnerName, send } from '../../game/sessionHost';
import type { GameView, Role } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from '../components/Frame';
import { IconCheck, IconClose } from '../components/Icons';
import { Stars } from '../components/Stars';

export function ResultScreen({ v }: { v: GameView }): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const r = v.result;
  if (!r) return null;
  const me = v.seat;
  const other = me === 0 ? 1 : 0;
  const againMine = v.again[me];
  const pName = partnerName(snap);
  const missed = (['scout', 'scribe'] as Role[]).map((role) => ({ role, items: r.missed.filter((m) => m.role === role) })).filter((g) => g.items.length > 0);
  return (
    <Frame testId="result-screen"
      foot={(
        <div className="frame-foot">
          <button type="button" className={`btn ${againMine ? 'quiet' : 'primary'}`} data-testid="btn-again" aria-pressed={againMine}
            onClick={() => send({ t: 'again', on: !againMine })}>{UK.btnAgain}</button>
          <p className="status-line">
            {againMine ? UK.againYou : v.again[other] && snap.link !== 'local' ? fmt(UK.againPartner, { name: pName }) : ' '}
          </p>
          <button type="button" className="btn quiet" data-testid="btn-to-title" style={{ minHeight: 44, fontSize: 20 }} onClick={leaveGame}>{UK.btnToTitle}</button>
        </div>
      )}>
      <div className="rtop">
        <p className="sec-title" style={{ fontSize: 24 }}>{UK.resultTitle}</p>
        <Stars n={r.stars} />
        <h1 data-testid="result-title">{r.title}</h1>
        <div className="score" data-testid="result-score">{fmt(UK.scoreLine, { score: r.score })}</div>
        <p className="muted">{fmt(UK.minutesLine, { min: r.minutes })}</p>
      </div>

      <div className="card read epi" data-testid="epilogue">
        <h3>{r.epilogue.title}</h3>
        {r.epilogue.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      </div>

      <div className="card" data-testid="answers">
        <h3 className="sec-title" style={{ color: 'var(--ink)', marginBottom: 10 }}>{UK.answersTitle}</h3>
        {r.lines.map((l) => (
          <div className="ans" key={l.q} data-testid={`ans-${l.q}`} data-ok={l.ok ? '1' : '0'}>
            <div className="qt">{v.questions?.find((q) => q.id === l.q)?.text ?? ''}</div>
            <div className="l">{UK.answerYours} {l.chosenText}</div>
            {l.ok ? null : <div className="l">{UK.answerRight} <b style={{ color: 'var(--ink)' }}>{l.correctText}</b></div>}
            <div className={`verdict ${l.ok ? 'ok' : 'miss'}`}>
              {l.ok ? <IconCheck /> : <IconClose />}{l.ok ? UK.answerOk : UK.answerMiss}
              <span className="pts">{fmt(UK.pointsLine, { n: l.points })}</span>
            </div>
            <div className="ex">{l.explain}</div>
          </div>
        ))}
      </div>

      <div>
        {r.dawnBonus > 0 ? <div className="tally pos"><span>{UK.bonusDawn}</span><b>+{r.dawnBonus}</b></div> : null}
        {r.hintPenalty > 0 ? <div className="tally neg"><span>{UK.penaltyHints}</span><b>−{r.hintPenalty}</b></div> : null}
        {r.overtimePenalty > 0 ? <div className="tally neg"><span>{UK.penaltyOvertime}</span><b>−{r.overtimePenalty}</b></div> : null}
      </div>

      <div className="sec missed" data-testid="missed">
        <h3 className="sec-title">{UK.missedTitle}</h3>
        {missed.length === 0 ? <p className="muted">{UK.missedNone}</p> : missed.map((g) => (
          <div key={g.role}>
            <div className="missed-role">{v.roles[g.role].name}</div>
            <ul>{g.items.map((m, i) => <li key={i}><b>{m.title}.</b> {m.pin}</li>)}</ul>
          </div>
        ))}
      </div>
    </Frame>
  );
}
