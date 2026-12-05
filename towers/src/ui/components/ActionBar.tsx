// The bottom block of the game screen: the hint line and, on my turn, «Назад», the charm switch and «Готово» (docs/PLAN.md 4.4, 4.6).
import type { ReactElement } from 'react';
import { POWERS } from '../../content/powers.ts';
import { fmt, UK } from '../../content/uk.ts';
import { canUndo, charmAvailable, confirm, hintText, myTurn, optionsOf } from '../../game/composer.ts';
import { confirmTurn } from '../../game/sessionHost.ts';
import { useApp } from '../../state/store.ts';

export function ActionBar(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const c = useApp((s) => s.composer);
  const locked = useApp((s) => s.locked);
  const dispatch = useApp((s) => s.dispatch);
  const v = snap.view;
  if (!v || !c) return null;
  const mine = myTurn(v);
  const hint = hintText(c, v, snap.names, snap.botThinking);
  const power = POWERS.find((p) => p.id === v.powers[v.you]);
  const showCharm = mine && v.phase === 'play' && !!power && v.charges[v.you] > 0;
  const intent = confirm(c, v);
  const wins = v.phase === 'play' && optionsOf(c).wins;
  const confirmLabel = v.phase === 'setup' ? UK.btnConfirmPlace : wins ? UK.btnConfirmWin : UK.btnConfirm;
  return (
    <div className="bottom" data-testid="bottom">
      <p className="hint-line" data-testid="hint">{hint}</p>
      {mine ? (
        <div className="actionbar" data-testid="actionbar">
          <button type="button" className="btn" data-testid="btn-undo" disabled={locked || !canUndo(c, v)} onClick={() => dispatch({ e: 'undo' })}>{UK.btnUndo}</button>
          {showCharm && power ? (
            <button type="button" className={'btn' + (c.charmOn ? ' charm-on' : '')} data-testid="btn-charm" aria-pressed={c.charmOn}
              disabled={locked || (!c.charmOn && !charmAvailable(c))} onClick={() => dispatch({ e: 'charm', on: !c.charmOn })}>
              {c.charmOn ? UK.btnCharmOff : fmt(UK.btnCharmOn, { name: power.name })}
            </button>
          ) : null}
          <button type="button" className="btn primary" data-testid="btn-confirm" disabled={locked || !intent} onClick={() => confirmTurn()}>{confirmLabel}</button>
        </div>
      ) : null}
    </div>
  );
}

