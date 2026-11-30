import type { ReactElement } from 'react';
import { Star } from '../../art/Icons';
import { UK, fmt } from '../../content/uk';
import { useTable } from './table';

export function TopBar(): ReactElement {
  const { v, me, opp, myName, oppName, mode, names } = useTable();
  const discarding = v.yourTurn && v.pending > 0;
  const chip = discarding ? UK.turnDiscard : v.yourTurn ? (mode === 'hotseat' ? fmt(UK.turnTheirs, { name: myName }) : UK.turnYours)
    : fmt(mode === 'bot' ? UK.turnBot : UK.turnTheirs, { name: names[v.turn] });
  const lead = me.points > opp.points ? 'me' : opp.points > me.points ? 'opp' : '';
  return (
    <div className="top-bar" data-testid="top-bar">
      <span className={'chip' + (v.yourTurn ? ' mine' : '')} data-testid="turn-chip">{chip}</span>
      {v.lastRound ? <span className="chip last" data-testid="last-chip">{v.yourTurn && v.first !== v.you && mode !== 'hotseat' ? UK.lastRoundYou : UK.lastRoundChip}</span> : null}
      <span className="scores" aria-label={fmt(UK.pointsAria, { n: me.points, target: v.target })}>
        <span className={'score' + (lead === 'me' ? ' lead' : '')}><span className="nm">{myName}</span> <b data-testid="score-me">{me.points}</b></span>
        <span className="sep">:</span>
        <span className={'score' + (lead === 'opp' ? ' lead' : '')}><b data-testid="score-opp">{opp.points}</b> <span className="nm">{oppName}</span></span>
        <span className="target"><Star size={11} />{v.target}</span>
      </span>
    </div>
  );
}
