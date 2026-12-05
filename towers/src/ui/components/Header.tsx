// The header of the game screen (docs/PLAN.md 4.4): me on the left, the opponent on the right, the turn chip in the middle.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk.ts';
import type { Snapshot } from '../../shared/session.ts';
import type { GameView, Seat } from '../../shared/types.ts';
import { CharmChip } from './CharmChip.tsx';

/** Which seat is on the left: me; in hot seat always seat 0. */
export const leftSeat = (snap: Snapshot, v: GameView): Seat => (snap.mode === 'hotseat' ? 0 : v.you);

export function turnChipText(snap: Snapshot, v: GameView): string {
  const name = snap.names[v.turn] ?? '';
  if (snap.mode === 'hotseat') return fmt(UK.hotseatBanner, { name });
  if (v.phase === 'setup') return v.yourTurn ? UK.setupYours : fmt(UK.setupTheirs, { name });
  if (v.yourTurn) return UK.turnYours;
  return fmt(snap.botThinking ? UK.turnBot : UK.turnTheirs, { name });
}

export function Header({ snap, v }: { snap: Snapshot; v: GameView }): ReactElement {
  const left = leftSeat(snap, v);
  const right: Seat = left === 0 ? 1 : 0;
  const who = (s: Seat, cls: string): ReactElement => (
    <div className={`who ${cls}`} data-testid={`player-${s}`}>
      <div className="who-name">
        {cls === 'left' ? <span className={`dot s${s}`} aria-hidden="true" /> : null}
        <span className="name">{snap.names[s] ?? ''}</span>
        {cls === 'right' ? <span className={`dot s${s}`} aria-hidden="true" /> : null}
      </div>
      {v.opts.powers ? <CharmChip v={v} seat={s} /> : null}
    </div>
  );
  const mine = v.yourTurn && v.phase !== 'done';
  return (
    <header className="game-header" data-testid="game-header">
      {who(left, 'left')}
      <div className={'turn-chip' + (mine ? ' mine' : '') + (v.phase === 'done' ? ' empty' : '')} data-testid="turn-chip" aria-live="polite">{v.phase === 'done' ? '' : turnChipText(snap, v)}</div>
      {who(right, 'right')}
    </header>
  );
}
