import type { ReactElement } from 'react';
import { CardBack } from '../../art/CardBack';
import { RULES } from '../../content/cards';
import { UK, fmt } from '../../content/uk';
import { send } from '../../game/sessionHost';
import type { Tier } from '../../shared/types';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';
import { useTable } from './table';

export function DeckSheet({ tier }: { tier: Tier }): ReactElement {
  const { v, me, live } = useTable();
  const close = () => useApp.getState().openGameSheet(null);
  const full = me.reserved.length >= RULES.reserveLimit;
  const can = live && v.yourTurn && v.pending === 0 && !full && v.deckLeft[tier - 1] > 0;
  return (
    <Sheet testId="deck-sheet" title={UK.drawTitle} onClose={close}>
      <div className="cs-head">
        <div className="cs-egg"><CardBack tier={tier} w={98} h={150} /></div>
        <div className="cs-info"><p className="cs-about">{fmt(UK.drawText, { name: UK.tierNames[tier - 1] })}</p></div>
      </div>
      {!v.yourTurn ? <p className="note soft">{UK.notYourTurnCard}</p> : null}
      {full ? <p className="note soft">{fmt(UK.reserveFull, { max: RULES.reserveLimit })}</p> : null}
      {v.bank.wax === 0 ? <p className="note soft">{UK.noWaxLeft}</p> : null}
      <div className="sheet-actions">
        <button type="button" className="btn primary" data-testid="btn-draw" disabled={!can} onClick={() => { send({ t: 'draw', tier }); useApp.getState().setPick([]); close(); }}>
          {v.bank.wax > 0 ? UK.btnDraw : UK.btnDrawNoWax}
        </button>
      </div>
    </Sheet>
  );
}
