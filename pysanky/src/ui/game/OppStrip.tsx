import type { ReactElement } from 'react';
import { BasketIcon, Sign, Star } from '../../art/Icons';
import { UK, fmt } from '../../content/uk';
import { COLORS } from '../../shared/types';
import { useApp } from '../../state/store';
import { useTable } from './table';

export function OppStrip({ bump }: { bump: string | null }): ReactElement {
  const { opp, oppName, v } = useTable();
  const open = useApp((s) => s.openGameSheet);
  const flash = useApp((s) => s.marks !== null);
  return (
    <button type="button" className={'opp-strip' + (flash ? ' flash' : '')} data-testid="opp-strip" aria-label={fmt(UK.opponentAria, { name: oppName })} onClick={() => open({ k: 'opp' })}>
      <span className="opp-name">{oppName}</span>
      <span className="opp-pts"><Star n={opp.points} size={22} /></span>
      {COLORS.map((c) => (
        <span key={c} className={'opp-cell' + (bump === c ? ' bump' : '')} data-testid={`opp-${c}`}>
          <Sign token={c} size={13} ink={c === 'black' ? '#f6ead0' : undefined} /><b>{opp.discounts[c]}</b>{opp.tokens[c] > 0 ? <sup>{opp.tokens[c]}</sup> : null}
        </span>
      ))}
      <span className="opp-cell"><Sign token="wax" size={13} />{opp.tokens.wax > 0 ? <sup className="wax">{opp.tokens.wax}</sup> : <b className="zero">0</b>}</span>
      <span className="opp-cell opp-basket" aria-label={fmt(UK.reservedAria, { n: opp.reserved.length, max: 3 })}>
        <BasketIcon size={15} /><b>{opp.reserved.length}</b>
      </span>
      <span className="visually-hidden">{v.turn}</span>
    </button>
  );
}
