import type { ReactElement } from 'react';
import { CardBack } from '../../art/CardBack';
import { PeekIcon, Star } from '../../art/Icons';
import { Jar, Pip } from '../../art/Jar';
import { Pysanka } from '../../art/Pysanka';
import { RULES } from '../../content/cards';
import { MOTIF_UK, PATRON_UK, TOKEN_UK, UK, cardName, fmt } from '../../content/uk';
import { send } from '../../game/sessionHost';
import { COLORS, TOKENS, type CardId } from '../../shared/types';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';
import { cardById, patronBroughtBy, priceFor, sumOf, useTable } from './table';

/** Holding a finger here shows the face of a blind pysanka in hot seat (4.6); the face lasts exactly as long as the finger. */
export function usePeekHandlers(id: CardId) {
  const setPeek = useApp((s) => s.setPeek);
  return {
    onPointerDown: () => setPeek(id),
    onPointerUp: () => setPeek(null),
    onPointerCancel: () => setPeek(null),
    onPointerLeave: () => setPeek(null),
    onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
  };
}

export function CardSheet({ id }: { id: CardId }): ReactElement {
  const { v, me, mode, live } = useTable();
  const peek = useApp((s) => s.peek);
  const close = () => useApp.getState().openGameSheet(null);
  const card = cardById(id);
  const mine = me.reserved.find((r) => r.card === id);
  const hiddenFace = !!mine && mine.blind && mode === 'hotseat';
  const showFace = !hiddenFace || peek === id;
  const price = priceFor(me, id);
  const can = live && v.yourTurn && v.pending === 0;
  const pay = sumOf(price.pay);
  const brings = patronBroughtBy(v, me, card);
  const total = me.points + card.points + (brings?.points ?? 0);
  const full = me.reserved.length >= RULES.reserveLimit;
  const peekH = usePeekHandlers(id);
  const title = hiddenFace && !showFace ? UK.hotseatHiddenCard : cardName(card.motif, card.color);
  return (
    <Sheet testId="card-sheet" title={title} onClose={close}>
      <div className="cs-head">
        <div className="cs-egg">{showFace ? <Pysanka card={card} size={150} /> : <CardBack tier={card.tier} w={98} h={150} />}</div>
        <div className="cs-info">
          {showFace ? (
            <>
              <p className="cs-about">{MOTIF_UK[card.motif].about}</p>
              <p className="cs-gives">{UK.cardGives} <Jar kind={card.color} size={20} /> <span>{TOKEN_UK[card.color].name}</span></p>
              <p className="cs-points"><Star n={card.points} size={24} /></p>
            </>
          ) : <p className="cs-about">{UK.tierNames[card.tier - 1]}</p>}
          {hiddenFace ? <div className="peek-area" data-testid="peek-area" {...peekH}><PeekIcon /> {UK.hotseatPeek}</div> : null}
        </div>
      </div>
      {showFace ? (
        <div className="bill" data-testid="bill">
          <div className="bill-row"><span>{UK.cardCost}</span><span className="pips">{COLORS.filter((c) => card.cost[c] > 0).map((c) => <Pip key={c} token={c} n={card.cost[c]} />)}</span></div>
          <div className="bill-row"><span>{UK.cardYouPay}</span>
            <span className="pips">
              {pay === 0 ? <b>{UK.cardFree}</b> : TOKENS.filter((t) => price.pay[t] > 0 && t !== 'wax').map((t) => <Pip key={t} token={t} n={price.pay[t]} />)}
              {sumOf(price.discount) > 0 ? <small>{fmt(UK.cardDiscount, { n: sumOf(price.discount) })}</small> : null}
            </span>
          </div>
          {price.pay.wax > 0 ? <div className="bill-row"><span>{fmt(UK.cardWax, { n: price.pay.wax })}</span><span className="pips"><Pip token="wax" n={price.pay.wax} /></span></div> : null}
          {price.affordable
            ? <div className="bill-row"><span>{fmt(UK.cardAfter, { n: me.tokenCount - pay })}</span></div>
            : <div className="bill-row bad"><span>{UK.cardMissing}</span><span className="pips">{COLORS.filter((c) => price.missing[c] > 0).map((c) => <Pip key={c} token={c} n={price.missing[c]} />)}</span></div>}
          {brings ? <div className="bill-note ok" data-testid="brings-patron">{fmt(UK.cardBringsPatron, { name: PATRON_UK[brings.id].name })}</div> : null}
          {total >= v.target && price.affordable ? <div className="bill-note gold" data-testid="card-wins">{fmt(UK.cardWins, { n: total })}</div> : null}
        </div>
      ) : null}
      {!v.yourTurn ? <p className="note soft" data-testid="not-your-turn">{UK.notYourTurnCard}</p> : null}
      {!mine && v.bank.wax === 0 ? <p className="note soft">{UK.noWaxLeft}</p> : null}
      {!mine && full ? <p className="note soft">{fmt(UK.reserveFull, { max: RULES.reserveLimit })}</p> : null}
      <div className="sheet-actions">
        {!mine ? (
          <button type="button" className="btn" data-testid="btn-reserve" disabled={!can || full} onClick={() => { send({ t: 'reserve', card: id }); useApp.getState().setPick([]); close(); }}>
            {v.bank.wax > 0 ? UK.btnReserveWax : UK.btnReserve}
          </button>
        ) : null}
        <button type="button" className="btn primary" data-testid="btn-buy" disabled={!can || !price.affordable} onClick={() => { send({ t: 'buy', card: id }); useApp.getState().setPick([]); close(); }}>
          {showFace && pay > 0 ? fmt(UK.btnBuyFor, { n: pay }) : UK.btnBuy}
        </button>
      </div>
    </Sheet>
  );
}
