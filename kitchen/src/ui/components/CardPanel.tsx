// The panel under a selected tile: the full text, the chances, the flavour, and the buy button.
import type { ReactElement } from 'react';
import { CONTENT } from '../../content/cards';
import { CARD_TEXT, effectText, errorText, fmt, numsText, UK } from '../../content/uk';
import { buyProblem } from '../../engine/engine';
import { chanceOf } from '../../engine/odds';
import { myBuyStep } from '../../game/helpers';
import { send } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import type { CardDef, GameView, Seat } from '../../shared/types';
import { CardArt } from '../art/CardArt';
import { Coin } from '../art/Coin';

const pct = (p: number): number => Math.round(p * 100);

export function CardPanel({ d, v, me, buy }: { d: CardDef; v: GameView; me: Seat; buy: boolean }): ReactElement {
  const locked = useApp((s) => s.locked);
  const openSheet = useApp((s) => s.openSheet);
  const their = v.cards[me === 0 ? 1 : 0][d.id] ?? 0;
  const problem = buyProblem(CONTENT, v, me, d.id);
  const canBuyNow = buy && myBuyStep(v);
  const oneDie = Math.min(...d.nums) <= 6 && Math.max(...d.nums) <= 6;
  const steam = d.art === 'bakery' || d.art === 'coffee' || d.art === 'borshch';
  return (
    <div className={`panel k-${d.kind}`} data-testid="card-panel" data-card={d.id}>
      <div className="panel-body">
        <div className="panel-head">
          <span className="panel-art">{steam ? <><i className="steam a" /><i className="steam b" /></> : null}<CardArt art={d.art} size={44} /></span>
          <div className="panel-title">
            <b>{CARD_TEXT[d.id]?.name}</b>
            <span>{fmt(UK.cardOn, { nums: numsText(d.nums) })} · {UK.kinds[d.kind].one}</span>
          </div>
          <span className="panel-price"><Coin size={20} />{d.cost}</span>
        </div>
        <p className="panel-eff">{effectText(d)}</p>
        <p className="panel-rule">{UK.kinds[d.kind].rule}</p>
        <p className="panel-odds">{[oneDie ? fmt(UK.chanceOne, { p: pct(chanceOf(d.nums, 1)) }) : null, pct(chanceOf(d.nums, 2)) > 0 ? fmt(UK.chanceTwo, { p: pct(chanceOf(d.nums, 2)) }) : null].filter(Boolean).join(' · ')}</p>
        <p className="panel-flavor">«{CARD_TEXT[d.id]?.flavor}»</p>
        {their > 0 ? <p className="panel-their">{fmt(UK.ownedCountTheirs, { n: their })}</p> : null}
      </div>
      {buy ? (
        canBuyNow ? (
          <div className="panel-buy">
            {problem ? <p className="panel-why" data-testid="buy-why">{errorText(problem)}</p> : null}
            <button type="button" className="btn primary" data-testid="btn-buy" disabled={!!problem || locked}
              onClick={() => { send({ t: 'buy', card: d.id }); openSheet(null); }}>{fmt(UK.btnBuy, { cost: d.cost })}</button>
          </div>
        ) : null
      ) : null}
    </div>
  );
}
