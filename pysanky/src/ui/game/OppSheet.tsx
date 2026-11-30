import type { ReactElement } from 'react';
import { PatronFace } from '../../art/PatronFace';
import { Star } from '../../art/Icons';
import { Jar } from '../../art/Jar';
import { Pysanka } from '../../art/Pysanka';
import { PATRON_UK, UK, fmt } from '../../content/uk';
import { COLORS } from '../../shared/types';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';
import { MiniCard } from './Card';
import { cardById, useTable } from './table';

export function OppSheet(): ReactElement {
  const { opp, oppName, mode } = useTable();
  return (
    <Sheet testId="opp-sheet" title={fmt(UK.oppTitle, { name: oppName })} onClose={() => useApp.getState().openGameSheet(null)}>
      <div className="os-row"><Star n={opp.points} size={32} />
        <span className="os-label">{UK.oppTokens}</span>
        <span className="os-jars">{[...COLORS, 'wax' as const].map((t) => <span key={t} className="os-jar"><Jar kind={t} size={26} empty={opp.tokens[t] === 0} /><b>{opp.tokens[t]}</b></span>)}</span>
      </div>
      <h3 className="os-h">{UK.oppCards}</h3>
      <div className="os-eggs">
        {COLORS.map((c) => {
          const ids = opp.cards.filter((id) => cardById(id).color === c);
          return (
            <div key={c} className="os-col" data-testid={`opp-col-${c}`}>
              {ids.length === 0 ? <span className="os-none">–</span> : ids.map((id) => <Pysanka key={id} card={cardById(id)} size={36} />)}
            </div>
          );
        })}
      </div>
      <h3 className="os-h">{UK.oppBasket}</h3>
      <div className="os-basket">
        {opp.reserved.length === 0 ? <span className="note">{UK.oppNone}</span> : opp.reserved.map((r, i) => (
          <div key={i} className="os-res" data-testid={`opp-res-${i}`}>
            <MiniCard id={r.card} tier={r.tier} hidden={r.card === null} w={52} h={70} />
            {r.card === null ? <span className="os-hidden">{fmt(UK.oppHidden, { name: oppName })}</span> : null}
          </div>
        ))}
      </div>
      <h3 className="os-h">{UK.oppPatrons}</h3>
      <div className="os-patrons">
        {opp.patrons.length === 0 ? <span className="note">{UK.oppNone}</span> : opp.patrons.map((id) => <span key={id} className="os-patron"><PatronFace id={id} size={40} /><span>{PATRON_UK[id].name}</span></span>)}
      </div>
      <span className="visually-hidden">{mode}</span>
    </Sheet>
  );
}
