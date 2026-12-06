// STUB (step 0). WS-A replaces it (docs/PLAN.md 3.3, Notebook tab): suspects, pins, hints, the final vote.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { send } from '../../game/sessionHost';
import type { GameView, Mark } from '../../shared/types';

export function Notebook({ v }: { v: GameView }): ReactElement {
  const own = v.finalVote[v.seat];
  return (
    <div data-testid="notebook">
      <h2>{UK.notebookTitle}</h2>
      {v.suspects.map((s) => (
        <button key={s.id} type="button" className="btn" data-testid={`suspect-${s.id}`} onClick={() => send({ t: 'mark', suspect: s.id, mark: ((s.mark + 1) % 3) as Mark })}>
          {s.name} ({s.mark})
        </button>
      ))}
      <h3>{UK.pinsTitle}</h3>
      {v.pins.map((p) => <p key={p.id} data-testid={`pin-${p.id}`}>({p.side}) {p.text}</p>)}
      <h3>{UK.hintsTitle}</h3>
      {v.hints.map((h, i) => <p key={i}>{UK.hintLevel[h.level - 1]}: {h.text}</p>)}
      {v.hintNext ? <button type="button" className="btn" data-testid="btn-hint" onClick={() => send({ t: 'hint' })}>{fmt(UK.btnHint, { n: v.hintNext.cost })}</button> : <p>{UK.hintNone}</p>}
      <p className="note">{fmt(UK.penaltiesLine, { hints: v.penalties.hints, wrong: v.penalties.wrong, lab: v.penalties.lab })}</p>
      <button type="button" className="btn primary" data-testid="btn-final" onClick={() => send({ t: 'final', on: !own })}>{own ? UK.btnFinalUnvote : UK.btnFinalVote}</button>
    </div>
  );
}
