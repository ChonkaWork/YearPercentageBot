import { useState, type ReactElement } from 'react';
import { CardBack } from '../../art/CardBack';
import { Jar } from '../../art/Jar';
import { Pysanka } from '../../art/Pysanka';
import { RULES } from '../../content/cards';
import { UK, cardName, fmt } from '../../content/uk';
import { send } from '../../game/sessionHost';
import { TOKENS, type Token } from '../../shared/types';
import { Sheet } from '../common/Sheet';
import { cardById, faceDown, useTable } from './table';

/** Giving back down to ten (4.3): tap a jar to move one to the tray, tap one in the tray to take it back. Cannot be closed. */
export function DiscardSheet(): ReactElement {
  const { v, me, mode, live } = useTable();
  const [tray, setTray] = useState<Token[]>([]);
  const left = (t: Token) => me.tokens[t] - tray.filter((x) => x === t).length;
  const need = v.pending;
  // after a blind draw the drawn pysanky is shown (face down in hot seat)
  const lastDraw = [...v.log].reverse().find((e) => e.seat === v.you && e.k === 'reserve' && e.from === 'deck');
  const drawn = lastDraw && lastDraw.k === 'reserve' && lastDraw.turn === v.players[v.you].turns + 1 && lastDraw.card ? lastDraw : null;
  const drawnRes = drawn ? me.reserved.find((r) => r.card === drawn.card) : null;
  const hidden = drawnRes ? faceDown(drawnRes, mode) : false;
  return (
    <Sheet testId="discard-sheet" title={UK.discardTitle} onClose={() => {}} noClose>
      <p>{fmt(UK.discardText, { max: RULES.handLimit, n: need })}</p>
      {drawn && drawn.card ? (
        <div className="ds-drawn" data-testid="ds-drawn">
          {hidden ? <CardBack tier={drawn.tier} w={44} h={66} /> : <Pysanka card={cardById(drawn.card)} size={66} />}
          <span>{hidden ? UK.hotseatHiddenCard : cardName(cardById(drawn.card).motif, cardById(drawn.card).color)}</span>
        </div>
      ) : null}
      <div className="ds-jars">
        {TOKENS.map((t) => (
          <button key={t} type="button" className="jar-btn big" data-testid={`discard-${t}`} disabled={left(t) <= 0 || tray.length >= need} aria-label={`${t}: ${left(t)}`}
            onClick={() => setTray([...tray, t])}>
            <Jar kind={t} size={52} empty={left(t) <= 0} /><span className="jar-count">{left(t)}</span>
          </button>
        ))}
      </div>
      <div className="ds-tray" data-testid="discard-tray">
        {tray.map((t, i) => (
          <button key={i} type="button" className="jar-btn tray" data-testid={`tray-${i}`} onClick={() => setTray(tray.filter((_, j) => j !== i))}><Jar kind={t} size={44} /></button>
        ))}
        {Array.from({ length: Math.max(0, need - tray.length) }, (_, i) => <span key={'e' + i} className="tray-slot" />)}
      </div>
      <p className="ds-left" data-testid="discard-left">{fmt(UK.discardLeft, { n: need - tray.length })}</p>
      <div className="sheet-actions">
        <button type="button" className="btn primary" data-testid="btn-discard" disabled={!live || tray.length !== need} onClick={() => send({ t: 'discard', tokens: tray })}>{UK.btnDiscard}</button>
      </div>
    </Sheet>
  );
}
