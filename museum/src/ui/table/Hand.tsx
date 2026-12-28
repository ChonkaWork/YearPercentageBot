// My hand (docs/PLAN.md 4.5, 5): up to five cards side by side, from six on they overlap evenly.
import type { ReactElement } from 'react';
import { UK, cardLine, cardName } from '../../content/uk.ts';
import { rulesFor } from '../../engine/rules.ts';
import { handSlots, SIDE } from '../../game/layout.ts';
import type { Card } from '../../shared/types.ts';
import { openSheet, tap } from './actions.ts';
import { CardFace } from './Card.tsx';
import type { Table } from './data.ts';
import { usePress } from './press.ts';

function HandCard({ card, t, x, w, free, i }: { card: Card; t: Table; x: number; w: number; free: number; i: number }): ReactElement {
  const chosen = t.choosing?.k === 'card' && t.choosing.card.u === card.u;
  // the chosen card stands in front, in its full width
  const wide = chosen ? t.L.cardW : w;
  const left = chosen ? Math.max(0, Math.min(t.L.W - 2 * SIDE - wide, x - (wide - w) / 2)) : x;
  const press = usePress(() => tap.card(card.u), () => openSheet({ k: 'card', c: card.c }));
  return (
    <button type="button" {...press} className={['card', chosen ? 'chosen' : '', t.glow.cards.includes(card.u) ? 't-glow' : ''].filter(Boolean).join(' ')}
      style={{ left, width: wide, height: t.L.handH, zIndex: chosen ? 20 : i + 1, ['--i' as string]: i }}
      data-testid={`card-${card.u}`} data-at={`card-${card.u}`} aria-pressed={chosen} aria-label={`${cardName(card.c)}. ${cardLine(card.c)}.`}>
      <CardFace c={card.c} w={wide} h={t.L.handH} kind="hand" free={chosen ? undefined : free} />
    </button>
  );
}

export function Hand({ t }: { t: Table }): ReactElement {
  const { hand } = t.v.players[t.me];
  const { x, step, w } = handSlots(hand.length, t.L.W - 2 * SIDE, t.L.cardW);
  // bright while it can be used: in my turn, and in the partner's as long as a card may be tossed
  const usable = t.mine || (t.theirs && rulesFor(t.v).toss && !t.v.tossed);
  return (
    <div className={'hand' + (usable ? '' : ' dim')} data-testid="hand" data-at="hand" data-usable={usable} style={{ height: t.L.handH }} role="group" aria-label={UK.personSheet.hand}>
      {hand.map((c, i) => <HandCard key={c.u} card={c} t={t} i={i} x={x[i]} w={w} free={i === hand.length - 1 ? w : step} />)}
    </div>
  );
}
