// The bottom bar of the game screen: pass and help, or the placing buttons (docs/PLAN.md 3.3, 3.4).
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { cancel, flip, passTap, rotate, sew } from '../../game/actions';
import type { Placing } from '../../game/placing';
import { useApp } from '../../state/store';
import { Cross, Flip, Question, Rotate } from './Icons';

export interface ActionBarProps {
  yourTurn: boolean;
  pending: number;
  passGain: number;
  placing: Placing | null;
  cost: number;
  ready: boolean;                // the confirm button may be pressed
  waitText: string;
  disabled: boolean;
}

export function ActionBar({ yourTurn, pending, passGain, placing, cost, ready, waitText, disabled }: ActionBarProps): ReactElement {
  const passArmed = useApp((s) => s.passArmed);
  const openSheet = useApp((s) => s.openSheet);
  if (placing?.kind === 'piece') {
    return (
      <div className="actionbar placing" data-testid="actionbar">
        <button type="button" className="btn-icon" data-testid="btn-rotate" onClick={rotate} disabled={disabled}><Rotate size={22} /><span>{UK.btnRotate}</span></button>
        <button type="button" className="btn-icon" data-testid="btn-flip" onClick={flip} disabled={disabled}><Flip size={22} /><span>{UK.btnFlip}</span></button>
        <button type="button" className="btn-icon" data-testid="btn-cancel" onClick={cancel} disabled={disabled}><Cross size={22} /><span>{UK.btnCancel}</span></button>
        <button type="button" className={'btn btn-sew' + (ready ? '' : ' bad')} data-testid="btn-sew" onClick={sew} disabled={!ready || disabled}>
          {ready ? fmt(UK.btnSewCost, { cost }) : UK.btnSewBad}
        </button>
      </div>
    );
  }
  if (placing?.kind === 'latka' || (yourTurn && pending > 0)) {
    return (
      <div className="actionbar placing" data-testid="actionbar">
        <button type="button" className="btn btn-sew" data-testid="btn-sew" onClick={sew} disabled={!ready || disabled}>{UK.btnSewLatka}</button>
        <button type="button" className="btn-help" data-testid="btn-howto" aria-label={UK.btnHowTo} onClick={() => openSheet('howto')}><Question size={26} /></button>
      </div>
    );
  }
  if (!yourTurn) {
    return (
      <div className="actionbar wait" data-testid="actionbar">
        <p className="wait-text" data-testid="wait-text"><strong>{waitText}</strong><br />{UK.waitTheirTurn}</p>
        <button type="button" className="btn-help" data-testid="btn-howto" aria-label={UK.btnHowTo} onClick={() => openSheet('howto')}><Question size={26} /></button>
      </div>
    );
  }
  return (
    <div className="actionbar" data-testid="actionbar">
      <button type="button" className={'btn btn-pass' + (passArmed ? ' armed' : '')} data-testid="btn-pass" onClick={passTap} disabled={disabled}>
        {fmt(passArmed ? UK.btnPassConfirm : UK.btnPass, { n: passGain })}
      </button>
      <button type="button" className="btn-help" data-testid="btn-howto" aria-label={UK.btnHowTo} onClick={() => openSheet('howto')}><Question size={26} /></button>
    </div>
  );
}
