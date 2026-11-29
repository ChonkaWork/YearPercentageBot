import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import type { GameView } from '../../shared/types';
import { SeatChip } from './SeatChip';

export function turnText(v: GameView, names: readonly (string | null)[], botName: string | null): string {
  if (v.turn === v.seat) return v.pick > 0 && v.order[v.pick - 1] === v.seat ? UK.turnYouSecond : UK.turnYou;
  const other = names[v.turn ?? 0] ?? '';
  return botName && other === botName ? fmt(UK.turnBot, { name: other }) : fmt(UK.turnPartner, { name: other });
}

export function TurnStrip({ v, names, botName, hint }: { v: GameView; names: readonly (string | null)[]; botName: string | null; hint: string }): ReactElement {
  return (
    <div className="turnstrip" data-testid="turn-strip">
      <div className="turn-line">
        <span className="turn-text" data-testid="turn-text">{turnText(v, names, botName)}</span>
        <span className="order" aria-label={UK.orderTitle}>
          {v.order.map((s, i) => <SeatChip key={i} seat={s} name={names[s]} className={i < v.pick ? 'done' : i === v.pick ? 'now' : ''} />)}
        </span>
      </div>
      <div className="hint" data-testid="hint" aria-live="polite">{hint}</div>
    </div>
  );
}
