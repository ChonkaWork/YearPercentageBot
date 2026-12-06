// The final (docs/PLAN.md 3.4): three panes (answers, what I looked at, the notebook), the five shared questions, the lock.
import { useState, type ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';
import { Notebook } from '../game/Notebook';
import { PapersTab } from '../slots';

type Pane = 'answers' | 'papers' | 'notebook';
const PANES: { id: Pane; label: string }[] = [
  { id: 'answers', label: UK.finalPaneAnswers }, { id: 'papers', label: UK.finalPanePapers }, { id: 'notebook', label: UK.finalPaneNotebook },
];

export function FinalScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const [pane, setPane] = useState<Pane>('answers');
  const qs = v.questions ?? [];
  const partnerSeat = v.seat === 0 ? 1 : 0;
  const partner = snap.names[partnerSeat] ?? '';
  const mine = v.locked[v.seat];
  const complete = qs.length > 0 && qs.every((q) => v.answers[q.id] !== null && v.answers[q.id] !== undefined);
  const answered = qs.filter((q) => v.answers[q.id]).length;
  const status = !complete ? UK.lockNeedAll : mine ? UK.lockYou : v.locked[partnerSeat] && snap.mode !== 'solo' ? fmt(UK.lockPartner, { name: partner }) : ' ';
  return (
    <Frame testId="final-screen" className="final">
      <div className="panes" role="tablist">
        {PANES.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={pane === p.id} className={'pane' + (pane === p.id ? ' on' : '')} data-testid={`final-pane-${p.id}`} onClick={() => setPane(p.id)}>{p.label}</button>
        ))}
      </div>
      <div className="final-body">
        {pane === 'answers' ? (
          <>
            <header>
              <h1>{UK.finalHeader}</h1>
              <p className="muted">{UK.finalIntro}</p>
              <p className="progress" aria-hidden="true">{qs.map((q) => <i key={q.id} className={v.answers[q.id] ? 'on' : ''} />)}</p>
            </header>
            {qs.map((q, i) => (
              <section key={q.id} className="question card" data-testid={`question-${q.id}`} aria-labelledby={`q-${q.id}`}>
                <div className="q-top"><span className="qn">{fmt(UK.questionOf, { n: i + 1, total: qs.length })}</span><span className="qp">{fmt(UK.pointsLine, { n: q.points })}</span></div>
                <h2 id={`q-${q.id}`}>{q.text}</h2>
                <div className="opts" role="radiogroup" aria-labelledby={`q-${q.id}`}>
                  {q.options.map((o) => {
                    const on = v.answers[q.id] === o.id;
                    return (
                      <button key={o.id} type="button" role="radio" aria-checked={on} className={'opt' + (on ? ' on' : '')} data-testid={`option-${q.id}-${o.id}`} onClick={() => send({ t: 'answer', q: q.id, option: o.id })}>
                        <i className="radio" aria-hidden="true" /><span>{o.text}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </>
        ) : null}
        {pane === 'papers' ? <PapersTab v={v} /> : null}
        {pane === 'notebook' ? <Notebook v={v} inFinal /> : null}
      </div>
      {pane === 'answers' ? (
        <footer className="sticky-foot">
          <button type="button" className={'btn big ' + (mine ? '' : 'primary')} data-testid="btn-lock" aria-pressed={mine} disabled={!complete && !mine} onClick={() => send({ t: 'lock', on: !mine })}>{mine ? UK.btnUnlock : UK.btnLock}</button>
          <p className="status" data-testid="lock-status" role="status">{status}</p>
          <span className="sr-only" data-testid="answered-count">{answered}</span>
        </footer>
      ) : null}
    </Frame>
  );
}
