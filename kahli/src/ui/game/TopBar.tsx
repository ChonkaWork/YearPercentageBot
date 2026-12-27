// The top bar (docs/PLAN.md 3.3): the turn chip, the round chip, both scores (the leader's bold).
import type { ReactElement } from 'react';
import { UK, fmt } from '../../content/uk';
import type { GameView } from '../../shared/types';

export function chipText(v: GameView, names: readonly (string | null)[], mode: string): string {
  const me = v.you;
  const opp = (1 - me) as 0 | 1;
  const nm = (s: 0 | 1): string => names[s] ?? UK.hotseatNames[s];
  if (v.phase === 'wall') {
    if (v.toPlace[me]) return UK.turnPlaceYours;
    if (v.toPlace[opp]) return fmt(UK.turnPlaceTheirs, { name: nm(opp) });
    return UK.turnTiling;
  }
  if (mode === 'hotseat') return UK.turnYours;          // the banner under the board names the player
  if (v.yourTurn) return UK.turnYours;
  return fmt(mode === 'bot' ? UK.turnBot : UK.turnTheirs, { name: nm(opp) });
}

export function TopBar({ v, names, mode }: { v: GameView; names: readonly (string | null)[]; mode: string }): ReactElement {
  const me = v.you;
  const opp = (1 - me) as 0 | 1;
  const mine = v.players[me].score;
  const theirs = v.players[opp].score;
  const hot = mode === 'hotseat';
  const myName = hot ? (names[me] ?? UK.hotseatNames[me]) : UK.you;
  const theirName = names[opp] ?? UK.hotseatNames[opp];
  const yours = v.yourTurn;
  return (
    <div className="top-bar" data-testid="top-bar">
      <span className={'chip' + (yours || (v.phase === 'wall' && v.toPlace[me]) ? ' mine' : '')} data-testid="turn-chip">{chipText(v, names, mode)}</span>
      <span className="round-chip" data-testid="round-chip">{v.lastRound ? UK.lastRoundChip : fmt(UK.roundChip, { n: v.round })}</span>
      <span className="scores">
        <span className={'sc' + (mine >= theirs ? ' lead' : '')} aria-label={fmt(UK.scoreAria, { name: myName, points: mine })}>{hot ? null : <>{myName} </>}<b data-testid="my-score">{mine}</b></span>
        <span className="sep">:</span>
        <span className={'sc' + (theirs > mine ? ' lead' : '')} aria-label={fmt(UK.scoreAria, { name: theirName, points: theirs })}><b data-testid="opp-score">{theirs}</b>{hot ? null : <> {theirName}</>}</span>
      </span>
    </div>
  );
}
