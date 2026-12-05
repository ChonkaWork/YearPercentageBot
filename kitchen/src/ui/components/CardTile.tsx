// A card as a tile: number badge, picture, name, effect, price, copies left.
import type { ReactElement } from 'react';
import { CARD_TEXT, effectText, fmt, numsText, UK } from '../../content/uk';
import { buyProblem } from '../../engine/engine';
import { CONTENT } from '../../content/cards';
import { myBuyStep } from '../../game/helpers';
import type { CardDef, GameView, Seat } from '../../shared/types';
import { CardArt } from '../art/CardArt';
import { Coin } from '../art/Coin';
import { KindGlyph } from './Icons';

export function CardTile({ d, v, me, selected, count, market, onClick }: { d: CardDef; v: GameView; me: Seat; selected: boolean; count?: number; market: boolean; onClick: () => void }): ReactElement {
  const left = v.supply[d.id] ?? 0;
  const mine = v.cards[me][d.id] ?? 0;
  const special = d.kind === 'special';
  const soldOut = market && left <= 0;
  const have = market && special && mine > 0;
  const problem = buyProblem(CONTENT, v, me, d.id);
  const can = market && myBuyStep(v) && problem === null;
  const short = Math.max(0, d.cost - v.coins[me]);
  const state = soldOut ? 'out' : have ? 'have' : can ? 'can' : market && short > 0 ? 'poor' : 'ok';
  return (
    <button type="button" data-testid={market ? `card-${d.id}` : `own-${d.id}`} data-state={state} aria-pressed={selected}
      className={`tile k-${d.kind}` + (selected ? ' sel' : '') + ` st-${state}`} onClick={onClick}>
      <span className="tile-top">
        <span className="tile-num">{numsText(d.nums)}</span>
        <KindGlyph kind={d.kind} size={13} className="tile-glyph" />
        <CardArt art={d.art} size={40} />
      </span>
      <span className="tile-name">{CARD_TEXT[d.id]?.name ?? d.id}</span>
      <span className="tile-eff">{effectText(d)}</span>
      <span className="tile-foot">
        <span className={'tile-price' + (state === 'poor' ? ' bad' : '')}><Coin size={16} />{d.cost}</span>
        <span className="tile-note">
          {state === 'out' ? UK.marketSoldOut : state === 'have' ? UK.marketOneOnly : state === 'poor' ? fmt(UK.marketNeed, { n: short }) : market ? <span aria-label={fmt(UK.marketLeft, { n: left })}>×{left}</span> : null}
        </span>
      </span>
      {(market ? mine : count ?? 0) > 0 ? <span className="tile-tag">{market ? fmt(UK.ownedCount, { n: mine }) : `×${count}`}</span> : null}
    </button>
  );
}
