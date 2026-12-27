// The action bar: what can be done now (docs/PLAN.md 5.1, 5.3).
import type { ReactElement } from 'react';
import { Icon } from '../../art/theme';
import { RULES } from '../../content/cards';
import { confirmText, fmt, UK } from '../../content/theme/uk';
import { intentOf } from '../../game/pick';
import type { GameView, TurnPreview } from '../../shared/types';
import type { Selection } from '../../state/store';

export function ActionBar({ v, sel, preview, acting, busy, onFlip, onUndo, onConfirm, onHome, onLog, onHelp }: {
  v: GameView; sel: Selection | null; preview: TurnPreview | null;
  acting: boolean;          // my turn, and no playback running
  busy: boolean;            // a move is on its way, or the hub is unreachable
  onFlip: () => void; onUndo: () => void; onConfirm: () => void; onHome: () => void; onLog: () => void; onHelp: () => void;
}): ReactElement {
  const seats = v.camps[v.you].home.length;
  const canFlip = v.flipsLeft > 0 && v.deckLeft > 0;
  const flip = (icon: boolean): ReactElement => (
    <button type="button" className={'btn g-flip' + (icon ? '' : ' plain')} data-testid="btn-flip" disabled={busy || !canFlip} onClick={onFlip}>
      {icon ? <Icon name="eye" size={20} /> : null}
      <span>{v.deckLeft === 0 ? UK.flipDeckEmpty : v.flipsLeft === 0 ? UK.flipNone : UK.btnFlip}</span>
    </button>
  );
  const tools = (
    <>
      <button type="button" className={'g-tool' + (seats >= RULES.homeMax - 2 ? ' tight' : '')} data-testid="btn-home" onClick={onHome} aria-label={fmt(UK.mySeatsAria, { n: seats })}>
        <Icon name="people" size={20} /><span>{fmt(UK.mySeats, { n: seats })}</span>
      </button>
      <button type="button" className="g-tool" data-testid="btn-log" onClick={onLog} aria-label={UK.btnLog}><Icon name="log" size={22} /></button>
      <button type="button" className="g-tool" data-testid="btn-help" onClick={onHelp} aria-label={UK.btnHelp}><Icon name="question" size={22} /></button>
    </>
  );
  const intent = sel ? intentOf(sel) : null;
  const text = intent && preview ? confirmText(intent, preview) : null;
  let body: ReactElement;
  if (!acting) body = <><span className="g-fill" />{tools}</>;
  else if (!sel) body = <>{flip(true)}<span className="g-fill" />{tools}</>;
  else if (sel.kind === 'pass') {
    body = (
      <>
        {canFlip ? flip(false) : null}
        <button type="button" className="btn primary g-confirm" data-testid="btn-pass" disabled={busy} onClick={onConfirm}>{text}</button>
      </>
    );
  } else {
    body = (
      <>
        <button type="button" className={'btn g-undo' + (text ? '' : ' alone')} data-testid="btn-undo" onClick={onUndo}>{UK.btnUndo}</button>
        {text ? <button type="button" className="btn primary g-confirm" data-testid="btn-confirm" disabled={busy} onClick={onConfirm}>{text}</button> : null}
      </>
    );
  }
  return <div className="g-bar" data-testid="action-bar">{body}</div>;
}
