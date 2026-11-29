// Shared notebook: suspects with marks, pinned facts of both roles, hints.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { send } from '../../game/sessionHost';
import type { GameView, Mark } from '../../shared/types';
import { Confirm } from './Confirm';
import { IconClose, IconPin } from './Icons';

const MARK_TEXT: Record<Mark, string> = { 0: UK.markNone, 1: UK.markSuspect, 2: UK.markClear };
const LEVEL_TEXT = { 1: UK.hintLevel1, 2: UK.hintLevel2, 3: UK.hintLevel3 } as const;

export function Notebook({ view }: { view: GameView }): ReactElement {
  const [ask, setAsk] = useState(false);
  const canHint = view.phase === 'play';
  return (
    <>
      <div>
        <h2 className="sec-title" style={{ fontSize: 32 }}>{UK.notebookTitle}</h2>
        <p className="muted">{UK.notebookSub}</p>
      </div>

      <div className="sec">
        <h3 className="sec-title">{UK.suspectsTitle}</h3>
        {view.suspects.map((s) => (
          <button type="button" key={s.id} className={`row sus m${s.mark}`} data-testid={`suspect-${s.id}`} data-mark={s.mark}
            aria-label={fmt(UK.markAria, { name: s.name, mark: MARK_TEXT[s.mark] })}
            onClick={() => send({ t: 'mark', suspect: s.id, mark: ((s.mark + 1) % 3) as Mark })}>
            <span className="top"><span className="nm">{s.name}</span><span className="chip">{MARK_TEXT[s.mark]}</span></span>
            <span className="bl">{s.blurb}</span>
          </button>
        ))}
      </div>

      <div className="sec">
        <h3 className="sec-title">{UK.pinsTitle}</h3>
        {view.pins.length === 0 ? <div className="empty">{UK.pinsEmpty}</div> : (
          <div className="pins" data-testid="pins">
            {view.pins.map((p) => (
              <div key={p.id} className={`pin role-${p.role}`} data-testid={`pin-${p.id}`}>
                <div className="grow">
                  <span className="who">{p.role === 'scout' ? UK.pinFromScout : UK.pinFromScribe}</span>
                  {p.text}
                </div>
                {p.mine ? (
                  <button type="button" className="iconbtn" data-testid={`unpin-${p.id}`} aria-label={UK.btnUnpin} onClick={() => send({ t: 'pin', node: p.id, on: false })}><IconClose /></button>
                ) : <span style={{ width: 8 }}><IconPin /></span>}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="sec">
        <h3 className="sec-title">{UK.hintsTitle}</h3>
        {view.hints.map((h, i) => (
          <div className="hintbox" key={i} data-testid="hint-item"><b>{LEVEL_TEXT[h.level]}</b>{h.text}</div>
        ))}
        {canHint ? (view.hintNext
          ? <button type="button" className="btn quiet" data-testid="btn-hint" onClick={() => setAsk(true)}>{fmt(UK.btnHint, { cost: view.hintNext.cost })}</button>
          : <p className="muted">{UK.hintNone}</p>) : null}
      </div>
      {ask && view.hintNext ? (
        <Confirm text={fmt(UK.hintConfirm, { cost: view.hintNext.cost })} onNo={() => setAsk(false)}
          onYes={() => { setAsk(false); send({ t: 'hint' }); }} />
      ) : null}
    </>
  );
}
