// The turn chip and the score (docs/PLAN.md 4.3). The chip follows what is on the screen: during a playback, its mover.
import type { ReactElement } from 'react';
import { fmt, shortName, UK } from '../../content/theme/uk';
import type { GameView, Seat } from '../../shared/types';

export function TopBar({ v, names, mode, actor, onScore }: { v: GameView; names: [string, string]; mode: string; actor: Seat; onScore: () => void }): ReactElement {
  const me = v.you;
  const foe: Seat = me === 0 ? 1 : 0;
  const hot = mode === 'hotseat';
  const mine = actor === me;
  const last = v.lastRound && mine;
  const chip = last ? UK.lastRoundChip
    : mine && !hot ? UK.turnYours
      : fmt(mode === 'bot' && !mine ? UK.turnBot : UK.turnTheirs, { name: shortName(names[actor]) });
  const a = v.camps[me].score;
  const b = v.camps[foe].score;
  return (
    <div className="g-top" data-testid="top-bar">
      <span className={'g-chip' + (last ? ' last' : mine ? ' mine' : '')} data-testid="turn-chip">{chip}</span>
      <button type="button" className="g-score" data-testid="btn-score" onClick={onScore} aria-label={fmt(UK.scoreAria, { a: names[me], pa: a, b: names[foe], pb: b })}>
        <span className={'g-who' + (a > b ? ' lead' : '')}><em>{hot ? shortName(names[me]) : UK.you}</em><b key={a} className="g-bump">{a}</b></span>
        <span aria-hidden="true">:</span>
        <span className={'g-who' + (b > a ? ' lead' : '')}><b key={b} className="g-bump">{b}</b><em>{hot ? shortName(names[foe]) : names[foe]}</em></span>
      </button>
    </div>
  );
}
