// STUB (step 0). WS-A replaces it (docs/PLAN.md 3.4): three panes (`final-pane-answers`, `final-pane-papers`, `final-pane-notebook`),
// the questions with shared radio options, the sticky `btn-lock`.
import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import { send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { Frame } from '../common/Frame';

export function FinalScreen({ v }: { v: GameView }): ReactElement {
  const mine = v.locked[v.seat];
  const complete = (v.questions ?? []).every((q) => v.answers[q.id] !== null);
  return (
    <Frame testId="final-screen">
      <h1>{UK.finalHeader}</h1>
      <p>{UK.finalIntro}</p>
      {(v.questions ?? []).map((q, i) => (
        <fieldset key={q.id} data-testid={`question-${q.id}`}>
          <legend>{i + 1}/{v.questions!.length} {q.text} ({q.points})</legend>
          {q.options.map((o) => (
            <button key={o.id} type="button" className={'btn' + (v.answers[q.id] === o.id ? ' primary' : '')} data-testid={`option-${q.id}-${o.id}`} aria-pressed={v.answers[q.id] === o.id} onClick={() => send({ t: 'answer', q: q.id, option: o.id })}>{o.text}</button>
          ))}
        </fieldset>
      ))}
      <button type="button" className="btn primary" data-testid="btn-lock" disabled={!complete && !mine} onClick={() => send({ t: 'lock', on: !mine })}>{mine ? UK.btnUnlock : UK.btnLock}</button>
      {!complete ? <p className="note">{UK.lockNeedAll}</p> : null}
      <pre className="placeholder-view" data-testid="final-view">{JSON.stringify({ pins: v.pins, opened: v.opened.map((n) => n.title), locked: v.locked }, null, 1)}</pre>
    </Frame>
  );
}
