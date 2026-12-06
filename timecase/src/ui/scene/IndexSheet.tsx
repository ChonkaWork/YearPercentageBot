// The card index of the museum (docs/PLAN.md 3.6): a number pad, the numbers already tried, and what the cards gave.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { Keypad } from '../common/Keypad';
import { Sheet } from '../common/Sheet';
import { entriesAt } from './spots';

export function IndexSheet({ v, onClose }: { v: GameView; onClose: () => void }): ReactElement {
  const idx = v.index;
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  const [shake, setShake] = useState(0);
  const note = useApp((s) => s.snap.lastNote);
  const showNode = useApp((s) => s.showNode);
  const handled = useRef(note?.n ?? 0);
  const before = useRef(v.penalties.wrong);
  const cards = entriesAt(v, 'index');

  useEffect(() => {
    if (!note || note.n <= handled.current) return;
    handled.current = note.n;
    if (note.note.k === 'code_wrong') {
      setWrong(note.note.text); setSettled(false);
      setShake((s) => s + 1); setCode('');
    } else if (note.note.k === 'code_found') {
      setWrong(null); setCode('');
      showNode(note.note.node);
    }
  }, [note, showNode]);

  // the note comes a moment before the state with the new penalty: say «free» only once the state has had its turn
  useEffect(() => {
    if (wrong === null) return;
    const t = window.setTimeout(() => setSettled(true), 250);
    return () => window.clearTimeout(t);
  }, [wrong]);
  const paid = v.penalties.wrong - before.current;

  const submit = (): void => {
    if (!idx || code.length !== idx.digits) return;
    before.current = v.penalties.wrong;
    setWrong(null);
    send({ t: 'index', code });
  };

  return (
    <Sheet testId="index-sheet" title={UK.indexTitle} onClose={onClose}>
      {!idx ? <p className="note" data-testid="spot-empty">{UK.spotEmpty}</p> : (
        <div className="index-body">
          <p className="index-prompt" data-testid="index-prompt">{idx.prompt}</p>
          <p className="index-ask">{UK.indexAsk}</p>
          <div className={'index-pad' + (shake ? ' shake' : '')} key={shake} data-testid="index-pad">
            <Keypad value={code} digits={idx.digits} onChange={(c) => { setCode(c); setWrong(null); }} onSubmit={submit} />
          </div>
          {wrong ? (
            <p className="index-wrong err" data-testid="index-wrong">{wrong} {paid > 0 ? fmt(UK.indexWrongCost, { n: paid }) : settled ? UK.wrongFree : ''}</p>
          ) : null}
          {idx.tried.length > 0 ? <p className="note" data-testid="index-tried">{fmt(UK.indexTried, { list: idx.tried.join(', ') })}</p> : null}
          <p className="note">{UK.indexAskPartner}</p>
          {cards.length > 0 ? (
            <section className="spot-extra" data-testid="index-found">
              <h3>{UK.indexFound}</h3>
              <ul className="spot-list">
                {cards.map((e) => (
                  <li key={e.id}>
                    <button type="button" className={'row-btn' + (e.opened ? '' : ' fresh')} data-testid={`node-${e.id}`} onClick={() => showNode(e.id)}>
                      <span className="row-title">{e.title}</span><span className="row-act">{e.opened ? UK.btnReread : e.kind === 'doc' ? UK.btnRead : UK.btnLook}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </Sheet>
  );
}
