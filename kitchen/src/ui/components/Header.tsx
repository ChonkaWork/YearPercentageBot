import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { useApp } from '../../state/store';
import type { GameView, Seat } from '../../shared/types';
import { IconMenu } from './Icons';

export function turnLine(v: GameView, name: (s: Seat) => string, canBuyAny: boolean): string {
  const mine = v.yourTurn;
  const them = name(v.turn);
  switch (v.step) {
    case 'roll': return mine ? (v.extra ? UK.turnRollExtra : UK.turnRoll) : fmt(v.extra ? UK.turnTheirRollExtra : UK.turnTheirRoll, { name: them });
    case 'decide': return mine ? UK.turnDecide : fmt(UK.turnTheirDecide, { name: them });
    case 'buy': return mine ? (canBuyAny ? UK.turnBuy : UK.turnBuyNothing) : fmt(UK.turnTheirBuy, { name: them });
  }
}

export function Header({ v, text, name }: { v: GameView; text: string; name: (s: Seat) => string }): ReactElement {
  const openSheet = useApp((s) => s.openSheet);
  return (
    <>
      <header className="game-head">
        <button type="button" className="icon-btn" data-testid="btn-menu" aria-label={UK.btnMenu} onClick={() => openSheet({ k: 'menu' })}><IconMenu /></button>
        <span className="turn-no">{fmt(UK.turnNo, { n: v.turnNo })}</span>
        <span className="turn-text" data-testid="turn-text">{text}</span>
      </header>
      {v.lastChance && v.phase === 'play' ? (
        <div className="strip" data-testid="last-chance">{v.yourTurn ? UK.lastChanceYou : fmt(UK.lastChanceThem, { name: name(v.turn === 0 ? 1 : 0) })}</div>
      ) : null}
    </>
  );
}
