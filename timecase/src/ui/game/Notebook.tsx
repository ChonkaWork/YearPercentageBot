// The shared notebook (docs/PLAN.md 3.3, Notebook tab): suspects, pins of both times, the hint ladder, the vote for the final.
// In the final (`inFinal`) the hint button and the vote are gone; pins and marks still work.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { onHintScroll, takeHintScroll } from '../../game/notebookNav';
import { send } from '../../game/sessionHost';
import type { GameView, Mark } from '../../shared/types';
import { useApp } from '../../state/store';
import { Confirm } from '../common/Confirm';
import { IconClose } from '../common/Icons';

const MARK_TEXT = [UK.markNone, UK.markSuspect, UK.markCleared] as const;

export function Notebook({ v, inFinal }: { v: GameView; inFinal?: boolean }): ReactElement {
  const snap = useApp((s) => s.snap);
  const [ask, setAsk] = useState(false);
  const hints = useRef<HTMLElement>(null);
  const partner = snap.names[v.seat === 0 ? 1 : 0] ?? '';
  const partnerSeat = v.seat === 0 ? 1 : 0;
  useEffect(() => {
    const go = (): void => { if (takeHintScroll()) hints.current?.scrollIntoView({ block: 'start', behavior: 'auto' }); };
    go();
    return onHintScroll(go);
  }, []);
  const own = v.finalVote[v.seat];
  const ladder = [0, 1, 2];
  return (
    <div className="notebook" data-testid="notebook">
      <header className="nb-head">
        <h2>{UK.notebookTitle}</h2>
        <p className="muted">{UK.notebookSub}</p>
      </header>

      <section className="nb-sec" aria-labelledby="nb-suspects">
        <h3 id="nb-suspects">{UK.suspectsTitle}</h3>
        {v.suspects.map((s) => (
          <button key={s.id} type="button" className={`suspect mark-${s.mark}`} data-testid={`suspect-${s.id}`} data-mark={s.mark}
            onClick={() => send({ t: 'mark', suspect: s.id, mark: ((s.mark + 1) % 3) as Mark })}>
            <span className="suspect-top"><b className="suspect-name">{s.name}</b><span className="mark-badge" data-testid={`mark-${s.id}`}>{MARK_TEXT[s.mark]}</span></span>
            <span className="suspect-blurb">{s.blurb}</span>
          </button>
        ))}
      </section>

      <section className="nb-sec" aria-labelledby="nb-pins">
        <h3 id="nb-pins">{UK.pinsTitle}</h3>
        {v.pins.length === 0 ? <p className="muted" data-testid="pins-empty">{UK.pinsEmpty}</p> : null}
        <ul className="pins">
          {v.pins.map((p) => (
            <li key={p.id} className="pin" data-testid={`pin-${p.id}`} data-side={p.side}>
              <span className="pin-side">{v.sides[p.side].name}</span>
              <span className="pin-text">{p.text}</span>
              {p.mine ? (
                <button type="button" className="icon-btn" data-testid={`unpin-${p.id}`} aria-label={UK.btnUnpin} onClick={() => send({ t: 'pin', node: p.id, on: false })}><IconClose /></button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="nb-sec" aria-labelledby="nb-hints" ref={hints} data-testid="notebook-hints">
        <h3 id="nb-hints">{UK.hintsTitle}</h3>
        {v.hints.length === 0 ? <p className="muted">{UK.hintsEmpty}</p> : null}
        <ol className="hints">
          {v.hints.map((h, i) => (
            <li key={i} className={`hint lvl-${h.level}`} data-testid={`hint-${i}`}>
              <span className="rungs" aria-hidden="true">{ladder.map((r) => <i key={r} className={r < h.level ? 'on' : ''} />)}</span>
              <span className="hint-body"><b>{UK.hintLevel[h.level - 1]}</b><span>{h.text}</span></span>
            </li>
          ))}
        </ol>
        {inFinal ? null : v.hintNext ? (
          <button type="button" className="btn hint-btn" data-testid="btn-hint" onClick={() => setAsk(true)}>{fmt(UK.btnHint, { n: v.hintNext.cost })}</button>
        ) : <p className="muted" data-testid="hint-none">{UK.hintNone}</p>}
        <p className="muted penalties" data-testid="penalties">{fmt(UK.penaltiesLine, { hints: v.penalties.hints, wrong: v.penalties.wrong, lab: v.penalties.lab })}</p>
      </section>

      {inFinal ? null : (
        <section className="nb-sec final-sec" aria-labelledby="nb-final">
          <h3 id="nb-final">{UK.finalTitle}</h3>
          <p className="muted">{UK.finalTeaser}</p>
          <p className="muted">{UK.finalVoteWarn}</p>
          <button type="button" className={'btn' + (own ? '' : ' primary')} data-testid="btn-final" aria-pressed={own} onClick={() => send({ t: 'final', on: !own })}>{own ? UK.btnFinalUnvote : UK.btnFinalVote}</button>
          {own ? <p className="status" data-testid="final-status">{UK.finalVoteYou}</p> : v.finalVote[partnerSeat] ? <p className="status" data-testid="final-status">{fmt(UK.finalVotePartner, { name: partner })}</p> : null}
        </section>
      )}

      {ask && v.hintNext ? (
        <Confirm testId="hint-confirm" title={UK.hintsTitle} text={fmt(UK.hintConfirm, { n: v.hintNext.cost })} onYes={() => { setAsk(false); send({ t: 'hint' }); }} onNo={() => setAsk(false)} />
      ) : null}
    </div>
  );
}
