import type { FinalScore, GameState, RoundScore, Seat } from '../../shared/types';
import { UK } from '../../content/uk';
import { TUNING } from '../../engine';
import { SymbolIcon } from '../board/symbols';

function Row({ r }: { r: RoundScore }) {
  const orders = r.orders.reduce((s, o) => s + o.points, 0);
  return (
    <tr>
      <td className="l">{r.round}</td>
      <td>
        {r.deliveries > 0 ? <span className="sym-row">{r.colours.map((c) => <SymbolIcon key={c} color={c} size={14} />)}</span> : '-'}
        {r.deliveries > 0 ? ` ${r.deliveries}` : ''}
      </td>
      <td>{r.halts}</td>
      <td>{orders}</td>
      <td><b>{r.total}</b></td>
    </tr>
  );
}

/** Per-round table for one player (PLAN 5.5 score-sheet and the results screen). */
export function ScoreTable({ g, seat, name, final, loose }: { g: GameState; seat: Seat; name: string; final: FinalScore | null; loose?: number }) {
  const p = g.players[seat];
  const sum = p.rounds.reduce((s, r) => s + r.total, 0);
  const now = final === null && loose !== undefined ? loose * TUNING.LOOSE_END : null;
  return (
    <div>
      <h3 className="display" style={{ fontSize: 24, margin: '6px 0 2px' }}>{name}</h3>
      <table className="sheet-table">
        <thead>
          <tr><th className="l">{UK.round}</th><th>{UK.sheetDeliveries}</th><th>{UK.sheetHalts}</th><th>{UK.sheetOrders}</th><th>{UK.sheetTotal}</th></tr>
        </thead>
        <tbody>
          {p.rounds.map((r) => <Row key={r.round} r={r} />)}
          {final && (
            <tr>
              <td className="l" colSpan={4}>{UK.sheetLoose}</td>
              <td data-testid={`loose-${seat}`}>-{final.looseEnds}</td>
            </tr>
          )}
          {now !== null && (
            <tr>
              <td className="l" colSpan={4}>{UK.sheetLoose} ({UK.sheetNow})</td>
              <td data-testid={`loose-now-${seat}`}>-{now}</td>
            </tr>
          )}
          <tr className="sum">
            <td className="l" colSpan={4}>{now !== null ? `${UK.sheetTotal} (${UK.sheetNow})` : UK.sheetTotal}</td>
            <td data-testid={`sum-${seat}`}>{final ? final.total : now !== null ? Math.max(0, sum - now) : sum}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
