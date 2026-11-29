// Bottom sheet: an available node (open button, or a lock with keypad / options), or, once opened, its card.
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { costText, marksToMin } from '../../game/format';
import { send } from '../../game/sessionHost';
import type { GameView, NodeCard, OpenCard } from '../../shared/types';
import { useApp } from '../../state/store';
import { IconClose, IconPin } from './Icons';
import { Keypad } from './Keypad';

function Shell({ title, place, role, shake, children, foot, onClose }: {
  title: string; place: string; role: string; shake?: boolean; children: ReactElement | ReactElement[]; foot?: ReactElement | null; onClose(): void;
}): ReactElement {
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className={`sheet role-${role}${shake ? ' shake' : ''}`} data-testid="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div className="ttl"><h3>{title}</h3><div className="plc">{place}</div></div>
          <button type="button" className="iconbtn dark" data-testid="btn-close" aria-label={UK.btnClose} onClick={onClose}><IconClose /></button>
        </div>
        <div className="sheet-body">{children}</div>
        {foot ? <div className="sheet-foot">{foot}</div> : null}
      </div>
    </div>
  );
}

function CardSheet({ view, card, onClose }: { view: GameView; card: OpenCard; onClose(): void }): ReactElement {
  const place = view.places.find((p) => p.id === card.place)?.name ?? '';
  const paras = card.text.split(/\n+/);
  return (
    <Shell title={card.title} place={place} role={view.role} onClose={onClose}
      foot={(
        <>
          <p className="aloud">{UK.readAloud}</p>
          <button type="button" className={`btn${card.pinned ? ' quiet' : ' primary'}`} data-testid="btn-pin" aria-pressed={card.pinned}
            onClick={() => send({ t: 'pin', node: card.id, on: !card.pinned })}>
            <IconPin />{card.pinned ? UK.btnUnpin : UK.btnPin}
          </button>
        </>
      )}>
      <div className="text" data-testid="card-text">{paras.map((p, i) => <p key={i}>{p}</p>)}</div>
      <div className="pinline"><IconPin /><span>{card.pin}</span></div>
    </Shell>
  );
}

function OpenSheet({ view, node, onClose }: { view: GameView; node: NodeCard; onClose(): void }): ReactElement {
  const place = view.places.find((p) => p.id === node.place)?.name ?? '';
  const wrong = useApp((s) => s.snap.lastWrong);
  const baseN = useRef(wrong?.n ?? 0);          // a wrong guess shown here must be newer than the moment the sheet opened
  const [value, setValue] = useState('');
  const [shake, setShake] = useState(false);
  const lock = node.lock;
  const showWrong = !!wrong && wrong.node === node.id && wrong.n > baseN.current;

  useEffect(() => {
    if (!showWrong) return;
    setValue('');
    setShake(true);
    const h = setTimeout(() => setShake(false), 450);
    return () => clearTimeout(h);
  }, [showWrong, wrong?.n]);   // eslint-disable-line react-hooks/exhaustive-deps

  const label = lock ? fmt(UK.btnTry, { min: marksToMin(node.cost) })
    : fmt(view.role === 'scout' ? UK.btnOpenScout : UK.btnOpenScribe, { min: marksToMin(node.cost) });
  const tried = lock?.tried ?? [];
  const ready = !lock || (lock.kind === 'code' ? value.length === lock.digits && !tried.includes(value) : value !== '' && !tried.includes(value));
  const go = (): void => {
    if (!ready) return;
    send(lock ? { t: 'open', node: node.id, value } : { t: 'open', node: node.id });
  };

  return (
    <Shell title={node.title} place={place} role={view.role} shake={shake} onClose={onClose}
      foot={<button type="button" className="btn primary" data-testid="btn-open" disabled={!ready} onClick={go}>{label}</button>}>
      {!lock ? <p className="aloud" style={{ fontStyle: 'normal' }}>{costText(node.cost)}</p> : <></>}
      {lock ? <p className="prompt">{lock.prompt}</p> : <></>}
      {lock?.kind === 'code' ? <Keypad digits={lock.digits} value={value} onChange={setValue} /> : <></>}
      {lock?.kind === 'choice' ? (
        <div className="opts" role="radiogroup">
          {lock.options.map((o) => (
            <button type="button" key={o.id} className="opt" role="radio" aria-checked={value === o.id} data-testid={`choice-${o.id}`}
              disabled={tried.includes(o.id)} onClick={() => setValue(o.id)}>
              <span className="radio" />{o.text}
            </button>
          ))}
        </div>
      ) : <></>}
      {showWrong && wrong ? (
        <div className="wrongbox" data-testid="lock-wrong" role="alert">
          <b>{UK.lockWrongTitle}</b>{wrong.text} {fmt(UK.lockWrongCost, { min: marksToMin(1) })}
        </div>
      ) : <></>}
      {lock && lock.kind === 'code' && tried.length > 0 ? (
        <div className="tried"><span>{UK.lockTried}</span>{tried.map((t) => <span className="v" key={t}>{t}</span>)}</div>
      ) : <></>}
      {lock ? <p className="aloud">{UK.lockAskPartner}</p> : <></>}
    </Shell>
  );
}

export function NodeSheet({ view }: { view: GameView }): ReactElement | null {
  const id = useApp((s) => s.sheet);
  const close = useApp((s) => s.openSheet);
  if (!id) return null;
  const onClose = (): void => close(null);
  const card = view.opened.find((n) => n.id === id);
  if (card) return <CardSheet view={view} card={card} onClose={onClose} />;
  const node = view.available.find((n) => n.id === id);
  if (node) return <OpenSheet key={id} view={view} node={node} onClose={onClose} />;
  return null;
}
