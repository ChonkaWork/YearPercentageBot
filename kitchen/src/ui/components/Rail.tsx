// The rail: one kitchen as a 12-column grid of dice sums (docs/PLAN.md 3.3). The thrown column lights up on both rails.
import type { ReactElement } from 'react';
import { CONTENT } from '../../content/cards';
import { CARD_TEXT, numsText, UK } from '../../content/uk';
import { useStage } from '../../game/player';
import type { GameView, Kind, Seat } from '../../shared/types';
import { KindGlyph } from './Icons';

const ROW: Record<Kind, number> = { supplier: 2, station: 3, lure: 4, special: 5 };

type T = Pick<GameView, 'cards' | 'marks' | 'supply'>;

export function Rail({ seat, t, mine, onClick, label }: { seat: Seat; t: T; mine: boolean; onClick?: () => void; label: string }): ReactElement {
  const lit = useStage((s) => s.lit);
  const pulse = useStage((s) => s.pulse);
  const drop = useStage((s) => s.drop);
  const far = !t.marks[seat].includes('stove');
  const owned = t.cards[seat];
  const inner: ReactElement[] = [];
  for (let n = 1; n <= 12; n++) inner.push(<span key={`n${n}`} className={'rail-num' + (lit === n ? ' on' : '')} style={{ gridColumn: n, gridRow: 1 }}>{n}</span>);
  const chips: ReactElement[] = [];
  for (const d of CONTENT.cards) {
    const count = owned[d.id] ?? 0;
    const col = `${d.nums[0]} / span ${d.nums.length}`;
    if (count > 0) {
      const pulsing = pulse && pulse.seat === seat && pulse.card === d.id ? pulse.id : 0;
      const dropping = drop && drop.seat === seat && drop.card === d.id ? drop.id : 0;
      chips.push(
        <span key={`${d.id}-${pulsing}-${dropping}`} data-card={d.id} data-count={count} className={`chip k-${d.kind}` + (pulsing ? ' pulse' : '') + (dropping ? ' drop' : '')} style={{ gridColumn: col, gridRow: ROW[d.kind] }}
          aria-label={`${CARD_TEXT[d.id]?.name} ${numsText(d.nums)} ×${count}`}>
          <KindGlyph kind={d.kind} size={d.kind === 'special' ? 12 : 9} />
          {d.kind === 'special' ? (count > 1 ? <b>{count}</b> : null) : <b>{count}</b>}
        </span>,
      );
    } else if ((t.supply[d.id] ?? 0) > 0) {
      for (const n of d.nums) chips.push(<i key={`${d.id}-dot-${n}`} className="rail-dot" style={{ gridColumn: n, gridRow: ROW[d.kind] }} />);
    }
  }
  const body = (
    <>
      {far ? <span className="rail-far" style={{ gridColumn: '7 / span 6', gridRow: '1 / span 5' }} /> : null}
      {lit !== null ? <span className="rail-lit" style={{ gridColumn: lit, gridRow: '1 / span 5' }} /> : null}
      {inner}
      {chips}
    </>
  );
  const cls = `rail${mine ? ' mine' : ''}`;
  return onClick
    ? <button type="button" className={cls} data-testid={`rail-${seat}`} aria-label={`${label}. ${UK.railAria}`} onClick={onClick}>{body}</button>
    : <div className={cls} data-testid={`rail-${seat}`} aria-label={label}>{body}</div>;
}

