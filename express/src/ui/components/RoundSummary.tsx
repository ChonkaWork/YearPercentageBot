import type { RoundScore } from '../../shared/types';
import { fmt, UK } from '../../content/uk';
import { SymbolIcon } from '../board/symbols';

/** Short, non-modal breakdown of one scored round for my own board. It ignores taps and fades out by itself. */
export function RoundSummary({ round, score }: { round: number; score: RoundScore }) {
  const T = UK.roundSummary;
  const rows: { key: string; label: JSX.Element | string; pts: number }[] = [];
  if (score.deliveries > 0) {
    rows.push({
      key: 'p',
      label: <>{T.passengers} <span className="sym-row">{score.colours.map((c) => <SymbolIcon key={c} color={c} size={14} />)}</span></>,
      pts: score.deliveries,
    });
  }
  if (score.halts > 0) rows.push({ key: 'h', label: T.halts, pts: score.halts });
  for (const o of score.orders) rows.push({ key: `o${o.id}`, label: `${T.order} «${UK.orderTitles[o.id]}»`, pts: o.points });
  return (
    <div className="round-summary" data-testid="round-summary" role="status">
      <div className="rs-head">{fmt(T.title, { n: round })}</div>
      {rows.map((r) => <div className="rs-row" key={r.key}><span>{r.label}</span><b>+{r.pts}</b></div>)}
      <div className="rs-row rs-total"><span>{rows.length === 0 ? T.none : T.total}</span><b data-testid="round-summary-total">+{score.total}</b></div>
    </div>
  );
}
