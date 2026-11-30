import type { ReactElement } from 'react';
import { CardBack } from '../../art/CardBack';
import { UK, fmt } from '../../content/uk';
import type { Tier } from '../../shared/types';
import { useApp } from '../../state/store';
import { Card } from './Card';
import { useTable } from './table';

const TIERS: Tier[] = [3, 2, 1];

export function Rows(): ReactElement {
  const { v, cardW, cardH } = useTable();
  const open = useApp((s) => s.openGameSheet);
  const marks = useApp((s) => s.marks);
  const clear = useApp((s) => s.setMarks);
  return (
    <div className="rows">
      {TIERS.map((t) => (
        <div key={t} className="row" data-testid={`row-${t}`} style={{ height: cardH }} aria-label={fmt(UK.tierAria, { n: t, name: UK.tierNames[t - 1] })}>
          {v.deckLeft[t - 1] > 0 ? (
            <button type="button" className="deck" data-testid={`deck-${t}`} aria-label={fmt(UK.deckAria, { name: UK.tierNames[t - 1], n: v.deckLeft[t - 1] })}
              onClick={() => { clear(null); open({ k: 'deck', tier: t }); }}>
              <CardBack tier={t} w={52} h={cardH} />
              <span className="deck-n">{v.deckLeft[t - 1]}</span>
            </button>
          ) : (
            <div className="deck empty" data-testid={`deck-${t}`} aria-label={UK.deckEmpty}><span>{UK.deckEmpty}</span></div>
          )}
          {v.rows[t - 1].map((id, i) => {
            const changed = !!marks?.changes.slots.some((s) => s.tier === t && s.slot === i);
            return (
              <div key={i} className={'slot' + (changed ? ' changed' : '')} data-testid={`slot-${t}-${i}`} style={{ height: cardH }}>
                {id ? <Card id={id} w={cardW} h={cardH} ring={changed} changedNew={changed} onTap={() => { clear(null); open({ k: 'card', id }); }} /> : <span className="slot-empty" aria-label={UK.slotEmpty} />}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
