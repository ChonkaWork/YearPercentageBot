import { useState } from 'react';
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { partnerName, send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from '../components/Frame';
import { NodeList } from '../components/NodeList';
import { NodeSheet } from '../components/NodeSheet';
import { Notebook } from '../components/Notebook';

type Pane = 'answers' | 'cards' | 'notebook';

export function FinalScreen({ v }: { v: GameView }): ReactElement {
  const [pane, setPane] = useState<Pane>('answers');
  const snap = useApp((s) => s.snap);
  const setSheet = useApp((s) => s.openSheet);
  const me = v.seat;
  const other = me === 0 ? 1 : 0;
  const qs = v.questions ?? [];
  const all = qs.length > 0 && qs.every((q) => v.answers[q.id]);
  const locked = v.locked[me];
  const pName = partnerName(snap);
  const choose = (p: Pane): void => { setSheet(null); setPane(p); };
  return (
    <Frame testId="final-screen" noScroll
      head={(
        <div className="frame-head">
          <div className="seg" role="tablist">
            {([['answers', UK.finalTitle], ['cards', UK.btnMyCards], ['notebook', UK.tabNotebook]] as [Pane, string][]).map(([id, label]) => (
              <button type="button" key={id} role="tab" aria-selected={pane === id} data-testid={`final-pane-${id}`} onClick={() => choose(id)}>{label}</button>
            ))}
          </div>
        </div>
      )}
      foot={pane === 'answers' ? (
        <div className="frame-foot">
          <button type="button" className={`btn ${locked ? 'quiet' : 'primary'}`} data-testid="btn-lock" aria-pressed={locked} disabled={!all && !locked}
            onClick={() => send({ t: 'lock', on: !locked })}>{locked ? UK.btnUnlock : UK.btnLock}</button>
          <p className="status-line" data-testid="lock-status">
            {!all ? UK.lockNeedAll : locked ? UK.lockYou : v.locked[other] && snap.link !== 'local' ? fmt(UK.lockPartner, { name: pName }) : ' '}
          </p>
        </div>
      ) : undefined}>
      <div className={`frame-scroll role-${v.role}`}>
        {pane === 'answers' ? (
          <>
            <div>
              <h2 className="sec-title" style={{ fontSize: 32 }}>{UK.finalTitle}</h2>
              <p className="muted">{UK.finalSub}</p>
            </div>
            {qs.map((q, i) => (
              <div className="card q" key={q.id} data-testid={`question-${q.id}`}>
                <span className="qn">{fmt(UK.questionOf, { n: i + 1, total: qs.length })}</span>
                <h3>{q.text}</h3>
                <div className="opts" role="radiogroup" aria-label={q.text}>
                  {q.options.map((o) => (
                    <button type="button" key={o.id} className="opt" role="radio" aria-checked={v.answers[q.id] === o.id} data-testid={`answer-${q.id}-${o.id}`}
                      onClick={() => send({ t: 'answer', q: q.id, option: o.id })}>
                      <span className="radio" />{o.text}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </>
        ) : null}
        {pane === 'cards' ? (
          <>
            <h2 className="sec-title" style={{ fontSize: 32 }}>{UK.btnMyCards}</h2>
            <NodeList view={v} active={false} />
          </>
        ) : null}
        {pane === 'notebook' ? <Notebook view={v} /> : null}
      </div>
      <NodeSheet view={v} />
    </Frame>
  );
}
