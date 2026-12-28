// The storeroom: four open cards (docs/PLAN.md 4.5). What I cannot pay is dimmed, not hidden.
import type { ReactElement } from 'react';
import { cardOf } from '../../content/cards.ts';
import { NOUNS, UK, cardLine, cardName, fmt, plural } from '../../content/uk.ts';
import { costNow } from '../../engine/rules.ts';
import type { Card } from '../../shared/types.ts';
import { openSheet, tap } from './actions.ts';
import { CardFace } from './Card.tsx';
import type { Table } from './data.ts';
import { usePress } from './press.ts';

function StoreCard({ card, slot, t }: { card: Card; slot: number; t: Table }): ReactElement {
  const cost = costNow(t.v, card.c); const full = cardOf(card.c).cost;
  const chosen = t.choosing?.k === 'store' && t.choosing.slot === slot;
  const poor = cost > t.v.pool.coins;
  const press = usePress(() => tap.store(slot), () => openSheet({ k: 'card', c: card.c }));
  return (
    <button type="button" {...press} className={['card store-card', chosen ? 'chosen' : '', poor ? 'poor' : '', t.glow.slots.includes(slot) ? 't-glow' : ''].filter(Boolean).join(' ')}
      style={{ width: t.L.storeW, height: t.L.storeH }} data-testid={`store-${slot}`} data-at={`store-${slot}`} data-cost={cost} aria-pressed={chosen}
      aria-label={fmt(UK.storeAria, { name: cardName(card.c), coins: plural(cost, NOUNS.coin), line: cardLine(card.c) })}>
      <CardFace c={card.c} w={t.L.storeW} h={t.L.storeH} kind="store" />
      <span className="t-price">{cost}</span>
      {cost < full ? <s className="price-old">{full}</s> : null}
    </button>
  );
}

export function Store({ t }: { t: Table }): ReactElement {
  return (
    <div className="store" data-testid="store" data-at="store" style={{ height: t.L.storeH }} role="group" aria-label={UK.storeTitle}>
      {t.v.store.open.map((c, i) => (c
        ? <StoreCard key={`${i}-${c.u}`} card={c} slot={i} t={t} />
        : <span key={`${i}-empty`} className="store-empty" data-testid={`store-${i}`} style={{ width: t.L.storeW, height: t.L.storeH }}>{UK.storeEmpty}</span>))}
    </div>
  );
}
