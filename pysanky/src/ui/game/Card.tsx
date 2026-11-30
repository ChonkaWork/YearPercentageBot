// A pysanka card on the table (docs/PLAN.md 3.3): the egg, renown, the bonus jar, the cost pips; gold when I can pay for it.
import type { ReactElement } from 'react';
import { CardBack } from '../../art/CardBack';
import { Jar, Pip } from '../../art/Jar';
import { Star } from '../../art/Icons';
import { Pysanka } from '../../art/Pysanka';
import { TOKEN_UK, UK, fmt, cardName } from '../../content/uk';
import { COLORS, type CardId } from '../../shared/types';
import { cardById, costText, priceFor, useTable } from './table';

export function Card({ id, w, h, onTap, ring, changedNew, testId, hidden, tier }: {
  id: CardId | null; w: number; h: number; onTap?: () => void; ring?: boolean; changedNew?: boolean; testId?: string;
  hidden?: boolean; tier?: 1 | 2 | 3;
}): ReactElement {
  const { me } = useTable();
  if (id === null || hidden) {
    const t = tier ?? (id ? cardById(id).tier : 1);
    return (
      <button type="button" className="card back" style={{ width: w, height: h }} onClick={onTap} data-testid={testId} aria-label={UK.hotseatHiddenCard}>
        <CardBack tier={t} w={w} h={h} />
      </button>
    );
  }
  const card = cardById(id);
  const price = priceFor(me, id);
  const eggH = h - 28;
  const name = cardName(card.motif, card.color);
  return (
    <button
      type="button"
      className={'card' + (price.affordable ? ' can' : '') + (ring ? ' ring' : '')}
      style={{ width: w, height: h }}
      onClick={onTap}
      data-testid={testId ?? `card-${id}`}
      aria-label={fmt(UK.cardAria, { card: name, color: TOKEN_UK[card.color].card, points: card.points, cost: costText(card.cost) })}
    >
      <span className="card-egg"><Pysanka card={card} size={eggH} /></span>
      <span className="card-side">
        {card.points > 0 ? <Star n={card.points} size={22} /> : <span className="star-gap" />}
        <Jar kind={card.color} size={20} />
      </span>
      {!price.affordable ? <span className="card-tag">{fmt(UK.tagMissing, { n: price.short })}</span> : null}
      <span className="card-cost">
        {COLORS.filter((c) => card.cost[c] > 0).map((c) => <Pip key={c} token={c} n={card.cost[c]} slim hollow={price.discount[c] >= card.cost[c]} />)}
      </span>
      {changedNew ? <span className="card-new">{UK.changedNew}</span> : null}
    </button>
  );
}

/** A 30x40 card in the basket button / the opponent's basket: the egg on linen, or the back. */
export function MiniCard({ id, tier, hidden, w = 30, h = 40 }: { id: CardId | null; tier: 1 | 2 | 3; hidden: boolean; w?: number; h?: number }): ReactElement {
  if (hidden || id === null) return <CardBack tier={tier} w={w} h={h} />;
  return (
    <span className="mini-card" style={{ width: w, height: h }}>
      <Pysanka card={cardById(id)} size={h - 6} />
    </span>
  );
}
