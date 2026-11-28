import type { FinalScore, GameState, RoundScore, Seat } from '../../shared/types';
import { UK } from '../../content/uk';
import { SymbolIcon } from '../board/symbols';
import { T } from '../text';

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
export function ScoreTable({ g, seat, name, final }: { g: GameState; seat: Seat; name: string; final: FinalScore | null }) {
  const p = g.players[seat];
  const sum = p.rounds.reduce((s, r) => s + r.total, 0);
  return (
    <div>
      <h3 className="display" style={{ fontSize: 24, margin: '6px 0 2px' }}>{name}</h3>
      <table className="sheet-table">
        <thead>
          <tr><th className="l">{T.round}</th><th>{UK.sheetDeliveries}</th><th>{UK.sheetHalts}</th><th>{UK.sheetOrders}</th><th>{UK.sheetTotal}</th></tr>
        </thead>
        <tbody>
          {p.rounds.map((r) => <Row key={r.round} r={r} />)}
          {final && (
            <tr>
              <td className="l" colSpan={4}>{UK.sheetLoose}</td>
              <td data-testid={`loose-${seat}`}>-{final.looseEnds}</td>
            </tr>
          )}
          <tr className="sum">
            <td className="l" colSpan={4}>{UK.sheetTotal}</td>
            <td>{final ? final.total : sum}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
